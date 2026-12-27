import { createHmac, timingSafeEqual } from "node:crypto";
import { getSql } from "@/lib/db";
import {
  addMinutes,
  asIso,
  hexColor,
  isCategory,
  normalizeEmail,
  slugify,
  zonedTimeToUtc,
} from "@/lib/craftflow/format";
import { findPlace } from "@/lib/craftflow/places";
import { isPlanId, type PlanId } from "@/lib/craftflow/plans";
import { qrSvg } from "@/lib/craftflow/server/public.server";
import {
  assertDataUrl,
  assertWithinHours,
  businessEmail,
  cancelAppointmentRow,
  db,
  getMember,
  id,
  insertAppointment,
  isPlan,
  link,
  loadEntitlements,
  monthRequestCount,
  notify,
  publicToken,
  requireMember,
  rescheduleAppointment,
  safeHex,
  settingsOf,
  type Role,
} from "@/lib/craftflow/server/util.server";

function text(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function intOrNull(value: unknown) {
  if (value == null || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.round(n);
}

async function profileOf(userId: string) {
  const sql = await db();
  const rows = await sql<{ full_name: string | null; phone: string | null; locale: string }>`
    select full_name, phone, locale from profiles where user_id = ${userId}
  `;
  return rows[0] ? { fullName: rows[0].full_name, phone: rows[0].phone, locale: rows[0].locale } : null;
}

export async function getWorkspace(userId: string) {
  const member = await getMember(userId);
  const profile = await profileOf(userId);
  if (!member) return { profile, business: null as null };
  const sql = await db();
  const businesses = await sql<Record<string, unknown>>`select * from businesses where id = ${member.businessId}`;
  const business = businesses[0];
  if (!business) return { profile, business: null as null };
  const [services, hours, areas, settings, subs] = await Promise.all([
    sql<Record<string, unknown>>`
      select id, name, description, price_cents, duration_min, image_data, instant_booking, active, sort_order
      from business_services where business_id = ${member.businessId} order by sort_order, name
    `,
    sql<{ weekday: number; open_time: string; close_time: string; closed: boolean }>`
      select weekday, open_time, close_time, closed from business_hours
      where business_id = ${member.businessId} order by weekday
    `,
    sql<{ id: string; label: string; radius_km: number | null }>`
      select id, label, radius_km from service_areas where business_id = ${member.businessId}
    `,
    settingsOf(sql, member.businessId),
    sql<{ plan: string; status: string; trial_ends_at: unknown; intended_plan: string | null; current_period_end: unknown }>`
      select plan, status, trial_ends_at, intended_plan, current_period_end
      from subscriptions where business_id = ${member.businessId}
    `,
  ]);
  const entitlements = await loadEntitlements(member.businessId);
  const used = await monthRequestCount(member.businessId);
  const counts = await sql<{ status: string; n: number }>`
    select status, count(*)::int as n from bookings where business_id = ${member.businessId} group by status
  `;
  const today = new Date().toISOString();
  const upcoming = await sql<{ n: number }>`
    select count(*)::int as n from appointments
    where business_id = ${member.businessId} and status = 'scheduled' and type <> 'block' and ends_at >= ${today}
  `;
  return {
    profile,
    role: member.role,
    employeeId: member.employeeId,
    entitlements,
    requestsThisMonth: used,
    counts: Object.fromEntries(counts.map((row) => [row.status, row.n])),
    upcoming: upcoming[0]?.n ?? 0,
    subscription: subs[0]
      ? {
          plan: subs[0].plan,
          status: subs[0].status,
          trialEndsAt: asIso(subs[0].trial_ends_at),
          intendedPlan: subs[0].intended_plan,
          periodEnd: asIso(subs[0].current_period_end),
        }
      : null,
    settings: {
      notifyNewRequest: settings.notify_new_request,
      notifyMedia: settings.notify_media,
      notifyCustomerUpdate: settings.notify_customer_update,
      notifyInspection: settings.notify_inspection,
      notifyCancellation: settings.notify_cancellation,
      customerEmails: settings.customer_emails,
    },
    business: mapBusiness(business),
    services: services.map(mapService),
    hours: hours.map((hour) => ({
      weekday: hour.weekday,
      open: hour.open_time,
      close: hour.close_time,
      closed: hour.closed,
    })),
    areas: areas.map((area) => ({ id: area.id, label: area.label, radiusKm: area.radius_km })),
  };
}

function mapBusiness(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    headline: String(row.headline ?? ""),
    description: String(row.description ?? ""),
    category: String(row.category),
    phone: (row.phone as string | null) ?? null,
    email: (row.email as string | null) ?? null,
    address: (row.address as string | null) ?? null,
    addressPublic: Boolean(row.address_public),
    website: (row.website as string | null) ?? null,
    instagram: (row.instagram as string | null) ?? null,
    facebook: (row.facebook as string | null) ?? null,
    whatsapp: (row.whatsapp as string | null) ?? null,
    logoUrl: (row.logo_data as string | null) ?? null,
    coverUrl: (row.cover_data as string | null) ?? null,
    accent: String(row.accent ?? "#0e5bd7"),
    years: row.years_experience == null ? null : Number(row.years_experience),
    qualifications: (row.qualifications as string | null) ?? null,
    currency: String(row.currency ?? "EUR"),
    serviceArea: (row.service_area_label as string | null) ?? null,
    travelRadiusKm: row.travel_radius_km == null ? null : Number(row.travel_radius_km),
    timezone: String(row.timezone ?? "Europe/Berlin"),
    published: Boolean(row.published),
    city: String(row.city ?? ""),
    postalCode: String(row.postal_code ?? ""),
    languages: String(row.languages ?? ""),
    remoteAssessment: Boolean(row.remote_assessment),
    verified: Boolean(row.verified),
    onboardingStep: Number(row.onboarding_step ?? 1),
    seoTitle: (row.seo_title as string | null) ?? null,
    seoDescription: (row.seo_description as string | null) ?? null,
  };
}

function mapService(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description ?? ""),
    priceCents: row.price_cents == null ? null : Number(row.price_cents),
    durationMin: Number(row.duration_min ?? 60),
    imageUrl: (row.image_data as string | null) ?? null,
    instant: Boolean(row.instant_booking),
    active: Boolean(row.active),
  };
}

type Onboarding = {
  name?: string;
  ownerName?: string;
  ownerPhone?: string;
  category?: string;
  headline?: string;
  description?: string;
  logoData?: string | null;
  coverData?: string | null;
  email?: string;
  phone?: string;
  address?: string;
  addressPublic?: boolean;
  website?: string;
  instagram?: string;
  facebook?: string;
  whatsapp?: string;
  services?: {
    name: string;
    description?: string;
    priceCents?: number | null;
    durationMin?: number;
    instant?: boolean;
  }[];
  hours?: { weekday: number; open: string; close: string; closed: boolean }[];
  areas?: { label: string; radiusKm?: number | null }[];
  travelRadiusKm?: number | null;
  timezone?: string;
  currency?: string;
  accent?: string;
  years?: number | null;
  qualifications?: string;
  serviceArea?: string;
  publish?: boolean;
  step?: number;
  seoTitle?: string;
  seoDescription?: string;
  city?: string;
  postalCode?: string;
  languages?: string;
  remoteAssessment?: boolean;
  slug?: string;
};

