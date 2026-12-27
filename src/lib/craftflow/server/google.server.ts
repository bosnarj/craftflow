import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { getSql } from "@/lib/db";
import { id } from "@/lib/craftflow/server/util.server";

const SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.readonly",
].join(" ");

function configured() {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.TOKEN_ENCRYPTION_KEY,
  );
}

function key() {
  const secret = process.env.TOKEN_ENCRYPTION_KEY;
  if (!secret) throw new Error("Šifriranje kalendara nije postavljeno.");
  return scryptSync(secret, "craftflow-cal-v1", 32);
}

export function encryptSecret(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64");
}

function decryptSecret(payload: string) {
  const buf = Buffer.from(payload, "base64");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const enc = buf.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
}

type GoogleRow = {
  status: string;
  calendar_id: string | null;
  account_email: string | null;
  token_ciphertext: string | null;
};

async function row(businessId: string) {
  const sql = await getSql();
  const rows = await sql<GoogleRow>`
    select status, calendar_id, account_email, token_ciphertext
    from calendar_integrations
    where business_id = ${businessId} and provider = 'google'
  `;
  return rows[0] ?? null;
}

export async function googleStatus(businessId: string) {
  const current = await row(businessId);
  return {
    configured: configured(),
    connected: current?.status === "connected" && Boolean(current.token_ciphertext),
    email: current?.account_email ?? null,
    calendarId: current?.calendar_id ?? "primary",
  };
}

export async function beginGoogleConnect(businessId: string, appOrigin: string) {
  if (!configured()) {
    return { url: null as string | null, configured: false };
  }
  const sql = await getSql();
  const state = randomBytes(24).toString("hex");
  await sql`delete from oauth_states where expires_at < now()`;
  await sql`
    insert into oauth_states (state, business_id, expires_at)
    values (${state}, ${businessId}, now() + interval '15 minutes')
  `;
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: `${appOrigin}/api/google/callback`,
    response_type: "code",
    scope: SCOPES,
    access_type: "offline",
    prompt: "consent",
    state,
    include_granted_scopes: "true",
  });
  return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`, configured: true };
}

export async function finishGoogleConnect(appOrigin: string, code: string, state: string) {
  if (!configured()) throw new Error("Google kalendar nije postavljen.");
  const sql = await getSql();
  const states = await sql<{ business_id: string }>`
    delete from oauth_states
    where state = ${state} and expires_at > now()
    returning business_id
  `;
  const businessId = states[0]?.business_id;
  if (!businessId) throw new Error("Povezivanje je isteklo. Pokušajte opet.");
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: `${appOrigin}/api/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) throw new Error("Google nije prihvatio povezivanje.");
  const token = (await tokenRes.json()) as { refresh_token?: string; access_token?: string };
  if (!token.refresh_token) throw new Error("Google nije vratio token. Pokušajte opet.");
  let email: string | null = null;
  if (token.access_token) {
    const info = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${token.access_token}` },
    });
    if (info.ok) {
      const body = (await info.json()) as { email?: string };
      email = body.email ?? null;
    }
  }
  const cipher = encryptSecret(token.refresh_token);
  await sql`
    insert into calendar_integrations (
      id, business_id, provider, status, calendar_id, account_email, token_ciphertext, updated_at
    )
    values (${id()}, ${businessId}, 'google', 'connected', 'primary', ${email}, ${cipher}, now())
    on conflict (business_id, provider) do update
    set status = 'connected', account_email = ${email}, token_ciphertext = ${cipher},
        calendar_id = coalesce(calendar_integrations.calendar_id, 'primary'), updated_at = now()
  `;
  return businessId;
}

export async function disconnectGoogle(businessId: string) {
  const sql = await getSql();
  await sql`
    update calendar_integrations
    set status = 'disconnected', token_ciphertext = null, account_email = null, updated_at = now()
    where business_id = ${businessId} and provider = 'google'
  `;
}

export async function selectGoogleCalendar(businessId: string, calendarId: string) {
  const sql = await getSql();
  await sql`
    update calendar_integrations set calendar_id = ${calendarId}, updated_at = now()
    where business_id = ${businessId} and provider = 'google' and status = 'connected'
  `;
}

export async function listGoogleCalendars(businessId: string) {
  const access = await accessToken(businessId);
  if (!access) return [];
  const res = await fetch("https://www.googleapis.com/calendar/v3/users/me/calendarList", {
    headers: { Authorization: `Bearer ${access}` },
  });
  if (!res.ok) return [];
  const body = (await res.json()) as { items?: { id: string; summary?: string; primary?: boolean }[] };
  return (body.items ?? []).map((item) => ({
    id: item.id,
    name: item.summary ?? item.id,
    primary: Boolean(item.primary),
  }));
}

async function accessToken(businessId: string) {
  const current = await row(businessId);
  if (!current || current.status !== "connected" || !current.token_ciphertext || !configured()) return null;
  let refresh: string;
  try {
    refresh = decryptSecret(current.token_ciphertext);
  } catch {
    return null;
  }
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      refresh_token: refresh,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) return null;
  const body = (await res.json()) as { access_token?: string };
  return body.access_token ?? null;
}

function calendarIdOf(current: GoogleRow | null) {
  return current?.calendar_id || "primary";
}

export async function googleIsBusy(businessId: string, start: string, end: string) {
  const access = await accessToken(businessId);
  if (!access) return false;
  const current = await row(businessId);
  const calendarId = calendarIdOf(current);
  const res = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
    method: "POST",
    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
    body: JSON.stringify({ timeMin: start, timeMax: end, items: [{ id: calendarId }] }),
  });
  if (!res.ok) return false;
  const body = (await res.json()) as { calendars?: Record<string, { busy?: { start: string }[] }> };
  return (body.calendars?.[calendarId]?.busy?.length ?? 0) > 0;
}

export async function pushGoogleEvent(
  businessId: string,
  event: { title: string; start: string; end: string; location: string; details: string },
) {
  const access = await accessToken(businessId);
  if (!access) return null;
  const current = await row(businessId);
  const calendarId = encodeURIComponent(calendarIdOf(current));
  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`, {
    method: "POST",
    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      summary: event.title,
      description: event.details,
      location: event.location,
      start: { dateTime: event.start },
      end: { dateTime: event.end },
    }),
  });
  if (!res.ok) return null;
  const body = (await res.json()) as { id?: string };
  return body.id ?? null;
}

export async function updateGoogleEvent(businessId: string, eventId: string, start: string, end: string) {
  const access = await accessToken(businessId);
  if (!access) return;
  const current = await row(businessId);
  const calendarId = encodeURIComponent(calendarIdOf(current));
  await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(eventId)}`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
      body: JSON.stringify({ start: { dateTime: start }, end: { dateTime: end } }),
    },
  );
}

export async function deleteGoogleEvent(businessId: string, eventId: string) {
  const access = await accessToken(businessId);
  if (!access) return;
  const current = await row(businessId);
  const calendarId = encodeURIComponent(calendarIdOf(current));
  await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(eventId)}`,
    { method: "DELETE", headers: { Authorization: `Bearer ${access}` } },
  );
}
