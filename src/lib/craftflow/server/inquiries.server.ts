import { asIso, CATEGORIES, normalizeEmail, normalizePhone } from "@/lib/craftflow/format";
import { findPlace, haversineKm } from "@/lib/craftflow/places";
import {
  assertDataUrl,
  consumeCaptcha,
  db,
  id,
  link,
  loadEntitlements,
  monthRequestCount,
  notify,
  publicToken,
  rateLimit,
  referenceCode,
  requireMember,
} from "@/lib/craftflow/server/util.server";

function text(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

export async function submitInquiry(input: {
  category?: string;
  title?: string;
  description?: string;
  place?: string;
  radiusKm?: number;
  whenText?: string;
  details?: string;
  name?: string;
  email?: string;
  phone?: string;
  photos?: string[];
  captchaId?: string;
  answer?: string;
  userId?: string | null;
}) {
  await rateLimit("inquiry", 5, 30);
  await consumeCaptcha(String(input.captchaId ?? ""), String(input.answer ?? ""));
  const place = findPlace(input.place);
  if (!place) throw new Error("Odaberite mjesto u Hrvatskoj.");
  const category = CATEGORIES.includes(input.category as (typeof CATEGORIES)[number]) ? input.category! : "";
  if (!category) throw new Error("Odaberite uslugu.");
  const title = text(input.title, 120);
  const description = text(input.description, 4000);
  const name = text(input.name, 80);
  const email = normalizeEmail(text(input.email, 160));
  const phone = text(input.phone, 40);
  if (title.length < 3 || description.length < 12) throw new Error("Napišite naslov i što treba napraviti.");
  if (name.length < 2 || !email.includes("@") || phone.length < 6) throw new Error("Dodajte ime, e-poštu i telefon.");
  const radius = Math.max(5, Math.min(100, Number(input.radiusKm ?? 50) || 50));
  const photos = (input.photos ?? []).slice(0, 3);
  for (const photo of photos) assertDataUrl(photo, "image");

  const sql = await db();
  const inquiryId = id();
  const token = publicToken();
  await sql`
    insert into inquiries (
      id, public_token, category, title, description, place_name, latitude, longitude, radius_km,
      when_text, details, customer_name, customer_email, customer_phone, email_norm, user_id
    ) values (
      ${inquiryId}, ${token}, ${category}, ${title}, ${description}, ${place.name}, ${place.lat}, ${place.lng}, ${radius},
      ${text(input.whenText, 160)}, ${text(input.details, 1500)}, ${name}, ${email}, ${phone}, ${email}, ${input.userId ?? null}
    )
  `;
  for (const photo of photos) {
    await sql`insert into inquiry_photos (id, inquiry_id, data_url) values (${id()}, ${inquiryId}, ${photo})`;
  }

  const businesses = await sql<{
    id: string;
    name: string;
    email: string | null;
    city: string;
    latitude: number | null;
    longitude: number | null;
    travel_radius_km: number | null;
  }>`
    select id, name, email, city, latitude, longitude, travel_radius_km
    from businesses
    where published = true and suspended = false and category = ${category}
  `;
  let matched = 0;
  for (const business of businesses) {
    const known = business.latitude != null ? { lat: Number(business.latitude), lng: Number(business.longitude) } : findPlace(business.city);
    if (!known) continue;
    const km = haversineKm(place.lat, place.lng, known.lat, known.lng);
    const cover = Math.max(Number(business.travel_radius_km ?? 0), radius);
    if (km > cover) continue;
    const entitlements = await loadEntitlements(business.id);
    const sent = await sql<{ n: number }>`
      select count(*)::int as n from inquiry_offers
      where business_id = ${business.id} and created_at >= date_trunc('month', now())
    `;
    const used = (await monthRequestCount(business.id)) + (sent[0]?.n ?? 0);
    if (entitlements.requestsPerMonth != null && used >= entitlements.requestsPerMonth) continue;
    await sql`
      insert into inquiry_offers (id, inquiry_id, business_id)
      values (${id()}, ${inquiryId}, ${business.id})
    `;
    matched += 1;
    await notify({
      businessId: business.id,
      audience: "business",
      kind: "inquiry",
      toEmail: business.email,
      subject: `Novi upit: ${title}`,
      body: `${name} traži majstora u krugu od ${radius} km oko ${place.name}.\n${description.slice(0, 500)}\nOtvorite upite: ${link("/app/upiti")}`,
      allow: true,
    });
  }
  return { token, matched };
}

export async function getInquiry(token: string) {
  const sql = await db();
  const rows = await sql<{
    id: string;
    category: string;
    title: string;
    description: string;
    place_name: string;
    radius_km: number;
    when_text: string;
    details: string;
    status: string;
    created_at: unknown;
  }>`
    select id, category, title, description, place_name, radius_km, when_text, details, status, created_at
    from inquiries where public_token = ${token}
  `;
  const inquiry = rows[0];
  if (!inquiry) return null;
  const photos = await sql<{ id: string; data_url: string }>`
    select id, data_url from inquiry_photos where inquiry_id = ${inquiry.id} order by created_at
  `;
  const offers = await sql<{
    id: string;
    status: string;
    price_cents: number | null;
    message: string;
    start_text: string;
    business_name: string;
    slug: string;
    city: string;
    verified: boolean;
  }>`
    select o.id, o.status, o.price_cents, o.message, o.start_text, b.name as business_name, b.slug, b.city, b.verified
    from inquiry_offers o
    join businesses b on b.id = o.business_id
    where o.inquiry_id = ${inquiry.id} and o.status in ('offered', 'accepted', 'lost')
    order by case when o.status = 'accepted' then 0 else 1 end, o.price_cents nulls last, o.updated_at
  `;
  const messages = await sql<{ id: string; offer_id: string; from_side: string; body: string; created_at: unknown }>`
    select m.id, m.offer_id, m.from_side, m.body, m.created_at
    from inquiry_messages m
    join inquiry_offers o on o.id = m.offer_id
    where o.inquiry_id = ${inquiry.id}
    order by m.created_at
  `;
  return {
    category: inquiry.category,
    title: inquiry.title,
    description: inquiry.description,
    details: inquiry.details,
    place: inquiry.place_name,
    radiusKm: inquiry.radius_km,
    whenText: inquiry.when_text,
    status: inquiry.status,
    photos: photos.map((photo) => ({ id: photo.id, url: photo.data_url })),
    offers: offers.map((offer) => ({
      id: offer.id,
      status: offer.status,
      priceCents: offer.price_cents,
      message: offer.message,
      startText: offer.start_text,
      name: offer.business_name,
      slug: offer.slug,
      city: offer.city,
      verified: offer.verified,
      messages: messages
        .filter((row) => row.offer_id === offer.id)
        .map((row) => ({ id: row.id, from: row.from_side, body: row.body, createdAt: asIso(row.created_at) })),
    })),
    waiting: (await sql<{ n: number }>`select count(*)::int as n from inquiry_offers where inquiry_id = ${inquiry.id} and status = 'pending'`)[0]?.n ?? 0,
  };
}

export async function acceptOffer(token: string, offerId: string) {
  const sql = await db();
  const inquiries = await sql<{ id: string; status: string; title: string; description: string; place_name: string; customer_name: string; customer_email: string; customer_phone: string; category: string }>`
    select id, status, title, description, place_name, customer_name, customer_email, customer_phone, category
    from inquiries where public_token = ${token}
  `;
  const inquiry = inquiries[0];
  if (!inquiry) throw new Error("Upit nije pronađen.");
  if (inquiry.status !== "open") throw new Error("Upit je već zatvoren.");
  const offers = await sql<{ id: string; business_id: string; status: string; price_cents: number | null; message: string }>`
    select id, business_id, status, price_cents, message from inquiry_offers
    where id = ${offerId} and inquiry_id = ${inquiry.id}
  `;
  const offer = offers[0];
  if (!offer || offer.status !== "offered") throw new Error("Ta ponuda više nije otvorena.");

  const customerId = id();
  const phoneNorm = normalizePhone(inquiry.customer_phone);
  await sql`
    insert into customers (id, business_id, name, email, phone, email_norm, phone_norm, city)
    values (${customerId}, ${offer.business_id}, ${inquiry.customer_name}, ${inquiry.customer_email}, ${inquiry.customer_phone}, ${normalizeEmail(inquiry.customer_email)}, ${phoneNorm}, ${inquiry.place_name})
  `;
  const bookingId = id();
  const reference = referenceCode();
  const bookingToken = publicToken();
  await sql`
    insert into bookings (
      id, business_id, customer_id, reference, public_token, service_name, custom_job, title, description,
      city, contact_name, contact_email, contact_phone, budget_min_cents, budget_max_cents, status, source, consent_at
    ) values (
      ${bookingId}, ${offer.business_id}, ${customerId}, ${reference}, ${bookingToken}, ${inquiry.category}, true,
      ${inquiry.title}, ${inquiry.description}, ${inquiry.place_name}, ${inquiry.customer_name}, ${inquiry.customer_email},
      ${inquiry.customer_phone}, ${offer.price_cents}, ${offer.price_cents}, 'new', 'inquiry', now()
    )
  `;
  const photos = await sql<{ data_url: string }>`select data_url from inquiry_photos where inquiry_id = ${inquiry.id}`;
  for (const photo of photos) {
    await sql`
      insert into booking_attachments (id, booking_id, business_id, kind, mime, data_url)
      values (${id()}, ${bookingId}, ${offer.business_id}, 'image', 'image/jpeg', ${photo.data_url})
    `;
  }
  await sql`update inquiry_offers set status = 'accepted', booking_id = ${bookingId}, updated_at = now() where id = ${offer.id}`;
  await sql`update inquiry_offers set status = 'lost', updated_at = now() where inquiry_id = ${inquiry.id} and id <> ${offer.id} and status in ('pending', 'offered')`;
  await sql`update inquiries set status = 'chosen' where id = ${inquiry.id}`;
  return { reference, token: bookingToken };
}

export async function listLeads(userId: string) {
  const member = await requireMember(userId);
  const sql = await db();
  const rows = await sql<{
    id: string;
    status: string;
    price_cents: number | null;
    message: string;
    start_text: string;
    title: string;
    description: string;
    place_name: string;
    radius_km: number;
    when_text: string;
    details: string;
    customer_name: string;
    customer_phone: string;
    customer_email: string;
    category: string;
    inquiry_status: string;
  }>`
    select o.id, o.status, o.price_cents, o.message, o.start_text,
      i.title, i.description, i.place_name, i.radius_km, i.when_text, i.details,
      i.customer_name, i.customer_phone, i.customer_email, i.category, i.status as inquiry_status
    from inquiry_offers o
    join inquiries i on i.id = o.inquiry_id
    where o.business_id = ${member.businessId}
    order by o.created_at desc
    limit 80
  `;
  const messages = await sql<{ id: string; offer_id: string; from_side: string; body: string; created_at: unknown }>`
    select m.id, m.offer_id, m.from_side, m.body, m.created_at
    from inquiry_messages m
    join inquiry_offers o on o.id = m.offer_id
    where o.business_id = ${member.businessId}
    order by m.created_at
    limit 400
  `;
  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    priceCents: row.price_cents,
    message: row.message,
    startText: row.start_text,
    title: row.title,
    description: row.description,
    details: row.details,
    place: row.place_name,
    radiusKm: row.radius_km,
    whenText: row.when_text,
    name: row.customer_name,
    phone: row.customer_phone,
    email: row.customer_email,
    category: row.category,
    inquiryStatus: row.inquiry_status,
    messages: messages
      .filter((item) => item.offer_id === row.id)
      .map((item) => ({ id: item.id, from: item.from_side, body: item.body, createdAt: asIso(item.created_at) })),
  }));
}