export async function saveOnboarding(userId: string, input: Onboarding) {
  const existing = await getMember(userId);
  if (existing && existing.role !== "owner") throw new Error("Samo vlasnik može uređivati uvod.");
  const sql = await db();
  const ownerName = text(input.ownerName, 120);
  if (ownerName) {
    await sql`
      insert into profiles (user_id, full_name, phone, kind, updated_at)
      values (${userId}, ${ownerName}, ${text(input.ownerPhone, 40) || null}, 'partner', now())
      on conflict (user_id) do update set full_name = ${ownerName}, kind = 'partner',
        phone = coalesce(${text(input.ownerPhone, 40) || null}, profiles.phone), updated_at = now()
    `;
  }
  if (!existing) {
    const name = text(input.name, 80);
    if (name.length < 2) throw new Error("Unesite naziv obrta.");
    const businessId = id();
    let slug = slugify(name);
    for (let n = 2; n < 50; n += 1) {
      const taken = await sql<{ id: string }>`select id from businesses where slug = ${slug}`;
      if (!taken[0]) break;
      slug = `${slugify(name).slice(0, 42)}-${n}`;
    }
    const category = isCategory(input.category ?? "") ? input.category! : "handyman";
    await sql`
      insert into businesses (
        id, owner_user_id, slug, name, headline, description, category, timezone, currency, onboarding_step
      ) values (
        ${businessId}, ${userId}, ${slug}, ${name},
        ${text(input.headline, 140) || defaultHeadline(category)},
        ${text(input.description, 2000)}, ${category}, 'Europe/Berlin', 'EUR', ${input.step ?? 2}
      )
    `;
    await sql`
      insert into business_members (id, business_id, user_id, role)
      values (${id()}, ${businessId}, ${userId}, 'owner')
    `;
    await sql`
      insert into employees (id, business_id, user_id, name, email, role, color, invite_status)
      values (
        ${id()}, ${businessId}, ${userId}, ${ownerName || name},
        ${normalizeEmail(text(input.email, 160)) || `${userId}@members.craftflow`},
        'owner', '#0e5bd7', 'active'
      )
    `;
    await sql`insert into business_settings (business_id) values (${businessId})`;
    await seedHours(businessId);
    await sql`
      insert into subscriptions (id, business_id, plan, status)
      values (${id()}, ${businessId}, 'free', 'active')
    `;
    await sql`
      insert into calendar_integrations (id, business_id, provider, status, ics_token)
      values (${id()}, ${businessId}, 'craftflow', 'connected', ${publicToken()})
    `;
    await sql`
      insert into calendar_integrations (id, business_id, provider, status)
      values (${id()}, ${businessId}, 'google', 'disconnected')
    `;
    return getWorkspace(userId);
  }
  await applyBusinessPatch(existing.businessId, input);
  if (input.services?.length) await addServices(existing.businessId, input.services);
  if (input.hours?.length) await writeHours(existing.businessId, input.hours);
  if (input.areas) await writeAreas(existing.businessId, input.areas);
  if (input.step) {
    await sql`update businesses set onboarding_step = ${input.step}, updated_at = now() where id = ${existing.businessId}`;
  }
  if (input.publish) {
    const biz = await sql<{ name: string; description: string }>`
      select name, description from businesses where id = ${existing.businessId}
    `;
    if (!biz[0]?.name) throw new Error("Dodajte naziv prije objave.");
    await sql`update businesses set published = true, updated_at = now() where id = ${existing.businessId}`;
  }
  return getWorkspace(userId);
}

function defaultHeadline(category: string) {
  const map: Record<string, string> = {
    electrician: "Licensed electrical work, quoted from real photos.",
    plumber: "Plumbing repairs and installs, reviewed before we drive out.",
    tiler: "Tiling and bathroom work with a clear plan.",
    painter: "Painting and decorating, scoped from your photos.",
    carpenter: "Carpentry and fitting, planned before the visit.",
    hvac: "Heating and cooling, diagnosed from what you send.",
    handyman: "Practical repairs, booked without the phone tag.",
    construction: "Renovation work, scoped before anyone comes on site.",
    roofer: "Roof repairs, scoped from photos before the visit.",
    cleaning: "Cleaning booked with the rooms and the photos up front.",
  };
  return map[category] ?? "Trade work, booked with the details up front.";
}

async function seedHours(businessId: string) {
  const sql = await db();
  for (let day = 0; day < 7; day += 1) {
    const closed = day === 0;
    const open = day === 6 ? "09:00" : "08:00";
    const close = day === 6 ? "13:00" : "17:00";
    await sql`
      insert into business_hours (id, business_id, weekday, open_time, close_time, closed)
      values (${id()}, ${businessId}, ${day}, ${open}, ${close}, ${closed})
    `;
  }
}

async function applyBusinessPatch(businessId: string, input: Onboarding) {
  const sql = await db();
  const category = input.category && isCategory(input.category) ? input.category : null;
  if (input.logoData) assertDataUrl(input.logoData, "image");
  if (input.coverData) assertDataUrl(input.coverData, "image");
  await sql`
    update businesses set
      name = coalesce(${text(input.name, 80) || null}, name),
      headline = coalesce(${text(input.headline, 160) || null}, headline),
      description = coalesce(${input.description != null ? text(input.description, 4000) : null}, description),
      category = coalesce(${category}, category),
      phone = coalesce(${input.phone != null ? text(input.phone, 40) : null}, phone),
      email = coalesce(${input.email != null ? normalizeEmail(text(input.email, 160)) : null}, email),
      address = coalesce(${input.address != null ? text(input.address, 200) : null}, address),
      address_public = coalesce(${input.addressPublic ?? null}, address_public),
      website = coalesce(${input.website != null ? text(input.website, 200) : null}, website),
      instagram = coalesce(${input.instagram != null ? text(input.instagram, 120) : null}, instagram),
      facebook = coalesce(${input.facebook != null ? text(input.facebook, 200) : null}, facebook),
      whatsapp = coalesce(${input.whatsapp != null ? text(input.whatsapp, 40) : null}, whatsapp),
      logo_data = coalesce(${input.logoData === null ? null : input.logoData || null}, logo_data),
      cover_data = coalesce(${input.coverData === null ? null : input.coverData || null}, cover_data),
      accent = coalesce(${input.accent ? safeHex(input.accent) : null}, accent),
      years_experience = coalesce(${intOrNull(input.years)}, years_experience),
      qualifications = coalesce(${input.qualifications != null ? text(input.qualifications, 1000) : null}, qualifications),
      currency = coalesce(${input.currency ? text(input.currency, 8).toUpperCase() : null}, currency),
      service_area_label = coalesce(${input.serviceArea != null ? text(input.serviceArea, 160) : null}, service_area_label),
      travel_radius_km = coalesce(${intOrNull(input.travelRadiusKm)}, travel_radius_km),
      timezone = coalesce(${input.timezone ? text(input.timezone, 64) : null}, timezone),
      seo_title = coalesce(${input.seoTitle != null ? text(input.seoTitle, 80) : null}, seo_title),
      seo_description = coalesce(${input.seoDescription != null ? text(input.seoDescription, 180) : null}, seo_description),
      city = coalesce(${input.city != null ? text(input.city, 80) : null}, city),
      postal_code = coalesce(${input.postalCode != null ? text(input.postalCode, 16) : null}, postal_code),
      languages = coalesce(${input.languages != null ? text(input.languages, 120) : null}, languages),
      remote_assessment = coalesce(${input.remoteAssessment ?? null}, remote_assessment),
      updated_at = now()
    where id = ${businessId}
  `;
  const named = text(input.city, 80) || text(input.serviceArea, 80);
  const place = findPlace(named);
  if (place) {
    await sql`
      update businesses set latitude = ${place.lat}, longitude = ${place.lng}, city = case when city = '' then ${place.name} else city end
      where id = ${businessId}
    `;
  }
}

async function addServices(
  businessId: string,
  services: NonNullable<Onboarding["services"]>,
) {
  const sql = await db();
  let order = 0;
  for (const service of services.slice(0, 24)) {
    const name = text(service.name, 80);
    if (!name) continue;
    const existing = await sql<{ id: string }>`
      select id from business_services where business_id = ${businessId} and lower(name) = lower(${name})
    `;
    if (existing[0]) continue;
    await sql`
      insert into business_services (
        id, business_id, name, description, price_cents, duration_min, instant_booking, sort_order
      ) values (
        ${id()}, ${businessId}, ${name}, ${text(service.description, 800)},
        ${intOrNull(service.priceCents)}, ${intOrNull(service.durationMin) ?? 60},
        ${Boolean(service.instant)}, ${order}
      )
    `;
    order += 1;
  }
}

async function writeHours(
  businessId: string,
  hours: NonNullable<Onboarding["hours"]>,
) {
  const sql = await db();
  for (const hour of hours) {
    if (hour.weekday < 0 || hour.weekday > 6) continue;
    const open = /^\d{2}:\d{2}$/.test(hour.open) ? hour.open : "08:00";
    const close = /^\d{2}:\d{2}$/.test(hour.close) ? hour.close : "17:00";
    await sql`
      insert into business_hours (id, business_id, weekday, open_time, close_time, closed)
      values (${id()}, ${businessId}, ${hour.weekday}, ${open}, ${close}, ${Boolean(hour.closed)})
      on conflict (business_id, weekday) do update
      set open_time = ${open}, close_time = ${close}, closed = ${Boolean(hour.closed)}
    `;
  }
}

