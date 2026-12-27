import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { getRequest } from "@tanstack/react-start/server";
import { getSql, type Sql } from "@/lib/db";
import { assertSameSiteRequest } from "@/lib/auth/isolation.server";
import {
  entitlementsFor,
  resolveEntitlements,
  type Entitlements,
  type PlanId,
} from "@/lib/craftflow/plans";
import { asIso, hexColor } from "@/lib/craftflow/format";

export type Role = "owner" | "admin" | "employee";

export type Member = {
  businessId: string;
  role: Role;
  userId: string;
  employeeId: string | null;
};

export function id() {
  return randomUUID();
}

export function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export async function db() {
  return getSql();
}

export function guardSameSite() {
  assertSameSiteRequest();
}

export function origin() {
  const req = getRequest();
  if (!req) return "";
  try {
    return new URL(req.url).origin;
  } catch {
    return "";
  }
}

async function clientHash() {
  const req = getRequest();
  const fwd = req?.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = fwd || req?.headers.get("x-real-ip") || "local";
  return sha256(`ip:${ip}`);
}

export async function rateLimitKey(key: string, limit: number, windowMinutes: number) {
  const sql = await db();
  const since = new Date(Date.now() - windowMinutes * 60_000).toISOString();
  await sql`delete from rate_limits where created_at < now() - interval '2 days'`;
  await sql`insert into rate_limits (id, bucket) values (${id()}, ${key})`;
  const rows = await sql<{ n: number }>`
    select count(*)::int as n from rate_limits where bucket = ${key} and created_at > ${since}
  `;
  if ((rows[0]?.n ?? 0) > limit) {
    throw new Error("Previše pokušaja. Pričekajte nekoliko minuta.");
  }
}

export async function rateLimit(bucket: string, limit: number, windowMinutes: number) {
  await rateLimitKey(`${bucket}:${await clientHash()}`, limit, windowMinutes);
}

export async function issueCaptcha() {
  const sql = await db();
  const a = randomInt(2, 10);
  const b = randomInt(1, 9);
  const challengeId = id();
  const answer = String(a + b);
  await sql`delete from captcha_challenges where expires_at < now()`;
  await sql`
    insert into captcha_challenges (id, answer_hash, expires_at)
    values (${challengeId}, ${sha256(`${challengeId}:${answer}:craftflow`)}, now() + interval '20 minutes')
  `;
  return { id: challengeId, a, b };
}

export async function consumeCaptcha(challengeId: string, answer: string) {
  const sql = await db();
  const hash = sha256(`${challengeId}:${answer.trim()}:craftflow`);
  const rows = await sql<{ id: string }>`
    update captcha_challenges
    set used = true
    where id = ${challengeId} and used = false and expires_at > now() and answer_hash = ${hash}
    returning id
  `;
  if (!rows[0]) throw new Error("Odgovor provjere nije točan ili je istekao. Pokušajte opet.");
}

export async function getMember(userId: string): Promise<Member | null> {
  const sql = await db();
  const rows = await sql<{
    business_id: string;
    role: Role;
    user_id: string;
    employee_id: string | null;
  }>`
    select m.business_id, m.role, m.user_id, e.id as employee_id
    from business_members m
    left join employees e on e.business_id = m.business_id and e.user_id = m.user_id
    where m.user_id = ${userId}
    order by case m.role when 'owner' then 0 when 'admin' then 1 else 2 end
    limit 1
  `;
  const row = rows[0];
  if (!row) return null;
  return {
    businessId: row.business_id,
    role: row.role,
    userId: row.user_id,
    employeeId: row.employee_id,
  };
}

export async function requireMember(userId: string, roles?: Role[]) {
  const member = await getMember(userId);
  if (!member) throw new Error("Otvorite obrt prije ulaska u ploču.");
  if (roles && !roles.includes(member.role)) throw new Error("Nemate dopuštenje za to.");
  return member;
}

export async function loadEntitlements(businessId: string): Promise<Entitlements> {
  const sql = await db();
  const rows = await sql<{ plan: string; status: string; trial_ends_at: unknown }>`
    select plan, status, trial_ends_at from subscriptions where business_id = ${businessId}
  `;
  const row = rows[0];
  if (!row) return entitlementsFor("free", "active", null);
  return resolveEntitlements({
    plan: row.plan,
    status: row.status,
    trialEndsAt: asIso(row.trial_ends_at),
  });
}

export async function monthRequestCount(businessId: string) {
  const sql = await db();
  const rows = await sql<{ n: number }>`
    select count(*)::int as n from bookings
    where business_id = ${businessId}
      and created_at >= date_trunc('month', now())
  `;
  return rows[0]?.n ?? 0;
}