export async function answerLead(
  userId: string,
  input: { id: string; decision: "offer" | "pass"; priceEuros?: number; message?: string; startText?: string },
) {
  const member = await requireMember(userId);
  const sql = await db();
  const rows = await sql<{ id: string; status: string; inquiry_status: string }>`
    select o.id, o.status, i.status as inquiry_status
    from inquiry_offers o
    join inquiries i on i.id = o.inquiry_id
    where o.id = ${input.id} and o.business_id = ${member.businessId}
  `;
  const lead = rows[0];
  if (!lead) throw new Error("Upit nije pronađen.");
  if (lead.status !== "pending" || lead.inquiry_status !== "open") throw new Error("Na ovaj upit se više ne može odgovoriti.");
  if (input.decision === "pass") {
    await sql`update inquiry_offers set status = 'passed', updated_at = now() where id = ${lead.id}`;
    return { ok: true };
  }
  const message = text(input.message, 1500);
  if (message.length < 2) throw new Error("Napišite što nudite.");
  const euros = Number(input.priceEuros);
  const price = Number.isFinite(euros) && euros > 0 ? Math.round(euros * 100) : null;
  await sql`
    update inquiry_offers
    set status = 'offered', price_cents = ${price}, message = ${message}, start_text = ${text(input.startText, 160)}, updated_at = now()
    where id = ${lead.id}
  `;
  return { ok: true };
}