async function writeAreas(businessId: string, areas: NonNullable<Onboarding["areas"]>) {
  const sql = await db();
  await sql`delete from service_areas where business_id = ${businessId}`;
  for (const area of areas.slice(0, 12)) {
    const label = text(area.label, 80);
    if (!label) continue;
    await sql`
      insert into service_areas (id, business_id, label, radius_km)
      values (${id()}, ${businessId}, ${label}, ${intOrNull(area.radiusKm)})
    `;
  }
  const first = areas.map((area) => text(area.label, 80)).find(Boolean);
  if (first) {
    const place = findPlace(first);
    await sql`
      update businesses set
        city = case when city = '' then ${place?.name ?? first} else city end,
        latitude = coalesce(latitude, ${place?.lat ?? null}),
        longitude = coalesce(longitude, ${place?.lng ?? null}),
        travel_radius_km = coalesce(travel_radius_km, ${intOrNull(areas[0]?.radiusKm)})
      where id = ${businessId}
    `;
  }
}

export async function updateBusiness(userId: string, input: Onboarding) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const sql = await db();
  if (input.slug) {
    const next = slugify(input.slug);
    const current = await sql<{ slug: string }>`select slug from businesses where id = ${member.businessId}`;
    const previous = current[0]?.slug ?? "";
    if (next && next !== previous) {
      const taken = await sql<{ id: string }>`select id from businesses where slug = ${next} and id <> ${member.businessId}`;
      if (taken[0]) throw new Error("Ta adresa profila je zauzeta.");
      const { rememberSlug } = await import("./marketplace.server");
      await rememberSlug(member.businessId, previous, next);
      await sql`update businesses set slug = ${next}, updated_at = now() where id = ${member.businessId}`;
    }
  }
  await applyBusinessPatch(member.businessId, input);
  if (typeof input.publish === "boolean") {
    const sql = await db();
    await sql`update businesses set published = ${input.publish}, updated_at = now() where id = ${member.businessId}`;
  }
  if (input.hours) await writeHours(member.businessId, input.hours);
  if (input.areas) await writeAreas(member.businessId, input.areas);
  return getWorkspace(userId);
}

export async function saveService(
  userId: string,
  input: {
    id?: string;
    name: string;
    description?: string;
    priceCents?: number | null;
    durationMin?: number;
    imageData?: string | null;
    instant?: boolean;
    active?: boolean;
  },
) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const sql = await db();
  const name = text(input.name, 80);
  if (name.length < 2) throw new Error("Imenujte uslugu.");
  if (input.imageData) assertDataUrl(input.imageData, "image");
  if (input.id) {
    await sql`
      update business_services set
        name = ${name},
        description = ${text(input.description, 800)},
        price_cents = ${intOrNull(input.priceCents)},
        duration_min = ${intOrNull(input.durationMin) ?? 60},
        instant_booking = ${Boolean(input.instant)},
        active = ${input.active !== false},
        updated_at = now()
      where id = ${input.id} and business_id = ${member.businessId}
    `;
    if (input.imageData !== undefined) {
      await sql`
        update business_services set image_data = ${input.imageData}
        where id = ${input.id} and business_id = ${member.businessId}
      `;
    }
  } else {
    await sql`
      insert into business_services (
        id, business_id, name, description, price_cents, duration_min, image_data, instant_booking, active, sort_order
      ) values (
        ${id()}, ${member.businessId}, ${name}, ${text(input.description, 800)},
        ${intOrNull(input.priceCents)}, ${intOrNull(input.durationMin) ?? 60},
        ${input.imageData ?? null}, ${Boolean(input.instant)}, ${input.active !== false}, 0
      )
    `;
  }
  return listServices(member.businessId);
}

export async function deleteService(userId: string, serviceId: string) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const sql = await db();
  await sql`delete from business_services where id = ${serviceId} and business_id = ${member.businessId}`;
  return listServices(member.businessId);
}

async function listServices(businessId: string) {
  const sql = await db();
  const rows = await sql<Record<string, unknown>>`
    select id, name, description, price_cents, duration_min, image_data, instant_booking, active, sort_order
    from business_services where business_id = ${businessId} order by sort_order, name
  `;
  return rows.map(mapService);
}

export async function saveProject(
  userId: string,
  input: {
    id?: string;
    title: string;
    description?: string;
    category?: string;
    images?: { dataUrl: string; caption?: string; kind?: string }[];
  },
) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const entitlements = await loadEntitlements(member.businessId);
  if (!entitlements.portfolio) throw new Error("Radovi su uključeni u Professional plan.");
  const sql = await db();
  if (!input.id) {
    const count = await sql<{ n: number }>`select count(*)::int as n from portfolio_projects where business_id = ${member.businessId}`;
    if ((count[0]?.n ?? 0) >= entitlements.maxProjects) {
      throw new Error("Na ovom planu nema mjesta za još jedan projekt.");
    }
  }
  const title = text(input.title, 120);
  if (title.length < 2) throw new Error("Imenujte projekt.");
  const projectId = input.id || id();
  if (input.id) {
    await sql`
      update portfolio_projects set title = ${title}, description = ${text(input.description, 2000)},
        category = ${text(input.category, 60)}, updated_at = now()
      where id = ${projectId} and business_id = ${member.businessId}
    `;
  } else {
    await sql`
      insert into portfolio_projects (id, business_id, title, description, category)
      values (${projectId}, ${member.businessId}, ${title}, ${text(input.description, 2000)}, ${text(input.category, 60)})
    `;
  }
  if (input.images) {
    await sql`delete from portfolio_images where project_id = ${projectId} and business_id = ${member.businessId}`;
    let order = 0;
    for (const image of input.images.slice(0, 6)) {
      assertDataUrl(image.dataUrl, "image");
      const kind = image.kind === "before" || image.kind === "after" ? image.kind : "photo";
      await sql`
        insert into portfolio_images (id, project_id, business_id, data_url, caption, kind, sort_order)
        values (${id()}, ${projectId}, ${member.businessId}, ${image.dataUrl}, ${text(image.caption, 160)}, ${kind}, ${order})
      `;
      order += 1;
    }
  }
  return listProjects(member.businessId);
}

export async function deleteProject(userId: string, projectId: string) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const sql = await db();
  await sql`delete from portfolio_projects where id = ${projectId} and business_id = ${member.businessId}`;
  return listProjects(member.businessId);
}

export async function listProjects(businessId: string) {
  const sql = await db();
  const projects = await sql<{ id: string; title: string; description: string; category: string }>`
    select id, title, description, category from portfolio_projects
    where business_id = ${businessId} order by created_at desc
  `;
  const images = await sql<{ project_id: string; data_url: string; caption: string; kind: string }>`
    select project_id, data_url, caption, kind from portfolio_images
    where business_id = ${businessId} order by sort_order
  `;
  return projects.map((project) => ({
    id: project.id,
    title: project.title,
    description: project.description,
    category: project.category,
    images: images
      .filter((image) => image.project_id === project.id)
      .map((image) => ({ url: image.data_url, caption: image.caption, kind: image.kind })),
  }));
}

export async function projectsFor(userId: string) {
  const member = await requireMember(userId);
  const entitlements = await loadEntitlements(member.businessId);
  if (!entitlements.portfolio && member.role !== "owner") return [];
  return listProjects(member.businessId);
}

function bookingScope(role: Role, employeeId: string | null) {
  if (role === "employee") return employeeId;
  return null;
}

export async function listBookings(
  userId: string,
  filter: { status?: string; serviceId?: string; urgency?: string; q?: string },
) {
  const member = await requireMember(userId);
  const sql = await db();
  const clauses = ["b.business_id = $1"];
  const params: unknown[] = [member.businessId];
  const own = bookingScope(member.role, member.employeeId);
  if (member.role === "employee") {
    params.push(own);
    clauses.push(`b.assigned_employee_id = $${params.length}`);
  }
  if (filter.status) {
    params.push(filter.status);
    clauses.push(`b.status = $${params.length}`);
  }
  if (filter.serviceId) {
    params.push(filter.serviceId);
    clauses.push(`b.service_id = $${params.length}`);
  }
  if (filter.urgency) {
    params.push(filter.urgency);
    clauses.push(`b.urgency = $${params.length}`);
  }
  if (filter.q) {
    params.push(`%${filter.q.slice(0, 80).toLowerCase()}%`);
    clauses.push(
      `(lower(b.title) like $${params.length} or lower(b.reference) like $${params.length} or lower(b.contact_name) like $${params.length} or lower(b.city) like $${params.length} or lower(b.contact_email) like $${params.length})`,
    );
  }
  const rows = await sql.query<Record<string, unknown>>(
    `select b.id, b.reference, b.title, b.service_name, b.status, b.urgency, b.city, b.preferred_date,
            b.contact_name, b.created_at, b.assigned_employee_id,
            (select count(*)::int from booking_attachments a where a.booking_id = b.id) as files
     from bookings b
     where ${clauses.join(" and ")}
     order by b.created_at desc
     limit 100`,
    params,
  );
  return rows.map((row) => ({
    id: String(row.id),
    reference: String(row.reference),
    title: String(row.title),
    serviceName: String(row.service_name),
    status: String(row.status),
    urgency: String(row.urgency),
    city: String(row.city ?? ""),
    preferredDate: (row.preferred_date as string | null) ?? null,
    contactName: String(row.contact_name),
    createdAt: asIso(row.created_at),
    files: Number(row.files ?? 0),
    assignedEmployeeId: (row.assigned_employee_id as string | null) ?? null,
  }));
}