export function assertDataUrl(dataUrl: string, kind: "image" | "video") {
  if (kind === "image") {
    if (!/^data:image\/jpeg;base64,[a-z0-9+/=\s]+$/i.test(dataUrl)) {
      throw new Error("Only JPEG photos are accepted.");
    }
    if (dataUrl.length > 500_000) throw new Error("A photo is too large. Try a smaller image.");
    return;
  }
  if (!/^data:video\/(mp4|webm|quicktime);base64,[a-z0-9+/=\s]+$/i.test(dataUrl)) {
    throw new Error("Videos must be MP4, WebM, or MOV.");
  }
  if (dataUrl.length > 1_200_000) throw new Error("That video is too large. Keep it under about a megabyte.");
}

type NotifyInput = {
  businessId: string;
  bookingId?: string | null;
  audience: "customer" | "business";
  kind: string;
  toEmail: string | null;
  subject: string;
  body: string;
  allow: boolean;
};

export async function notify(input: NotifyInput) {
  const sql = await db();
  const noteId = id();
  let status: "logged" | "sent" | "failed" | "skipped" = input.allow ? "logged" : "skipped";
  await sql`
    insert into notification_logs (id, business_id, booking_id, audience, kind, to_email, subject, body, status)
    values (
      ${noteId}, ${input.businessId}, ${input.bookingId ?? null}, ${input.audience}, ${input.kind},
      ${input.toEmail}, ${input.subject}, ${input.body}, ${status}
    )
  `;
  const key = process.env.RESEND_API_KEY;
  if (!input.allow || !input.toEmail || !key) return;
  try {
    const from = process.env.RESEND_FROM ?? "CraftFlow <notifications@craftflow.app>";
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [input.toEmail],
        subject: input.subject,
        text: input.body,
      }),
    });
    status = res.ok ? "sent" : "failed";
  } catch {
    status = "failed";
  }
  await sql`update notification_logs set status = ${status} where id = ${noteId}`;
}

export async function businessEmail(sql: Sql, businessId: string) {
  const rows = await sql<{ email: string | null; name: string; timezone: string; currency: string }>`
    select email, name, timezone, currency from businesses where id = ${businessId}
  `;
  return rows[0] ?? null;
}

export async function settingsOf(sql: Sql, businessId: string) {
  const rows = await sql<{
    notify_new_request: boolean;
    notify_media: boolean;
    notify_customer_update: boolean;
    notify_inspection: boolean;
    notify_cancellation: boolean;
    customer_emails: boolean;
  }>`
    select notify_new_request, notify_media, notify_customer_update, notify_inspection,
           notify_cancellation, customer_emails
    from business_settings where business_id = ${businessId}
  `;
  return (
    rows[0] ?? {
      notify_new_request: true,
      notify_media: true,
      notify_customer_update: true,
      notify_inspection: true,
      notify_cancellation: true,
      customer_emails: true,
    }
  );
}

export function link(path: string) {
  const base = origin();
  return base ? `${base}${path}` : path;
}

export function referenceCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(6);
  let out = "CF-";
  for (const byte of bytes) out += alphabet[byte % alphabet.length];
  return out;
}

export function publicToken() {
  return randomBytes(24).toString("hex");
}

type AppointmentInput = {
  businessId: string;
  bookingId?: string | null;
  employeeId?: string | null;
  type: "job" | "inspection" | "manual" | "block";
  title: string;
  startsAt: string;
  endsAt: string;
  customerName?: string | null;
  customerPhone?: string | null;
  address?: string | null;
  description?: string | null;
  serviceType?: string | null;
  reference?: string | null;
};