async function writeMessage(offerId: string, from: "customer" | "business", body: string) {
  const message = text(body, 1000);
  if (message.length < 2) throw new Error("Napišite poruku.");
  await rateLimit("inquiry-msg", 30, 15);
  const sql = await db();
  await sql`insert into inquiry_messages (id, offer_id, from_side, body) values (${id()}, ${offerId}, ${from}, ${message})`;
}

export async function postCustomerMessage(token: string, offerId: string, body: string) {
  const sql = await db();
  const rows = await sql<{ id: string; business_id: string; email: string | null; status: string; title: string }>`
    select o.id, o.business_id, o.status, b.email, i.title
    from inquiry_offers o
    join inquiries i on i.id = o.inquiry_id
    join businesses b on b.id = o.business_id
    where o.id = ${offerId} and i.public_token = ${token}
  `;
  const offer = rows[0];
  if (!offer) throw new Error("Ponuda nije pronađena.");
  if (offer.status !== "offered" && offer.status !== "accepted") throw new Error("Na ovu ponudu se još ne može pisati.");
  await writeMessage(offer.id, "customer", body);
  await notify({
    businessId: offer.business_id,
    audience: "business",
    kind: "inquiry",
    toEmail: offer.email,
    subject: `Poruka na upit: ${offer.title}`,
    body: `${text(body, 500)}\nOtvorite upite: ${link("/app/upiti")}`,
    allow: true,
  });
  return { ok: true };
}