export async function getBooking(userId: string, bookingId: string) {
  const member = await requireMember(userId);
  const sql = await db();
  const rows = await sql<Record<string, unknown>>`
    select * from bookings where id = ${bookingId} and business_id = ${member.businessId}
  `;
  const booking = rows[0];
  if (!booking) throw new Error("Zahtjev nije pronađen.");
  if (member.role === "employee" && booking.assigned_employee_id !== member.employeeId) {
    throw new Error("Zahtjev nije pronađen.");
  }
  const [files, messages, slots, appts] = await Promise.all([
    sql<{ id: string; kind: string; caption: string; data_url: string; created_at: unknown }>`
      select id, kind, caption, data_url, created_at from booking_attachments where booking_id = ${bookingId} order by created_at
    `,
    sql<{ id: string; author: string; body: string; created_at: unknown }>`
      select id, author, body, created_at from booking_messages where booking_id = ${bookingId} order by created_at
    `,
    sql<{ id: string; starts_at: unknown; ends_at: unknown; status: string }>`
      select id, starts_at, ends_at, status from proposed_slots where booking_id = ${bookingId} order by starts_at
    `,
    sql<{ id: string; type: string; starts_at: unknown; ends_at: unknown; status: string; title: string }>`
      select id, type, starts_at, ends_at, status, title from appointments
      where booking_id = ${bookingId} order by starts_at
    `,
  ]);
  return {
    id: String(booking.id),
    reference: String(booking.reference),
    token: member.role === "employee" ? null : String(booking.public_token),
    serviceName: String(booking.service_name),
    serviceId: (booking.service_id as string | null) ?? null,
    custom: Boolean(booking.custom_job),
    title: String(booking.title),
    description: String(booking.description ?? ""),
    problemType: String(booking.problem_type),
    urgency: String(booking.urgency),
    preferredDate: (booking.preferred_date as string | null) ?? null,
    preferredTime: (booking.preferred_time as string | null) ?? null,
    budgetMin: booking.budget_min_cents == null ? null : Number(booking.budget_min_cents),
    budgetMax: booking.budget_max_cents == null ? null : Number(booking.budget_max_cents),
    street: String(booking.street ?? ""),
    city: String(booking.city ?? ""),
    postalCode: String(booking.postal_code ?? ""),
    directions: String(booking.directions ?? ""),
    contactName: String(booking.contact_name),
    contactEmail: String(booking.contact_email),
    contactPhone: String(booking.contact_phone),
    contactMethod: String(booking.contact_method),
    status: String(booking.status),
    internalNotes: String(booking.internal_notes ?? ""),
    declineReason: (booking.decline_reason as string | null) ?? null,
    assignedEmployeeId: (booking.assigned_employee_id as string | null) ?? null,
    createdAt: asIso(booking.created_at),
    files: files.map((file) => ({
      id: file.id,
      kind: file.kind,
      caption: file.caption,
      dataUrl: file.data_url,
      createdAt: asIso(file.created_at),
    })),
    messages: messages.map((message) => ({
      id: message.id,
      author: message.author,
      body: message.body,
      createdAt: asIso(message.created_at),
    })),
    slots: slots.map((slot) => ({
      id: slot.id,
      startsAt: asIso(slot.starts_at),
      endsAt: asIso(slot.ends_at),
      status: slot.status,
    })),
    appointments: appts.map((appt) => ({
      id: appt.id,
      type: appt.type,
      title: appt.title,
      startsAt: asIso(appt.starts_at),
      endsAt: asIso(appt.ends_at),
      status: appt.status,
    })),
  };
}

export async function markReviewing(userId: string, bookingId: string) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const sql = await db();
  await sql`
    update bookings set status = 'under_review', updated_at = now()
    where id = ${bookingId} and business_id = ${member.businessId} and status = 'new'
  `;
  return { ok: true };
}

export async function saveNote(userId: string, bookingId: string, note: string) {
  const member = await requireMember(userId);
  const sql = await db();
  await sql`
    update bookings set internal_notes = ${text(note, 4000)}, updated_at = now()
    where id = ${bookingId} and business_id = ${member.businessId}
  `;
  return { ok: true };
}

type Decision =
  | { action: "confirm"; date: string; time: string; employeeId?: string | null; note?: string }
  | { action: "info"; message: string }
  | { action: "inspection"; slots: { date: string; time: string }[]; message?: string }
  | { action: "decline"; reason?: string }
  | { action: "cancel" }
  | { action: "progress" }
  | { action: "complete" }
  | { action: "reschedule"; appointmentId: string; date: string; time: string };

