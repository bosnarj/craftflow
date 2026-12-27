import QRCode from "qrcode";
import { getSessionUser } from "@/lib/auth/verify.server";
import { getSql } from "@/lib/db";
import { asIso, addMinutes, normalizeEmail, normalizePhone, zonedTimeToUtc } from "@/lib/craftflow/format";
import {
  assertDataUrl,
  assertWithinHours,
  businessEmail,
  consumeCaptcha,
  db,
  guardSameSite,
  id,
  insertAppointment,
  issueCaptcha,
  link,
  loadEntitlements,
  monthRequestCount,
  notify,
  publicToken,
  rateLimit,
  rateLimitKey,
  referenceCode,
  settingsOf,
} from "@/lib/craftflow/server/util.server";

function text(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

export async function getPublicProfile(slug: string) {
  const sql = await getSql();
  const businesses = await sql<{
    id: string;
    slug: string;
    name: string;
    headline: string;
    description: string;
    category: string;
    phone: string | null;
    email: string | null;
    address: string | null;
    address_public: boolean;
    website: string | null;
    instagram: string | null;
    facebook: string | null;
    whatsapp: string | null;
    logo_data: string | null;
    cover_data: string | null;
    accent: string;
    years_experience: number | null;
    qualifications: string | null;
    currency: string;
    service_area_label: string | null;
    travel_radius_km: number | null;
    timezone: string;
    seo_title: string | null;
    seo_description: string | null;
    published: boolean;
    city: string;
    languages: string;
    verified: boolean;
    remote_assessment: boolean;
  }>`
    select * from businesses where slug = ${slug} and published = true and suspended = false
  `;
  let business = businesses[0];
  if (!business) {
    const redirected = await sql<typeof businesses[number]>`
      select b.* from slug_redirects r
      join businesses b on b.id = r.business_id
      where r.slug = ${slug} and b.published = true and b.suspended = false
    `;
    business = redirected[0];
  }
  if (!business) return null;
  const [services, projects, images, reviews, hours, areas] = await Promise.all([
    sql<{
      id: string;
      name: string;
      description: string;
      price_cents: number | null;
      duration_min: number;
      image_data: string | null;
    }>`
      select id, name, description, price_cents, duration_min, image_data
      from business_services
      where business_id = ${business.id} and active = true
      order by sort_order, name
    `,
    sql<{ id: string; title: string; description: string; category: string }>`
      select id, title, description, category from portfolio_projects
      where business_id = ${business.id} order by created_at desc limit 12
    `,
    sql<{ project_id: string; data_url: string; caption: string; kind: string }>`
      select project_id, data_url, caption, kind from portfolio_images
      where business_id = ${business.id} order by sort_order
    `,
    sql<{ id: string; customer_name: string; rating: number; body: string; owner_response: string | null; created_at: unknown }>`
      select id, customer_name, rating, body, owner_response, created_at
      from reviews where business_id = ${business.id} and published = true
      order by created_at desc limit 20
    `,
    sql<{ weekday: number; open_time: string; close_time: string; closed: boolean }>`
      select weekday, open_time, close_time, closed from business_hours
      where business_id = ${business.id} order by weekday
    `,
    sql<{ label: string; radius_km: number | null }>`
      select label, radius_km from service_areas where business_id = ${business.id}
    `,
  ]);
  const rating =
    reviews.length === 0 ? null : reviews.reduce((sum, review) => sum + Number(review.rating), 0) / reviews.length;
  return {
    slug: business.slug,
    name: business.name,
    headline: business.headline,
    description: business.description,
    category: business.category,
    phone: business.phone,
    email: business.email,
    address: business.address_public ? business.address : null,
    website: business.website,
    instagram: business.instagram,
    facebook: business.facebook,
    whatsapp: business.whatsapp,
    logoUrl: business.logo_data,
    coverUrl: business.cover_data,
    accent: business.accent,
    years: business.years_experience,
    qualifications: business.qualifications,
    currency: business.currency,
    serviceArea: business.service_area_label,
    travelRadiusKm: business.travel_radius_km,
    timezone: business.timezone,
    seoTitle: business.seo_title || business.name,
    seoDescription: business.seo_description || business.headline || business.description.slice(0, 160),
    services: services.map((service) => ({
      id: service.id,
      name: service.name,
      description: service.description,
      priceCents: service.price_cents,
      durationMin: service.duration_min,
      imageUrl: service.image_data,
    })),
    portfolio: projects.map((project) => ({
      id: project.id,
      title: project.title,
      description: project.description,
      category: project.category,
      images: images
        .filter((image) => image.project_id === project.id)
        .map((image) => ({ url: image.data_url, caption: image.caption, kind: image.kind })),
    })),
    reviews: reviews.map((review) => ({
      id: review.id,
      name: review.customer_name,
      rating: Number(review.rating),
      body: review.body,
      response: review.owner_response,
      createdAt: asIso(review.created_at),
    })),
    rating,
    reviewCount: reviews.length,
    hours: hours.map((hour) => ({
      weekday: hour.weekday,
      open: hour.open_time,
      close: hour.close_time,
      closed: hour.closed,
    })),
    areas: areas.map((area) => ({ label: area.label, radiusKm: area.radius_km })),
    city: business.city ?? "",
    languages: business.languages ?? "",
    verified: Boolean(business.verified),
    remote: Boolean(business.remote_assessment),
  };
}

export async function trackEvent(input: { slug: string; kind: string; source?: string; serviceId?: string }) {
  const kinds = new Set(["profile", "service", "form_start", "request", "confirmed"]);
  if (!kinds.has(input.kind)) return;
  const sql = await getSql();
  const rows = await sql<{ id: string }>`select id from businesses where slug = ${input.slug} and published = true`;
  if (!rows[0]) return;
  const source = text(input.source, 80) || null;
  await sql`
    insert into analytics_events (id, business_id, kind, service_id, source)
    values (${id()}, ${rows[0].id}, ${input.kind}, ${input.serviceId ?? null}, ${source})
  `;
}

export async function profileQr(slug: string) {
  const sql = await getSql();
  const rows = await sql<{ slug: string }>`
    select slug from businesses where slug = ${slug} and published = true and suspended = false
  `;
  if (!rows[0]) throw new Error("Profil nije pronađen.");
  const url = link(`/majstor/${rows[0].slug}`);
  return { url: url || `/majstor/${rows[0].slug}`, svg: await qrSvg(url || `/majstor/${rows[0].slug}`) };
}

export async function newCaptcha() {
  guardSameSite();
  await rateLimit("captcha", 40, 60);
  return issueCaptcha();
}

type AttachmentInput = { dataUrl: string; kind: "image" | "video"; caption?: string; mime?: string };

type BookingInput = {
  slug: string;
  serviceId?: string | null;
  custom: boolean;
  title: string;
  description: string;
  problemType: string;
  urgency: string;
  preferredDate?: string | null;
  preferredTime?: string | null;
  budgetMin?: number | null;
  budgetMax?: number | null;
  street: string;
  city: string;
  postalCode: string;
  directions?: string;
  name: string;
  email: string;
  phone: string;
  contactMethod: string;
  attachments: AttachmentInput[];
  captchaId: string;
  captchaAnswer: string;
  honeypot?: string;
  consent: boolean;
  source?: string;
  sessionToken?: string;
};

export async function submitBooking(input: BookingInput) {
  guardSameSite();
  if (input.honeypot) throw new Error("Zahtjev nije poslan.");
  if (!input.consent) throw new Error("Prihvatite obavijest o privatnosti.");
  await rateLimit("booking", 8, 60);
  const emailNorm = normalizeEmail(text(input.email, 160));
  if (!emailNorm.includes("@")) throw new Error("Unesite ispravnu e-poštu.");
  await rateLimitKey(`booking-email:${emailNorm}`, 5, 60);
  await consumeCaptcha(text(input.captchaId, 80), text(input.captchaAnswer, 8));

  const sql = await db();
  const businesses = await sql<{
    id: string;
    name: string;
    timezone: string;
    currency: string;
    published: boolean;
  }>`
    select id, name, timezone, currency, published from businesses where slug = ${text(input.slug, 60)} and published = true
  `;
  const business = businesses[0];
  if (!business) throw new Error("Ovaj obrt trenutačno ne prima zahtjeve.");

  const entitlements = await loadEntitlements(business.id);
  const used = await monthRequestCount(business.id);
  if (entitlements.requestsPerMonth != null && used >= entitlements.requestsPerMonth) {
    throw new Error("Ovaj obrt je dosegao mjesečni limit zahtjeva.");
  }

  const name = text(input.name, 120);
  const phone = text(input.phone, 40);
  const title = text(input.title, 140);
  const description = text(input.description, 4000);
  const street = text(input.street, 160);
  const city = text(input.city, 80);
  const postal = text(input.postalCode, 16);
  if (!name || !phone || !title || !description || !street || !city || !postal) {
    throw new Error("Ispunite obavezna polja.");
  }
  const urgency = ["emergency", "soon", "flexible"].includes(input.urgency) ? input.urgency : "flexible";
  const method = ["email", "phone", "whatsapp"].includes(input.contactMethod) ? input.contactMethod : "email";
  const problem = text(input.problemType, 40) || "other";

  let service: { id: string; name: string; duration_min: number; instant_booking: boolean } | null = null;
  if (!input.custom && input.serviceId) {
    const services = await sql<{ id: string; name: string; duration_min: number; instant_booking: boolean }>`
      select id, name, duration_min, instant_booking from business_services
      where id = ${input.serviceId} and business_id = ${business.id} and active = true
    `;
    service = services[0] ?? null;
    if (!service) throw new Error("Odaberite uslugu.");
  }

  const attachments = Array.isArray(input.attachments) ? input.attachments.slice(0, 9) : [];
  const images = attachments.filter((file) => file.kind === "image");
  const videos = attachments.filter((file) => file.kind === "video");
  if (images.length > entitlements.maxPhotos) throw new Error("Previše fotografija za plan ovog obrta.");
  if (videos.length > 0 && !entitlements.video) {
    throw new Error("Video nije uključen u plan ovog obrta.");
  }
  if (videos.length > 1) throw new Error("Priložite samo jedan video.");
  for (const file of attachments) {
    assertDataUrl(file.dataUrl, file.kind === "video" ? "video" : "image");
  }

  const phoneNorm = normalizePhone(phone);
  const session = await getSessionUser(text(input.sessionToken, 400) || undefined).catch(() => null);
  const existing = await sql<{ id: string }>`
    select id from customers
    where business_id = ${business.id}
      and (
        (${emailNorm} <> '' and email_norm = ${emailNorm})
        or (${phoneNorm} <> '' and phone_norm = ${phoneNorm})
      )
    limit 1
  `;
  const customerId = existing[0]?.id ?? id();
  if (!existing[0]) {
    await sql`
      insert into customers (
        id, business_id, name, email, phone, email_norm, phone_norm, street, city, postal_code, user_id
      ) values (
        ${customerId}, ${business.id}, ${name}, ${emailNorm}, ${phone}, ${emailNorm}, ${phoneNorm},
        ${street}, ${city}, ${postal}, ${session?.id ?? null}
      )
    `;
  } else {
    await sql`
      update customers set
        name = ${name}, email = ${emailNorm}, phone = ${phone}, email_norm = ${emailNorm},
        phone_norm = ${phoneNorm}, street = ${street}, city = ${city}, postal_code = ${postal},
        user_id = coalesce(${session?.id ?? null}, user_id),
        updated_at = now()
      where id = ${customerId} and business_id = ${business.id}
    `;
  }

  const bookingId = id();
  const reference = referenceCode();
  const token = publicToken();
  const serviceName = service?.name ?? "Custom job";
  const preferredDate = /^\d{4}-\d{2}-\d{2}$/.test(input.preferredDate ?? "") ? input.preferredDate : null;
  const preferredTime = /^\d{2}:\d{2}$/.test(input.preferredTime ?? "") ? input.preferredTime : null;
  await sql`
    insert into bookings (
      id, business_id, customer_id, service_id, reference, public_token, service_name, custom_job,
      title, description, problem_type, urgency, preferred_date, preferred_time,
      budget_min_cents, budget_max_cents, street, city, postal_code, directions,
      contact_name, contact_email, contact_phone, contact_method, status, consent_at, source
    ) values (
      ${bookingId}, ${business.id}, ${customerId}, ${service?.id ?? null}, ${reference}, ${token},
      ${serviceName}, ${!service}, ${title}, ${description}, ${problem}, ${urgency},
      ${preferredDate}, ${preferredTime},
      ${numberOrNull(input.budgetMin)}, ${numberOrNull(input.budgetMax)},
      ${street}, ${city}, ${postal}, ${text(input.directions, 500)},
      ${name}, ${emailNorm}, ${phone}, ${method}, 'new', now(), ${text(input.source, 80) || null}
    )
  `;
  for (const file of attachments) {
    await sql`
      insert into booking_attachments (id, booking_id, business_id, kind, mime, caption, data_url)
      values (
        ${id()}, ${bookingId}, ${business.id}, ${file.kind === "video" ? "video" : "image"},
        ${file.kind === "video" ? file.mime || "video/mp4" : "image/jpeg"},
        ${text(file.caption, 200)}, ${file.dataUrl}
      )
    `;
  }
  await sql`
    insert into booking_messages (id, booking_id, business_id, author, body)
    values (${id()}, ${bookingId}, ${business.id}, 'system', ${"Request submitted."})
  `;
  await sql`
    insert into analytics_events (id, business_id, kind, service_id, source)
    values (${id()}, ${business.id}, 'request', ${service?.id ?? null}, ${text(input.source, 80) || null})
  `;

  const settings = await settingsOf(sql, business.id);
  const biz = await businessEmail(sql, business.id);
  const portal = link(`/c/${token}`);
  let status = "new";
  let instant = false;

  if (service?.instant_booking && preferredDate && preferredTime) {
    try {
      const start = zonedTimeToUtc(preferredDate, preferredTime, business.timezone || "Europe/Berlin");
      const end = addMinutes(start, service.duration_min || 60);
      await assertWithinHours(business.id, start, end);
      const address = `${street}, ${postal} ${city}`;
      const created = await insertAppointment({
        businessId: business.id,
        bookingId,
        type: "job",
        title: `${serviceName} · ${name}`,
        startsAt: start,
        endsAt: end,
        customerName: name,
        customerPhone: phone,
        address,
        description,
        serviceType: serviceName,
        reference,
      });
      if (!created.conflict && created.id) {
        instant = true;
        status = "confirmed";
        await sql`update bookings set status = 'confirmed', updated_at = now() where id = ${bookingId}`;
        await sql`
          insert into analytics_events (id, business_id, kind, service_id)
          values (${id()}, ${business.id}, 'confirmed', ${service.id})
        `;
      }
    } catch {
      instant = false;
    }
  }

  const receivedBody = instant
    ? `Your job with ${business.name} is confirmed.\nReference: ${reference}\nKeep this link to view or update the booking:\n${portal}`
    : `We received your request for ${business.name}.\nReference: ${reference}\nThe business will review it before anything is confirmed.\nYour private link:\n${portal}`;
  await notify({
    businessId: business.id,
    bookingId,
    audience: "customer",
    kind: instant ? "job_confirmed" : "request_received",
    toEmail: emailNorm,
    subject: instant ? `Job confirmed · ${reference}` : `Request received · ${reference}`,
    body: receivedBody,
    allow: settings.customer_emails,
  });
  await notify({
    businessId: business.id,
    bookingId,
    audience: "business",
    kind: "new_request",
    toEmail: biz?.email ?? null,
    subject: `New request ${reference}: ${title}`,
    body: `${name} asked for ${serviceName}.\n${description.slice(0, 500)}\n${street}, ${postal} ${city}\nOpen it in CraftFlow: ${link(`/app/requests/${bookingId}`)}`,
    allow: settings.notify_new_request,
  });

  return { reference, token, status, instant, businessName: business.name };
}

function numberOrNull(value: number | null | undefined) {
  if (value == null || Number.isNaN(Number(value))) return null;
  return Math.round(Number(value));
}

export async function getPortal(token: string) {
  const sql = await db();
  const bookings = await sql<{
    id: string;
    business_id: string;
    reference: string;
    service_name: string;
    title: string;
    description: string;
    status: string;
    street: string;
    city: string;
    postal_code: string;
    preferred_date: string | null;
    preferred_time: string | null;
    contact_name: string;
    urgency: string;
    created_at: unknown;
  }>`
    select id, business_id, reference, service_name, title, description, status, street, city,
           postal_code, preferred_date, preferred_time, contact_name, urgency, created_at
    from bookings where public_token = ${token}
  `;
  const booking = bookings[0];
  if (!booking) return null;
  const businesses = await sql<{ name: string; slug: string; phone: string | null; timezone: string; accent: string }>`
    select name, slug, phone, timezone, accent from businesses where id = ${booking.business_id}
  `;
  const business = businesses[0];
  const [messages, slots, appointments, attachments, review] = await Promise.all([
    sql<{ id: string; author: string; body: string; created_at: unknown }>`
      select id, author, body, created_at from booking_messages
      where booking_id = ${booking.id} and author <> 'system'
      order by created_at
    `,
    sql<{ id: string; starts_at: unknown; ends_at: unknown; status: string }>`
      select id, starts_at, ends_at, status from proposed_slots
      where booking_id = ${booking.id} and status = 'offered' order by starts_at
    `,
    sql<{ id: string; type: string; title: string; starts_at: unknown; ends_at: unknown; status: string; address: string | null }>`
      select id, type, title, starts_at, ends_at, status, address from appointments
      where booking_id = ${booking.id} and status = 'scheduled' order by starts_at
    `,
    sql<{ id: string; kind: string; caption: string; data_url: string }>`
      select id, kind, caption, data_url from booking_attachments where booking_id = ${booking.id} order by created_at
    `,
    sql<{ rating: number; body: string; owner_response: string | null }>`
      select rating, body, owner_response from reviews where booking_id = ${booking.id}
    `,
  ]);
  return {
    reference: booking.reference,
    serviceName: booking.service_name,
    title: booking.title,
    description: booking.description,
    status: booking.status,
    address: `${booking.street}, ${booking.postal_code} ${booking.city}`,
    preferredDate: booking.preferred_date,
    preferredTime: booking.preferred_time,
    contactName: booking.contact_name,
    urgency: booking.urgency,
    createdAt: asIso(booking.created_at),
    business: business
      ? { name: business.name, slug: business.slug, phone: business.phone, timezone: business.timezone, accent: business.accent }
      : null,
    messages: messages.map((message) => ({
      id: message.id,
      author: message.author,
      body: message.body,
      createdAt: asIso(message.created_at),
    })),
    slots: slots.map((slot) => ({ id: slot.id, startsAt: asIso(slot.starts_at), endsAt: asIso(slot.ends_at) })),
    appointments: appointments.map((appt) => ({
      id: appt.id,
      type: appt.type,
      title: appt.title,
      startsAt: asIso(appt.starts_at),
      endsAt: asIso(appt.ends_at),
      address: appt.address,
    })),
    attachments: attachments.map((file) => ({
      id: file.id,
      kind: file.kind,
      caption: file.caption,
      dataUrl: file.data_url,
    })),
    review: review[0]
      ? { rating: Number(review[0].rating), body: review[0].body, response: review[0].owner_response }
      : null,
  };
}

export async function customerReply(input: {
  token: string;
  message: string;
  attachments?: AttachmentInput[];
}) {
  guardSameSite();
  await rateLimit("portal", 20, 60);
  const sql = await db();
  const bookings = await sql<{ id: string; business_id: string; status: string; reference: string; contact_email: string }>`
    select id, business_id, status, reference, contact_email from bookings where public_token = ${input.token}
  `;
  const booking = bookings[0];
  if (!booking) throw new Error("Ova poveznica nije valjana.");
  if (["completed", "declined", "cancelled"].includes(booking.status)) {
    throw new Error("Ovaj zahtjev je zatvoren.");
  }
  const entitlements = await loadEntitlements(booking.business_id);
  const message = text(input.message, 4000);
  const files = (input.attachments ?? []).slice(0, 6);
  if (!message && files.length === 0) throw new Error("Dodajte poruku ili datoteku.");
  const images = files.filter((file) => file.kind !== "video");
  const videos = files.filter((file) => file.kind === "video");
  if (videos.length && !entitlements.video) throw new Error("Video nije dostupan.");
  for (const file of files) assertDataUrl(file.dataUrl, file.kind === "video" ? "video" : "image");
  if (images.length > entitlements.maxPhotos) throw new Error("Previše fotografija.");
  if (message) {
    await sql`
      insert into booking_messages (id, booking_id, business_id, author, body)
      values (${id()}, ${booking.id}, ${booking.business_id}, 'customer', ${message})
    `;
  }
  for (const file of files) {
    await sql`
      insert into booking_attachments (id, booking_id, business_id, kind, mime, caption, data_url)
      values (
        ${id()}, ${booking.id}, ${booking.business_id}, ${file.kind === "video" ? "video" : "image"},
        ${file.kind === "video" ? "video/mp4" : "image/jpeg"}, ${text(file.caption, 200)}, ${file.dataUrl}
      )
    `;
  }
  await sql`
    update bookings set status = 'under_review', updated_at = now()
    where id = ${booking.id} and status in ('new', 'awaiting_info', 'under_review')
  `;
  const settings = await settingsOf(sql, booking.business_id);
  const biz = await businessEmail(sql, booking.business_id);
  await notify({
    businessId: booking.business_id,
    bookingId: booking.id,
    audience: "business",
    kind: files.length ? "new_media" : "customer_updated",
    toEmail: biz?.email ?? null,
    subject: `Customer updated ${booking.reference}`,
    body: message || "The customer added files.",
    allow: files.length ? settings.notify_media : settings.notify_customer_update,
  });
  return { ok: true };
}

export async function customerPickSlot(input: { token: string; slotId: string }) {
  guardSameSite();
  await rateLimit("portal", 20, 60);
  const sql = await db();
  const bookings = await sql<{
    id: string;
    business_id: string;
    status: string;
    reference: string;
    contact_name: string;
    contact_phone: string;
    contact_email: string;
    street: string;
    city: string;
    postal_code: string;
    service_name: string;
    description: string;
    assigned_employee_id: string | null;
  }>`
    select id, business_id, status, reference, contact_name, contact_phone, contact_email,
           street, city, postal_code, service_name, description, assigned_employee_id
    from bookings where public_token = ${input.token}
  `;
  const booking = bookings[0];
  if (!booking || booking.status !== "inspection_required") throw new Error("Nema obilaska koji čeka termin.");
  const slots = await sql<{ id: string; starts_at: unknown; ends_at: unknown }>`
    select id, starts_at, ends_at from proposed_slots
    where id = ${input.slotId} and booking_id = ${booking.id} and status = 'offered'
  `;
  const slot = slots[0];
  if (!slot) throw new Error("Taj termin više nije slobodan.");
  const starts = asIso(slot.starts_at);
  const ends = asIso(slot.ends_at);
  if (!starts || !ends) throw new Error("Taj termin više nije slobodan.");
  const address = `${booking.street}, ${booking.postal_code} ${booking.city}`;
  const created = await insertAppointment({
    businessId: booking.business_id,
    bookingId: booking.id,
    employeeId: booking.assigned_employee_id,
    type: "inspection",
    title: `Inspection · ${booking.contact_name}`,
    startsAt: starts,
    endsAt: ends,
    customerName: booking.contact_name,
    customerPhone: booking.contact_phone,
    address,
    description: booking.description,
    serviceType: booking.service_name,
    reference: booking.reference,
  });
  if (created.conflict) throw new Error("Taj termin je upravo zauzet. Odaberite drugi.");
  await sql`update proposed_slots set status = 'expired' where booking_id = ${booking.id} and status = 'offered'`;
  await sql`update proposed_slots set status = 'selected' where id = ${slot.id}`;
  await sql`update bookings set status = 'awaiting_confirmation', updated_at = now() where id = ${booking.id}`;
  const settings = await settingsOf(sql, booking.business_id);
  const biz = await businessEmail(sql, booking.business_id);
  await notify({
    businessId: booking.business_id,
    bookingId: booking.id,
    audience: "customer",
    kind: "inspection_confirmed",
    toEmail: booking.contact_email,
    subject: `Inspection booked · ${booking.reference}`,
    body: `Your inspection with ${biz?.name ?? "the business"} is booked.\nLink: ${link(`/c/${input.token}`)}`,
    allow: settings.customer_emails,
  });
  await notify({
    businessId: booking.business_id,
    bookingId: booking.id,
    audience: "business",
    kind: "inspection_booking",
    toEmail: biz?.email ?? null,
    subject: `Inspection booked · ${booking.reference}`,
    body: `${booking.contact_name} picked an inspection time.`,
    allow: settings.notify_inspection,
  });
  return { ok: true, startsAt: starts, endsAt: ends };
}

export async function customerReview(input: { token: string; rating: number; body: string }) {
  guardSameSite();
  await rateLimit("portal", 10, 60);
  const sql = await db();
  const bookings = await sql<{ id: string; business_id: string; status: string; contact_name: string; reference: string }>`
    select id, business_id, status, contact_name, reference from bookings where public_token = ${input.token}
  `;
  const booking = bookings[0];
  if (!booking || booking.status !== "completed") throw new Error("Recenzija je moguća tek nakon završenog posla.");
  const rating = Math.round(Number(input.rating));
  if (rating < 1 || rating > 5) throw new Error("Odaberite ocjenu od 1 do 5.");
  const existing = await sql<{ id: string }>`select id from reviews where booking_id = ${booking.id}`;
  if (existing[0]) throw new Error("Recenzija za ovaj posao već postoji.");
  await sql`
    insert into reviews (id, business_id, booking_id, customer_name, rating, body, published)
    values (${id()}, ${booking.business_id}, ${booking.id}, ${booking.contact_name}, ${rating}, ${text(input.body, 2000)}, true)
  `;
  const biz = await businessEmail(sql, booking.business_id);
  const settings = await settingsOf(sql, booking.business_id);
  await notify({
    businessId: booking.business_id,
    bookingId: booking.id,
    audience: "business",
    kind: "review",
    toEmail: biz?.email ?? null,
    subject: `New review · ${booking.reference}`,
    body: `${booking.contact_name} left ${rating}/5.`,
    allow: settings.notify_customer_update,
  });
  return { ok: true };
}

export async function customerCancel(token: string) {
  guardSameSite();
  await rateLimit("portal", 10, 60);
  const sql = await db();
  const { deleteGoogleEvent } = await import("./google.server");
  const bookings = await sql<{ id: string; business_id: string; status: string; reference: string; contact_email: string }>`
    select id, business_id, status, reference, contact_email from bookings where public_token = ${token}
  `;
  const booking = bookings[0];
  if (!booking) throw new Error("Ova poveznica nije valjana.");
  if (["completed", "cancelled", "declined"].includes(booking.status)) {
    throw new Error("Ovaj zahtjev je već zatvoren.");
  }
  const appts = await sql<{ id: string; google_event_id: string | null }>`
    update appointments set status = 'cancelled', updated_at = now()
    where booking_id = ${booking.id} and business_id = ${booking.business_id} and status = 'scheduled'
    returning id, google_event_id
  `;
  for (const appt of appts) {
    if (appt.google_event_id) await deleteGoogleEvent(booking.business_id, appt.google_event_id);
  }
  await sql`update bookings set status = 'cancelled', updated_at = now() where id = ${booking.id}`;
  const settings = await settingsOf(sql, booking.business_id);
  const biz = await businessEmail(sql, booking.business_id);
  await notify({
    businessId: booking.business_id,
    bookingId: booking.id,
    audience: "business",
    kind: "cancellation",
    toEmail: biz?.email ?? null,
    subject: `Booking cancelled · ${booking.reference}`,
    body: "The customer cancelled this request.",
    allow: settings.notify_cancellation,
  });
  return { ok: true };
}

export async function icsForToken(token: string) {
  const sql = await db();
  const rows = await sql<{ business_id: string }>`
    select business_id from calendar_integrations where ics_token = ${token} and provider = 'craftflow'
  `;
  if (!rows[0]) return null;
  const events = await sql<{
    id: string;
    title: string;
    starts_at: unknown;
    ends_at: unknown;
    description: string | null;
    address: string | null;
    customer_name: string | null;
    customer_phone: string | null;
    reference: string | null;
    service_type: string | null;
  }>`
    select id, title, starts_at, ends_at, description, address, customer_name, customer_phone, reference, service_type
    from appointments
    where business_id = ${rows[0].business_id} and status = 'scheduled' and type <> 'block'
    order by starts_at
  `;
  const stamp = toIcs(new Date().toISOString());
  const body = events
    .map((event) => {
      const start = asIso(event.starts_at);
      const end = asIso(event.ends_at);
      if (!start || !end) return "";
      const details = [
        event.service_type,
        event.customer_name,
        event.customer_phone,
        event.reference ? `Ref ${event.reference}` : "",
        event.description ?? "",
      ]
        .filter(Boolean)
        .join("\\n");
      return [
        "BEGIN:VEVENT",
        `UID:${event.id}@craftflow`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${toIcs(start)}`,
        `DTEND:${toIcs(end)}`,
        `SUMMARY:${icsEscape(event.title)}`,
        `DESCRIPTION:${icsEscape(details)}`,
        `LOCATION:${icsEscape(event.address ?? "")}`,
        "END:VEVENT",
      ].join("\r\n");
    })
    .filter(Boolean)
    .join("\r\n");
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//CraftFlow//EN\r\nCALSCALE:GREGORIAN\r\n${body}\r\nEND:VCALENDAR\r\n`;
}

function toIcs(iso: string) {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function icsEscape(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

export async function qrSvg(value: string) {
  return QRCode.toString(value, {
    type: "svg",
    margin: 1,
    color: { dark: "#102033", light: "#00000000" },
  });
}

export async function stripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}