export async function postBusinessMessage(userId: string, offerId: string, body: string) {
  const member = await requireMember(userId);
  const sql = await db();
  const rows = await sql<{ id: string; status: string; customer_email: string; public_token: string; title: string }>`
    select o.id, o.status, i.customer_email, i.public_token, i.title
    from inquiry_offers o
    join inquiries i on i.id = o.inquiry_id
    where o.id = ${offerId} and o.business_id = ${member.businessId}
  `;
  const offer = rows[0];
  if (!offer) throw new Error("Upit nije pronađen.");
  if (offer.status !== "offered" && offer.status !== "accepted") throw new Error("Prvo pošaljite ponudu, pa poruku.");
  await writeMessage(offer.id, "business", body);
  await notify({
    businessId: member.businessId,
    audience: "customer",
    kind: "inquiry",
    toEmail: offer.customer_email,
    subject: `Odgovor na upit: ${offer.title}`,
    body: `${text(body, 500)}\nVaš upit: ${link(`/upit/${offer.public_token}`)}`,
    allow: true,
  });
  return { ok: true };
}

export async function inquiriesForUser(userId: string, email: string) {
  const sql = await db();
  const rows = await sql<{ public_token: string; title: string; place_name: string; status: string; offers: number }>`
    select i.public_token, i.title, i.place_name, i.status,
      (select count(*)::int from inquiry_offers o where o.inquiry_id = i.id and o.status = 'offered') as offers
    from inquiries i
    where i.user_id = ${userId} or i.email_norm = ${normalizeEmail(email)}
    order by i.created_at desc
    limit 30
  `;
  return rows.map((row) => ({
    token: row.public_token,
    title: row.title,
    place: row.place_name,
    status: row.status,
    offers: Number(row.offers),
  }));
}