export async function decide(userId: string, bookingId: string, decision: Decision) {
  const member = await requireMember(userId);
  const managers: Role[] = ["owner", "admin"];
  if (!managers.includes(member.role) && !["progress", "complete"].includes(decision.action)) {
    throw new Error("Nemate dopuštenje za to.");
  }
  const sql = await db();
  const rows = await sql<Record<string, unknown>>`
    select * from bookings where id = ${bookingId} and business_id = ${member.businessId}
  `;
  const booking = rows[0];
  if (!booking) throw new Error("Zahtjev nije pronađen.");
  if (member.role === "employee" && booking.assigned_employee_id !== member.employeeId) {
    throw new Error("Zahtjev nije pronađen.");
  }
  const biz = await businessEmail(sql, member.businessId);
  const settings = await settingsOf(sql, member.businessId);
  const tz = biz?.timezone || "Europe/Berlin";
  const reference = String(booking.reference);
  const email = String(booking.contact_email);
  const portal = link(`/c/${booking.public_token}`);
  const closed = ["declined", "cancelled", "completed"].includes(String(booking.status));

  if (decision.action === "confirm") {
    if (closed) throw new Error("Ovaj zahtjev je zatvoren.");
    const duration = await durationFor(member.businessId, booking.service_id as string | null);
    const start = zonedTimeToUtc(decision.date, decision.time, tz);
    const end = addMinutes(start, duration);
    await assertWithinHours(member.businessId, start, end);
    const employeeId = await employeeOrNull(member.businessId, decision.employeeId);
    const address = `${booking.street}, ${booking.postal_code} ${booking.city}`;
    const created = await insertAppointment({
      businessId: member.businessId,
      bookingId,
      employeeId,
      type: "job",
      title: `${booking.service_name} · ${booking.contact_name}`,
      startsAt: start,
      endsAt: end,
      customerName: String(booking.contact_name),
      customerPhone: String(booking.contact_phone),
      address,
      description: String(booking.description ?? ""),
      serviceType: String(booking.service_name),
      reference,
    });
    if (created.conflict) throw new Error("Taj termin se preklapa s drugim terminom ili blokiranim danom.");
    await sql`
      update bookings set status = 'confirmed', assigned_employee_id = coalesce(${employeeId}, assigned_employee_id),
        internal_notes = case when ${text(decision.note, 2000)} = '' then internal_notes else ${text(decision.note, 2000)} end,
        updated_at = now()
      where id = ${bookingId}
    `;
    await sql`
      insert into booking_messages (id, booking_id, business_id, author, body)
      values (${id()}, ${bookingId}, ${member.businessId}, 'system', ${"Job confirmed."})
    `;
    await sql`
      insert into analytics_events (id, business_id, kind, service_id)
      values (${id()}, ${member.businessId}, 'confirmed', ${booking.service_id as string | null})
    `;
    await notify({
      businessId: member.businessId,
      bookingId,
      audience: "customer",
      kind: "job_confirmed",
      toEmail: email,
      subject: `Job confirmed · ${reference}`,
      body: `${biz?.name ?? "Your tradesperson"} confirmed ${booking.service_name}.\nReference ${reference}.\n${portal}`,
      allow: settings.customer_emails,
    });
    return { ok: true, startsAt: start, endsAt: end };
  }

  if (decision.action === "info") {
    const message = text(decision.message, 2000);
    if (message.length < 2) throw new Error("Napišite što još trebate.");
    await sql`
      insert into booking_messages (id, booking_id, business_id, author, body)
      values (${id()}, ${bookingId}, ${member.businessId}, 'business', ${message})
    `;
    await sql`update bookings set status = 'awaiting_info', updated_at = now() where id = ${bookingId}`;
    await notify({
      businessId: member.businessId,
      bookingId,
      audience: "customer",
      kind: "more_info",
      toEmail: email,
      subject: `More information needed · ${reference}`,
      body: `${message}\n\nReply with photos or details here:\n${portal}`,
      allow: settings.customer_emails,
    });
    return { ok: true };
  }

  if (decision.action === "inspection") {
    const slots = (decision.slots ?? []).slice(0, 4);
    if (!slots.length) throw new Error("Ponudite barem jedan termin.");
    await sql`update proposed_slots set status = 'expired' where booking_id = ${bookingId} and status = 'offered'`;
    for (const slot of slots) {
      const start = zonedTimeToUtc(slot.date, slot.time, tz);
      const end = addMinutes(start, 45);
      await assertWithinHours(member.businessId, start, end);
      await sql`
        insert into proposed_slots (id, business_id, booking_id, starts_at, ends_at, status)
        values (${id()}, ${member.businessId}, ${bookingId}, ${start}, ${end}, 'offered')
      `;
    }
    const message = text(decision.message, 1000);
    if (message) {
      await sql`
        insert into booking_messages (id, booking_id, business_id, author, body)
        values (${id()}, ${bookingId}, ${member.businessId}, 'business', ${message})
      `;
    }
    await sql`update bookings set status = 'inspection_required', updated_at = now() where id = ${bookingId}`;
    await notify({
      businessId: member.businessId,
      bookingId,
      audience: "customer",
      kind: "inspection_offered",
      toEmail: email,
      subject: `Inspection times · ${reference}`,
      body: `${biz?.name ?? "The business"} needs a short visit before quoting.\nPick a time:\n${portal}`,
      allow: settings.customer_emails,
    });
    return { ok: true };
  }

  if (decision.action === "decline") {
    const reason = text(decision.reason, 1000);
    await cancelBookingAppointments(member.businessId, bookingId);
    await sql`
      update bookings set status = 'declined', decline_reason = ${reason || null}, updated_at = now()
      where id = ${bookingId}
    `;
    await notify({
      businessId: member.businessId,
      bookingId,
      audience: "customer",
      kind: "declined",
      toEmail: email,
      subject: `Request update · ${reference}`,
      body: reason
        ? `${biz?.name ?? "The business"} can't take this job.\n${reason}`
        : `${biz?.name ?? "The business"} can't take this job right now.`,
      allow: settings.customer_emails,
    });
    return { ok: true };
  }

  if (decision.action === "cancel") {
    await cancelBookingAppointments(member.businessId, bookingId);
    await sql`update bookings set status = 'cancelled', updated_at = now() where id = ${bookingId}`;
    await notify({
      businessId: member.businessId,
      bookingId,
      audience: "customer",
      kind: "cancelled",
      toEmail: email,
      subject: `Booking cancelled · ${reference}`,
      body: `${biz?.name ?? "The business"} cancelled this booking. Reference ${reference}.`,
      allow: settings.customer_emails,
    });
    return { ok: true };
  }

  if (decision.action === "progress") {
    await sql`update bookings set status = 'in_progress', updated_at = now() where id = ${bookingId}`;
    return { ok: true };
  }

  if (decision.action === "complete") {
    await sql`update bookings set status = 'completed', updated_at = now() where id = ${bookingId}`;
    await notify({
      businessId: member.businessId,
      bookingId,
      audience: "customer",
      kind: "completed",
      toEmail: email,
      subject: `Job completed · ${reference}`,
      body: `Thanks for choosing ${biz?.name ?? "us"}. If the work is finished, a short review helps:\n${portal}`,
      allow: settings.customer_emails,
    });
    return { ok: true };
  }

  if (decision.action === "reschedule") {
    const appts = await sql<{ id: string; employee_id: string | null; type: string }>`
      select id, employee_id, type from appointments
      where id = ${decision.appointmentId} and booking_id = ${bookingId} and business_id = ${member.businessId}
        and status = 'scheduled'
    `;
    const appt = appts[0];
    if (!appt) throw new Error("Termin nije pronađen.");
    const minutes = appt.type === "inspection" ? 45 : await durationFor(member.businessId, booking.service_id as string | null);
    const start = zonedTimeToUtc(decision.date, decision.time, tz);
    const end = addMinutes(start, minutes);
    await assertWithinHours(member.businessId, start, end);
    const ok = await rescheduleAppointment({
      businessId: member.businessId,
      appointmentId: appt.id,
      employeeId: appt.employee_id,
      startsAt: start,
      endsAt: end,
    });
    if (!ok) throw new Error("Taj termin se preklapa s drugim terminom ili blokiranim danom.");
    await notify({
      businessId: member.businessId,
      bookingId,
      audience: "customer",
      kind: "rescheduled",
      toEmail: email,
      subject: `Booking moved · ${reference}`,
      body: `${biz?.name ?? "The business"} moved this appointment.\n${portal}`,
      allow: settings.customer_emails,
    });
    return { ok: true, startsAt: start, endsAt: end };
  }

  throw new Error("Nepoznata radnja.");
}

async function durationFor(businessId: string, serviceId: string | null) {
  if (!serviceId) return 60;
  const sql = await db();
  const rows = await sql<{ duration_min: number }>`
    select duration_min from business_services where id = ${serviceId} and business_id = ${businessId}
  `;
  return rows[0]?.duration_min || 60;
}

async function employeeOrNull(businessId: string, employeeId?: string | null) {
  if (!employeeId) return null;
  const sql = await db();
  const rows = await sql<{ id: string }>`
    select id from employees where id = ${employeeId} and business_id = ${businessId} and active = true
  `;
  if (!rows[0]) throw new Error("Ta osoba nije u ovom obrtu.");
  return rows[0].id;
}

async function cancelBookingAppointments(businessId: string, bookingId: string) {
  const sql = await db();
  const rows = await sql<{ id: string }>`
    select id from appointments where booking_id = ${bookingId} and business_id = ${businessId} and status = 'scheduled'
  `;
  for (const row of rows) await cancelAppointmentRow(businessId, row.id);
}

export async function listCalendar(userId: string, from: string, to: string) {
  const member = await requireMember(userId);
  const sql = await db();
  const rows = await sql<Record<string, unknown>>`
    select id, booking_id, employee_id, type, title, starts_at, ends_at, customer_name, customer_phone,
           address, description, service_type, reference, status
    from appointments
    where business_id = ${member.businessId}
      and status = 'scheduled'
      and starts_at < ${to}
      and ends_at > ${from}
    order by starts_at
  `;
  return rows
    .filter((row) => member.role !== "employee" || row.employee_id === member.employeeId || row.type === "block")
    .map((row) => ({
      id: String(row.id),
      bookingId: (row.booking_id as string | null) ?? null,
      employeeId: (row.employee_id as string | null) ?? null,
      type: String(row.type),
      title: String(row.title),
      startsAt: asIso(row.starts_at),
      endsAt: asIso(row.ends_at),
      customerName: (row.customer_name as string | null) ?? null,
      customerPhone: (row.customer_phone as string | null) ?? null,
      address: (row.address as string | null) ?? null,
      description: (row.description as string | null) ?? null,
      serviceType: (row.service_type as string | null) ?? null,
      reference: (row.reference as string | null) ?? null,
    }));
}