export async function insertAppointment(input: AppointmentInput) {
  const sql = await db();
  const { googleIsBusy, pushGoogleEvent } = await import("./google.server");
  if (input.type !== "block") {
    const busy = await googleIsBusy(input.businessId, input.startsAt, input.endsAt);
    if (busy) return { conflict: true as const, id: null, google: false };
  }
  const apptId = id();
  const rows = await sql<{ id: string }>`
    insert into appointments (
      id, business_id, booking_id, employee_id, type, title, starts_at, ends_at,
      customer_name, customer_phone, address, description, service_type, reference, status
    )
    select
      ${apptId}, ${input.businessId}, ${input.bookingId ?? null}, ${input.employeeId ?? null},
      ${input.type}, ${input.title}, ${input.startsAt}, ${input.endsAt},
      ${input.customerName ?? null}, ${input.customerPhone ?? null}, ${input.address ?? null},
      ${input.description ?? null}, ${input.serviceType ?? null}, ${input.reference ?? null}, 'scheduled'
    where not exists (
      select 1 from appointments a
      where a.business_id = ${input.businessId}
        and a.status = 'scheduled'
        and a.starts_at < ${input.endsAt}
        and a.ends_at > ${input.startsAt}
        and (
          a.type = 'block'
          or ${input.employeeId ?? null}::text is null
          or a.employee_id is null
          or a.employee_id = ${input.employeeId ?? null}
        )
    )
    returning id
  `;
  if (!rows[0]) return { conflict: true as const, id: null, google: false };
  let google = false;
  if (input.type !== "block") {
    const eventId = await pushGoogleEvent(input.businessId, {
      title: input.title,
      start: input.startsAt,
      end: input.endsAt,
      location: input.address ?? "",
      details: [input.description, input.customerName, input.customerPhone, input.reference]
        .filter(Boolean)
        .join("\n"),
    });
    if (eventId) {
      google = true;
      await sql`update appointments set google_event_id = ${eventId} where id = ${apptId}`;
    }
  }
  return { conflict: false as const, id: apptId, google };
}

export async function rescheduleAppointment(opts: {
  businessId: string;
  appointmentId: string;
  employeeId: string | null;
  startsAt: string;
  endsAt: string;
}) {
  const sql = await db();
  const { googleIsBusy, updateGoogleEvent } = await import("./google.server");
  const busy = await googleIsBusy(opts.businessId, opts.startsAt, opts.endsAt);
  if (busy) return false;
  const rows = await sql<{ id: string; google_event_id: string | null }>`
    update appointments
    set starts_at = ${opts.startsAt}, ends_at = ${opts.endsAt}, updated_at = now()
    where id = ${opts.appointmentId}
      and business_id = ${opts.businessId}
      and status = 'scheduled'
      and not exists (
        select 1 from appointments a
        where a.business_id = ${opts.businessId}
          and a.status = 'scheduled'
          and a.id <> ${opts.appointmentId}
          and a.starts_at < ${opts.endsAt}
          and a.ends_at > ${opts.startsAt}
          and (
            a.type = 'block'
            or ${opts.employeeId}::text is null
            or a.employee_id is null
            or a.employee_id = ${opts.employeeId}
          )
      )
    returning id, google_event_id
  `;
  const row = rows[0];
  if (!row) return false;
  if (row.google_event_id) {
    await updateGoogleEvent(opts.businessId, row.google_event_id, opts.startsAt, opts.endsAt);
  }
  return true;
}

export async function cancelAppointmentRow(businessId: string, appointmentId: string) {
  const sql = await db();
  const { deleteGoogleEvent } = await import("./google.server");
  const rows = await sql<{ google_event_id: string | null }>`
    update appointments set status = 'cancelled', updated_at = now()
    where id = ${appointmentId} and business_id = ${businessId} and status = 'scheduled'
    returning google_event_id
  `;
  const row = rows[0];
  if (!row) return false;
  if (row.google_event_id) await deleteGoogleEvent(businessId, row.google_event_id);
  return true;
}

export function safeHex(value: unknown) {
  return hexColor(typeof value === "string" ? value : null);
}

export function timingEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function isPlan(value: string): value is PlanId {
  return value === "free" || value === "starter" || value === "professional" || value === "business";
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function zonedParts(iso: string, timeZone: string) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const map: Record<string, string> = {};
  for (const part of fmt.formatToParts(new Date(iso))) map[part.type] = part.value;
  const hour = Number(map.hour) % 24;
  return {
    date: `${map.year}-${map.month}-${map.day}`,
    weekday: WEEKDAYS.indexOf(map.weekday),
    minutes: hour * 60 + Number(map.minute),
  };
}

function toMinutes(value: string) {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

export async function assertWithinHours(businessId: string, startsAt: string, endsAt: string) {
  const sql = await db();
  const biz = await sql<{ timezone: string }>`select timezone from businesses where id = ${businessId}`;
  const tz = biz[0]?.timezone || "Europe/Berlin";
  const hours = await sql<{ weekday: number; open_time: string; close_time: string; closed: boolean }>`
    select weekday, open_time, close_time, closed from business_hours where business_id = ${businessId}
  `;
  const start = zonedParts(startsAt, tz);
  const end = zonedParts(endsAt, tz);
  if (start.weekday < 0 || start.date !== end.date) {
    throw new Error("Choose a start and finish on the same working day.");
  }
  const row = hours.find((hour) => hour.weekday === start.weekday);
  if (!row || row.closed || start.minutes < toMinutes(row.open_time) || end.minutes > toMinutes(row.close_time)) {
    throw new Error("That time is outside working hours.");
  }
}