export async function createManual(
  userId: string,
  input: {
    date: string;
    time: string;
    durationMin?: number;
    title: string;
    customerName?: string;
    phone?: string;
    address?: string;
    notes?: string;
    employeeId?: string | null;
  },
) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const biz = await businessEmail(await db(), member.businessId);
  const tz = biz?.timezone || "Europe/Berlin";
  const start = zonedTimeToUtc(input.date, input.time, tz);
  const end = addMinutes(start, intOrNull(input.durationMin) ?? 60);
  await assertWithinHours(member.businessId, start, end);
  const employeeId = await employeeOrNull(member.businessId, input.employeeId);
  const created = await insertAppointment({
    businessId: member.businessId,
    employeeId,
    type: "manual",
    title: text(input.title, 140) || "Appointment",
    startsAt: start,
    endsAt: end,
    customerName: text(input.customerName, 120) || null,
    customerPhone: text(input.phone, 40) || null,
    address: text(input.address, 200) || null,
    description: text(input.notes, 1000) || null,
  });
  if (created.conflict) throw new Error("Taj termin se preklapa s drugim terminom ili blokiranim danom.");
  return { id: created.id };
}

export async function createBlock(userId: string, input: { startDate: string; endDate: string; title?: string }) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const biz = await businessEmail(await db(), member.businessId);
  const tz = biz?.timezone || "Europe/Berlin";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)) {
    throw new Error("Odaberite dane za blokiranje.");
  }
  const start = zonedTimeToUtc(input.startDate, "00:00", tz);
  const end = zonedTimeToUtc(input.endDate, "23:59", tz);
  if (Date.parse(end) <= Date.parse(start)) throw new Error("Datum završetka mora biti nakon početka.");
  const sql = await db();
  const blockId = id();
  await sql`
    insert into appointments (
      id, business_id, type, title, starts_at, ends_at, status, description
    ) values (
      ${blockId}, ${member.businessId}, 'block', ${text(input.title, 80) || "Unavailable"},
      ${start}, ${end}, 'scheduled', 'Blocked'
    )
  `;
  return { id: blockId };
}

export async function removeAppointment(userId: string, appointmentId: string) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const ok = await cancelAppointmentRow(member.businessId, appointmentId);
  if (!ok) throw new Error("Termin nije pronađen.");
  return { ok: true };
}

export async function listCustomers(userId: string, q?: string) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const sql = await db();
  const query = text(q, 80).toLowerCase();
  const rows = await sql<Record<string, unknown>>`
    select c.id, c.name, c.email, c.phone, c.city, c.created_at,
           (select count(*)::int from bookings b where b.customer_id = c.id) as jobs
    from customers c
    where c.business_id = ${member.businessId}
      and (${query} = '' or lower(c.name) like ${"%" + query + "%"} or lower(coalesce(c.email, '')) like ${"%" + query + "%"}
           or lower(coalesce(c.phone, '')) like ${"%" + query + "%"})
    order by c.created_at desc
    limit 200
  `;
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    email: (row.email as string | null) ?? null,
    phone: (row.phone as string | null) ?? null,
    city: (row.city as string | null) ?? null,
    jobs: Number(row.jobs ?? 0),
    createdAt: asIso(row.created_at),
  }));
}

export async function getCustomer(userId: string, customerId: string) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const sql = await db();
  const rows = await sql<Record<string, unknown>>`
    select * from customers where id = ${customerId} and business_id = ${member.businessId}
  `;
  const customer = rows[0];
  if (!customer) throw new Error("Kupac nije pronađen.");
  const jobs = await sql<{ id: string; reference: string; title: string; status: string; created_at: unknown }>`
    select id, reference, title, status, created_at from bookings
    where customer_id = ${customerId} and business_id = ${member.businessId}
    order by created_at desc
  `;
  return {
    id: String(customer.id),
    name: String(customer.name),
    email: (customer.email as string | null) ?? null,
    phone: (customer.phone as string | null) ?? null,
    street: (customer.street as string | null) ?? null,
    city: (customer.city as string | null) ?? null,
    postalCode: (customer.postal_code as string | null) ?? null,
    notes: String(customer.notes ?? ""),
    jobs: jobs.map((job) => ({
      id: job.id,
      reference: job.reference,
      title: job.title,
      status: job.status,
      createdAt: asIso(job.created_at),
    })),
  };
}

export async function saveCustomer(
  userId: string,
  input: {
    id?: string;
    name: string;
    email?: string;
    phone?: string;
    street?: string;
    city?: string;
    postalCode?: string;
    notes?: string;
  },
) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const sql = await db();
  const name = text(input.name, 120);
  if (name.length < 2) throw new Error("Unesite ime kupca.");
  const email = text(input.email, 160);
  const phone = text(input.phone, 40);
  if (input.id) {
    await sql`
      update customers set
        name = ${name}, email = ${email || null}, phone = ${phone || null},
        email_norm = ${email ? normalizeEmail(email) : null}, phone_norm = ${phone || null},
        street = ${text(input.street, 160) || null}, city = ${text(input.city, 80) || null},
        postal_code = ${text(input.postalCode, 16) || null}, notes = ${text(input.notes, 4000)},
        updated_at = now()
      where id = ${input.id} and business_id = ${member.businessId}
    `;
    return { id: input.id };
  }
  const customerId = id();
  await sql`
    insert into customers (
      id, business_id, name, email, phone, email_norm, phone_norm, street, city, postal_code, notes
    ) values (
      ${customerId}, ${member.businessId}, ${name}, ${email || null}, ${phone || null},
      ${email ? normalizeEmail(email) : null}, ${phone || null},
      ${text(input.street, 160) || null}, ${text(input.city, 80) || null}, ${text(input.postalCode, 16) || null},
      ${text(input.notes, 4000)}
    )
  `;
  return { id: customerId };
}

export async function listReviews(userId: string) {
  const member = await requireMember(userId);
  const sql = await db();
  const rows = await sql<Record<string, unknown>>`
    select r.id, r.customer_name, r.rating, r.body, r.owner_response, r.published, r.created_at, b.reference
    from reviews r join bookings b on b.id = r.booking_id
    where r.business_id = ${member.businessId}
    order by r.created_at desc
  `;
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.customer_name),
    rating: Number(row.rating),
    body: String(row.body ?? ""),
    response: (row.owner_response as string | null) ?? null,
    published: Boolean(row.published),
    reference: String(row.reference),
    createdAt: asIso(row.created_at),
  }));
}

export async function respondReview(userId: string, reviewId: string, response: string, published: boolean) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const sql = await db();
  await sql`
    update reviews set owner_response = ${text(response, 2000) || null}, published = ${published}
    where id = ${reviewId} and business_id = ${member.businessId}
  `;
  return listReviews(userId);
}

export async function analytics(userId: string, days: number) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const entitlements = await loadEntitlements(member.businessId);
  const sql = await db();
  const span = Math.min(Math.max(days || 30, 7), 180);
  const since = new Date(Date.now() - span * 86400_000).toISOString();
  const totals = await sql<{ kind: string; n: number }>`
    select kind, count(*)::int as n from analytics_events
    where business_id = ${member.businessId} and created_at >= ${since}
    group by kind
  `;
  const map = Object.fromEntries(totals.map((row) => [row.kind, row.n]));
  const submitted = map.request ?? 0;
  const confirmed = map.confirmed ?? 0;
  const base = {
    level: entitlements.analytics,
    days: span,
    profile: map.profile ?? 0,
    service: map.service ?? 0,
    formStarts: map.form_start ?? 0,
    requests: submitted,
    confirmed,
    conversion: submitted === 0 ? 0 : Math.round((confirmed / submitted) * 1000) / 10,
  };
  if (entitlements.analytics === "basic") {
    return { ...base, series: [], services: [], sources: [] };
  }
  const series = await sql<{ day: string; kind: string; n: number }>`
    select to_char(created_at at time zone 'UTC', 'YYYY-MM-DD') as day, kind, count(*)::int as n
    from analytics_events
    where business_id = ${member.businessId} and created_at >= ${since}
    group by 1, 2
    order by 1
  `;
  const byDay = new Map<string, { day: string; visits: number; requests: number; confirmed: number }>();
  for (const row of series) {
    const current = byDay.get(row.day) ?? { day: row.day, visits: 0, requests: 0, confirmed: 0 };
    if (row.kind === "profile") current.visits += row.n;
    if (row.kind === "request") current.requests += row.n;
    if (row.kind === "confirmed") current.confirmed += row.n;
    byDay.set(row.day, current);
  }
  const services = await sql<{ name: string; n: number }>`
    select coalesce(s.name, 'Custom') as name, count(*)::int as n
    from bookings b
    left join business_services s on s.id = b.service_id
    where b.business_id = ${member.businessId} and b.created_at >= ${since}
    group by 1
    order by n desc
    limit 6
  `;
  const sources =
    entitlements.analytics === "advanced"
      ? await sql<{ source: string; n: number }>`
          select coalesce(nullif(source, ''), 'direct') as source, count(*)::int as n
          from analytics_events
          where business_id = ${member.businessId} and kind = 'request' and created_at >= ${since}
          group by 1
          order by n desc
          limit 8
        `
      : [];
  return {
    ...base,
    series: [...byDay.values()],
    services: services.map((service) => ({ name: service.name, count: service.n })),
    sources: sources.map((source) => ({ source: source.source, count: source.n })),
  };
}

export async function listTeam(userId: string) {
  const member = await requireMember(userId);
  const sql = await db();
  const rows = await sql<Record<string, unknown>>`
    select id, name, email, role, color, active, invite_status, user_id
    from employees where business_id = ${member.businessId} order by created_at
  `;
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role: String(row.role) as Role,
    color: String(row.color),
    active: Boolean(row.active),
    status: String(row.invite_status),
    linked: Boolean(row.user_id),
  }));
}

const COLORS = ["#0e5bd7", "#0d7a4f", "#8a5a00", "#a3262c", "#3d4f8f"];

export async function inviteEmployee(userId: string, input: { name: string; email: string; role: string }) {
  const member = await requireMember(userId, ["owner"]);
  const entitlements = await loadEntitlements(member.businessId);
  if (!entitlements.team) throw new Error("Mjesta u timu su u Business planu.");
  const role: Role = input.role === "admin" ? "admin" : "employee";
  const email = normalizeEmail(text(input.email, 160));
  const name = text(input.name, 120);
  if (!email.includes("@") || name.length < 2) throw new Error("Unesite ime i e-poštu.");
  const sql = await db();
  const token = publicToken();
  const employeeId = id();
  const count = await sql<{ n: number }>`select count(*)::int as n from employees where business_id = ${member.businessId}`;
  await sql`
    insert into employees (id, business_id, name, email, role, color, active, invite_token, invite_status, user_id)
    values (
      ${employeeId}, ${member.businessId}, ${name}, ${email}, ${role},
      ${COLORS[(count[0]?.n ?? 0) % COLORS.length]}, true, ${token}, 'pending', null
    )
  `;
  const biz = await businessEmail(sql, member.businessId);
  const inviteLink = link(`/join/${token}`);
  await notify({
    businessId: member.businessId,
    audience: "business",
    kind: "invite",
    toEmail: email,
    subject: `Join ${biz?.name ?? "a CraftFlow business"}`,
    body: `${name}, you've been invited as ${role}.\nOpen this link after you sign in:\n${inviteLink}`,
    allow: true,
  });
  return { inviteLink, id: employeeId };
}

export async function revokeEmployee(userId: string, employeeId: string) {
  const member = await requireMember(userId, ["owner"]);
  const sql = await db();
  await sql`
    update employees set active = false, invite_status = 'revoked', invite_token = null
    where id = ${employeeId} and business_id = ${member.businessId} and role <> 'owner'
  `;
  const linked = await sql<{ user_id: string | null }>`
    select user_id from employees where id = ${employeeId} and business_id = ${member.businessId}
  `;
  if (linked[0]?.user_id) {
    await sql`
      delete from business_members
      where business_id = ${member.businessId} and user_id = ${linked[0].user_id} and role <> 'owner'
    `;
  }
  return listTeam(userId);
}

export async function acceptInvite(userId: string, token: string) {
  const sql = await db();
  const rows = await sql<{ id: string; business_id: string; role: Role; email: string; name: string; invite_status: string }>`
    select id, business_id, role, email, name, invite_status from employees where invite_token = ${token}
  `;
  const employee = rows[0];
  if (!employee || employee.invite_status !== "pending") throw new Error("Ova pozivnica više ne vrijedi.");
  const already = await sql<{ business_id: string }>`
    select business_id from business_members where user_id = ${userId}
  `;
  if (already[0] && already[0].business_id !== employee.business_id) {
    throw new Error("Ovaj račun već pripada drugom obrtu.");
  }
  await sql`
    update employees set user_id = ${userId}, invite_status = 'active', invite_token = null
    where id = ${employee.id}
  `;
  await sql`
    insert into business_members (id, business_id, user_id, role)
    values (${id()}, ${employee.business_id}, ${userId}, ${employee.role})
    on conflict (business_id, user_id) do update set role = ${employee.role}
  `;
  return { businessId: employee.business_id, name: employee.name };
}

export async function assignBooking(userId: string, bookingId: string, employeeId: string | null) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const employee = employeeId ? await employeeOrNull(member.businessId, employeeId) : null;
  const sql = await db();
  await sql`
    update bookings set assigned_employee_id = ${employee}, updated_at = now()
    where id = ${bookingId} and business_id = ${member.businessId}
  `;
  if (employee) {
    await sql`
      update appointments set employee_id = ${employee}, updated_at = now()
      where booking_id = ${bookingId} and business_id = ${member.businessId} and status = 'scheduled'
    `;
  }
  return { ok: true };
}

export async function updateSettings(
  userId: string,
  input: {
    notifyNewRequest?: boolean;
    notifyMedia?: boolean;
    notifyCustomerUpdate?: boolean;
    notifyInspection?: boolean;
    notifyCancellation?: boolean;
    customerEmails?: boolean;
  },
) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const sql = await db();
  await sql`
    update business_settings set
      notify_new_request = coalesce(${input.notifyNewRequest ?? null}, notify_new_request),
      notify_media = coalesce(${input.notifyMedia ?? null}, notify_media),
      notify_customer_update = coalesce(${input.notifyCustomerUpdate ?? null}, notify_customer_update),
      notify_inspection = coalesce(${input.notifyInspection ?? null}, notify_inspection),
      notify_cancellation = coalesce(${input.notifyCancellation ?? null}, notify_cancellation),
      customer_emails = coalesce(${input.customerEmails ?? null}, customer_emails),
      updated_at = now()
    where business_id = ${member.businessId}
  `;
  return { ok: true };
}

export async function listNotifications(userId: string) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const sql = await db();
  const rows = await sql<Record<string, unknown>>`
    select id, audience, kind, to_email, subject, body, status, created_at, booking_id
    from notification_logs where business_id = ${member.businessId}
    order by created_at desc limit 40
  `;
  return rows.map((row) => ({
    id: String(row.id),
    audience: String(row.audience),
    kind: String(row.kind),
    toEmail: (row.to_email as string | null) ?? null,
    subject: String(row.subject),
    body: String(row.body),
    status: String(row.status),
    bookingId: (row.booking_id as string | null) ?? null,
    createdAt: asIso(row.created_at),
  }));
}

export async function shareKit(userId: string) {
  const member = await requireMember(userId);
  const sql = await db();
  const rows = await sql<{ slug: string; name: string }>`
    select slug, name from businesses where id = ${member.businessId}
  `;
  const business = rows[0];
  if (!business) throw new Error("Obrt nije pronađen.");
  const url = link(`/majstor/${business.slug}`);
  const entitlements = await loadEntitlements(member.businessId);
  const ics = await sql<{ ics_token: string | null }>`
    select ics_token from calendar_integrations
    where business_id = ${member.businessId} and provider = 'craftflow'
  `;
  const qr = await qrSvg(url || `/majstor/${business.slug}`);
  return {
    url,
    name: business.name,
    qr,
    icsUrl: entitlements.externalCalendar && ics[0]?.ics_token ? link(`/api/ics/${ics[0].ics_token}`) : null,
  };
}

export async function rotateIcs(userId: string) {
  const member = await requireMember(userId, ["owner"]);
  const entitlements = await loadEntitlements(member.businessId);
  if (!entitlements.externalCalendar) throw new Error("Izvoz kalendara je u Professional planu.");
  const sql = await db();
  const token = publicToken();
  await sql`
    update calendar_integrations set ics_token = ${token}, updated_at = now()
    where business_id = ${member.businessId} and provider = 'craftflow'
  `;
  return { icsUrl: link(`/api/ics/${token}`) };
}

export async function billing(userId: string) {
  const member = await requireMember(userId, ["owner"]);
  const workspace = await getWorkspace(userId);
  const sql = await db();
  const events = await sql<{ kind: string; detail: string | null; created_at: unknown }>`
    select kind, detail, created_at from billing_events
    where business_id = ${member.businessId} order by created_at desc limit 20
  `;
  return {
    subscription: workspace.subscription,
    entitlements: workspace.entitlements,
    requestsThisMonth: workspace.requestsThisMonth,
    stripe: Boolean(process.env.STRIPE_SECRET_KEY),
    events: events.map((event) => ({
      kind: event.kind,
      detail: event.detail,
      createdAt: asIso(event.created_at),
    })),
  };
}

export async function startCheckout(userId: string, plan: string) {
  const member = await requireMember(userId, ["owner"]);
  if (!isPlanId(plan) || plan === "starter") throw new Error("Nepoznat plan.");
  const sql = await db();
  if (plan === "free") {
    await sql`
      update subscriptions set plan = 'free', status = 'active', trial_ends_at = null, intended_plan = 'free', updated_at = now()
      where business_id = ${member.businessId}
    `;
    await sql`
      insert into billing_events (id, business_id, kind, detail)
      values (${id()}, ${member.businessId}, 'plan_free', 'free')
    `;
    return { url: null as string | null, configured: true, activated: true };
  }
  await sql`update subscriptions set intended_plan = ${plan}, updated_at = now() where business_id = ${member.businessId}`;
  await sql`
    insert into billing_events (id, business_id, kind, detail)
    values (${id()}, ${member.businessId}, 'checkout_started', ${plan})
  `;
  const key = process.env.STRIPE_SECRET_KEY;
  const price = process.env[`STRIPE_PRICE_${plan.toUpperCase()}`];
  if (!key || !price) return { url: null as string | null, configured: false, activated: false };
  const appOrigin = link("").replace(/\/$/, "") || "";
  const body = new URLSearchParams({
    mode: "subscription",
    success_url: `${appOrigin}/app/subscription?checkout=success`,
    cancel_url: `${appOrigin}/app/subscription?checkout=cancel`,
    client_reference_id: member.businessId,
    "line_items[0][price]": price,
    "line_items[0][quantity]": "1",
    "metadata[business_id]": member.businessId,
    "metadata[plan]": plan,
  });
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) throw new Error("Stripe nije mogao pokrenuti naplatu.");
  const payload = (await res.json()) as { url?: string };
  return { url: payload.url ?? null, configured: true, activated: false };
}

export async function cancelSubscription(userId: string) {
  const member = await requireMember(userId, ["owner"]);
  const sql = await db();
  const rows = await sql<{ stripe_subscription_id: string | null; status: string }>`
    select stripe_subscription_id, status from subscriptions where business_id = ${member.businessId}
  `;
  const key = process.env.STRIPE_SECRET_KEY;
  const stripeId = rows[0]?.stripe_subscription_id;
  if (key && stripeId) {
    await fetch(`https://api.stripe.com/v1/subscriptions/${stripeId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${key}` },
    });
  }
  await sql`
    update subscriptions set status = 'canceled', trial_ends_at = now(), updated_at = now()
    where business_id = ${member.businessId}
  `;
  await sql`
    insert into billing_events (id, business_id, kind, detail)
    values (${id()}, ${member.businessId}, 'canceled', ${stripeId ?? "trial"})
  `;
  return billing(userId);
}

export async function handleStripeEvent(raw: string, signature: string | null) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !signature || !verifyStripe(raw, signature, secret)) {
    throw new Error("Nevažeći Stripe potpis.");
  }
  const event = JSON.parse(raw) as {
    type?: string;
    data?: { object?: Record<string, unknown> };
  };
  const object = event.data?.object ?? {};
  const sql = await db();
  if (event.type === "checkout.session.completed") {
    const businessId = String((object.metadata as { business_id?: string } | undefined)?.business_id ?? object.client_reference_id ?? "");
    const plan = String((object.metadata as { plan?: string } | undefined)?.plan ?? "");
    if (!businessId || !isPlan(plan)) return;
    const stripeSub = String(object.subscription ?? "");
    const stripeCustomer = String(object.customer ?? "");
    let periodEnd: string | null = null;
    const key = process.env.STRIPE_SECRET_KEY;
    if (key && stripeSub) {
      const res = await fetch(`https://api.stripe.com/v1/subscriptions/${stripeSub}`, {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (res.ok) {
        const body = (await res.json()) as { current_period_end?: number };
        if (body.current_period_end) periodEnd = new Date(body.current_period_end * 1000).toISOString();
      }
    }
    await sql`
      update subscriptions set
        plan = ${plan}, status = 'active', stripe_customer_id = ${stripeCustomer || null},
        stripe_subscription_id = ${stripeSub || null}, current_period_end = ${periodEnd}, updated_at = now()
      where business_id = ${businessId}
    `;
    await sql`
      insert into billing_events (id, business_id, kind, detail)
      values (${id()}, ${businessId}, 'payment_active', ${plan})
    `;
  }
  if (event.type === "customer.subscription.deleted") {
    const stripeSub = String(object.id ?? "");
    if (!stripeSub) return;
    const rows = await sql<{ business_id: string }>`
      select business_id from subscriptions where stripe_subscription_id = ${stripeSub}
    `;
    if (!rows[0]) return;
    await sql`
      update subscriptions set status = 'canceled', updated_at = now()
      where business_id = ${rows[0].business_id}
    `;
  }
}

function verifyStripe(raw: string, header: string, secret: string) {
  const parts = new Map(header.split(",").map((piece) => piece.split("=") as [string, string]));
  const timestamp = parts.get("t");
  const v1 = parts.get("v1");
  if (!timestamp || !v1) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${raw}`).digest("hex");
  const left = Buffer.from(expected);
  const right = Buffer.from(v1);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export async function exportData(userId: string) {
  const member = await requireMember(userId, ["owner"]);
  const sql = await getSql();
  const businessId = member.businessId;
  const [business, customers, bookings, reviews] = await Promise.all([
    sql`select id, slug, name, email, phone, address, description, created_at from businesses where id = ${businessId}`,
    sql`select id, name, email, phone, street, city, postal_code, notes, created_at from customers where business_id = ${businessId}`,
    sql`
      select id, reference, title, description, status, contact_name, contact_email, contact_phone,
             street, city, postal_code, created_at
      from bookings where business_id = ${businessId}
    `,
    sql`select customer_name, rating, body, created_at from reviews where business_id = ${businessId}`,
  ]);
  return {
    exportedAt: new Date().toISOString(),
    business: plainRows(business),
    customers: plainRows(customers),
    bookings: plainRows(bookings),
    reviews: plainRows(reviews),
  };
}

function plainRows(rows: Record<string, unknown>[]) {
  return rows.map((row) => {
    const out: Record<string, string | number | boolean | null> = {};
    for (const [key, value] of Object.entries(row)) {
      if (value == null) out[key] = null;
      else if (value instanceof Date) out[key] = value.toISOString();
      else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") out[key] = value;
      else out[key] = String(value);
    }
    return out;
  });
}

export async function deleteWorkspace(userId: string) {
  const member = await requireMember(userId, ["owner"]);
  const sql = await db();
  await sql`delete from businesses where id = ${member.businessId} and owner_user_id = ${userId}`;
  return { ok: true };
}

export async function integrations(userId: string) {
  const member = await requireMember(userId, ["owner", "admin"]);
  const { googleStatus, listGoogleCalendars } = await import("./google.server");
  const entitlements = await loadEntitlements(member.businessId);
  const google = entitlements.externalCalendar ? await googleStatus(member.businessId) : { configured: false, connected: false, email: null, calendarId: null };
  const calendars = google.connected ? await listGoogleCalendars(member.businessId) : [];
  const kit = await shareKit(userId);
  return {
    google,
    calendars,
    icsUrl: kit.icsUrl,
    resend: Boolean(process.env.RESEND_API_KEY),
    stripe: Boolean(process.env.STRIPE_SECRET_KEY),
    externalCalendar: entitlements.externalCalendar,
  };
}

export async function connectGoogle(userId: string) {
  const member = await requireMember(userId, ["owner"]);
  const entitlements = await loadEntitlements(member.businessId);
  if (!entitlements.externalCalendar) throw new Error("Google kalendar je u Professional planu.");
  const { beginGoogleConnect } = await import("./google.server");
  const appOrigin = link("").replace(/\/$/, "");
  return beginGoogleConnect(member.businessId, appOrigin);
}

export async function disconnectGoogleAccount(userId: string) {
  const member = await requireMember(userId, ["owner"]);
  const { disconnectGoogle } = await import("./google.server");
  await disconnectGoogle(member.businessId);
  return { ok: true };
}

export async function chooseCalendar(userId: string, calendarId: string) {
  const member = await requireMember(userId, ["owner"]);
  const { selectGoogleCalendar } = await import("./google.server");
  await selectGoogleCalendar(member.businessId, text(calendarId, 200));
  return { ok: true };
}

export { hexColor };
