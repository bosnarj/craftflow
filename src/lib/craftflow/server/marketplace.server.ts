import { getSql } from "@/lib/db";
import { CATEGORIES, normalizeEmail } from "@/lib/craftflow/format";
import { PLACES, findPlace, haversineKm } from "@/lib/craftflow/places";
import { db, id, requireMember } from "@/lib/craftflow/server/util.server";

function text(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

export type ProCard = {
  slug: string;
  name: string;
  headline: string;
  description: string;
  category: string;
  city: string;
  area: string;
  logoUrl: string | null;
  previewUrl: string | null;
  verified: boolean;
  rating: number | null;
  reviewCount: number;
  fromPrice: number | null;
  instant: boolean;
  remote: boolean;
  distanceKm: number | null;
  radiusKm: number | null;
  lat: number | null;
  lng: number | null;
};

type SearchInput = {
  q?: string;
  where?: string;
  category?: string;
  minRating?: number;
  verified?: boolean;
  instant?: boolean;
  remote?: boolean;
  priceMin?: number | null;
  priceMax?: number | null;
  sort?: string;
  page?: number;
  radiusKm?: number;
};

let coordsPinned = false;

async function pinKnownCities() {
  if (coordsPinned) return;
  const sql = await getSql();
  for (const place of PLACES) {
    await sql`
      update businesses
      set latitude = ${place.lat}, longitude = ${place.lng}
      where latitude is null and lower(city) = lower(${place.name})
    `;
  }
  coordsPinned = true;
}

const PAGE = 12;

function card(row: Record<string, unknown>): ProCard {
  const reviews = Number(row.review_count ?? 0);
  const rating = reviews > 0 ? Number(row.rating) : null;
  return {
    slug: String(row.slug),
    name: String(row.name),
    headline: String(row.headline ?? ""),
    description: String(row.description ?? "").slice(0, 180),
    category: String(row.category),
    city: String(row.city ?? ""),
    area: String(row.service_area_label ?? ""),
    logoUrl: (row.logo_data as string | null) ?? null,
    previewUrl: (row.preview as string | null) ?? null,
    verified: Boolean(row.verified),
    rating,
    reviewCount: reviews,
    fromPrice: row.from_price == null ? null : Number(row.from_price),
    instant: Boolean(row.instant),
    remote: Boolean(row.remote_assessment),
    distanceKm: row.distance_km == null ? null : Math.round(Number(row.distance_km) * 10) / 10,
    radiusKm: row.travel_radius_km == null ? null : Number(row.travel_radius_km),
    lat: row.latitude == null ? null : Number(row.latitude),
    lng: row.longitude == null ? null : Number(row.longitude),
  };
}

const CARD_SQL = `
  b.slug, b.name, b.headline, b.description, b.category, b.city, b.service_area_label,
  b.logo_data, b.verified, b.remote_assessment, b.created_at, b.featured,
  b.latitude, b.longitude, b.travel_radius_km,
  coalesce((select avg(r.rating) from reviews r where r.business_id = b.id and r.published = true), 0) as rating,
  coalesce((select count(*)::int from reviews r where r.business_id = b.id and r.published = true), 0) as review_count,
  (select min(s.price_cents) from business_services s where s.business_id = b.id and s.active = true and s.price_cents is not null) as from_price,
  (select p.data_url from portfolio_images p where p.business_id = b.id order by p.sort_order limit 1) as preview,
  exists(select 1 from business_services s where s.business_id = b.id and s.active = true and s.instant_booking = true) as instant
`;

export async function homeFeed() {
  const sql = await getSql();
  const counts = await sql<{ category: string; n: number }>`
    select category, count(*)::int as n from businesses
    where published = true and suspended = false
    group by category
  `;
  const countOf = Object.fromEntries(counts.map((row) => [row.category, row.n]));
  const categories = await sql<{ id: string; active: boolean }>`
    select id, active from categories where active = true order by sort_order
  `;
  const listed = (categories.length ? categories.map((row) => row.id) : [...CATEGORIES]).map((id) => ({
    id,
    count: countOf[id] ?? 0,
  }));
  const featured = await sql.query<Record<string, unknown>>(
    `select ${CARD_SQL} from businesses b
     where b.published = true and b.suspended = false and b.featured = true
     order by b.created_at desc limit 6`,
  );
  const recent = await sql.query<Record<string, unknown>>(
    `select ${CARD_SQL} from businesses b
     where b.published = true and b.suspended = false
     order by b.created_at desc limit 8`,
  );
  const quotes = await sql<{
    id: string;
    body: string;
    rating: number;
    customer_name: string;
    business_name: string;
    slug: string;
  }>`
    select r.id, r.body, r.rating, r.customer_name, b.name as business_name, b.slug
    from reviews r
    join businesses b on b.id = r.business_id
    where r.published = true and b.published = true and b.suspended = false and length(r.body) > 8
    order by r.created_at desc
    limit 3
  `;
  const popular = await sql<{ name: string; n: number }>`
    select s.name, count(*)::int as n
    from business_services s
    join businesses b on b.id = s.business_id
    where b.published = true and b.suspended = false and s.active = true
    group by s.name
    order by n desc, s.name
    limit 6
  `;
  return {
    categories: listed,
    featured: featured.map(card),
    recent: recent.map(card),
    quotes: quotes.map((row) => ({
      id: row.id,
      body: row.body,
      rating: Number(row.rating),
      name: row.customer_name,
      business: row.business_name,
      slug: row.slug,
    })),
    popular: popular.map((row) => ({ name: row.name, count: row.n })),
    total: counts.reduce((sum, row) => sum + row.n, 0),
  };
}

export async function searchPros(input: SearchInput) {
  const sql = await getSql();
  await pinKnownCities();
  const q = text(input.q, 80);
  const where = text(input.where, 80);
  const place = findPlace(where);
  const category = CATEGORIES.includes(input.category as (typeof CATEGORIES)[number]) ? input.category! : "";
  const minRating = Number(input.minRating ?? 0);
  const page = Math.max(1, Math.min(50, Number(input.page ?? 1) || 1));
  const sort = ["rating", "reviews", "newest", "nearest"].includes(input.sort ?? "") ? input.sort! : "recommended";
  const priceMin = input.priceMin == null || Number.isNaN(Number(input.priceMin)) ? null : Math.round(Number(input.priceMin));
  const priceMax = input.priceMax == null || Number.isNaN(Number(input.priceMax)) ? null : Math.round(Number(input.priceMax));
  const like = `%${q}%`;
  const placeLike = `%${where}%`;
  const lat = place?.lat ?? null;
  const lng = place?.lng ?? null;
  const radiusKm = Math.max(5, Math.min(150, Number(input.radiusKm ?? 50) || 50));
  const order =
    lat != null
      ? "distance_km asc nulls last, b.featured desc"
      : sort === "rating"
        ? "rating desc, review_count desc"
        : sort === "reviews"
          ? "review_count desc, rating desc"
          : sort === "newest"
            ? "b.created_at desc"
            : sort === "nearest"
              ? "case when lower(b.city) = lower($2) then 0 else 1 end, b.created_at desc"
              : "b.featured desc, rating desc, review_count desc, b.created_at desc";
  const distanceSql =
    lat == null
      ? "null::float8 as distance_km"
      : `(case when b.latitude is null then null else 6371 * acos(least(1.0, greatest(-1.0, cos(radians($12)) * cos(radians(b.latitude)) * cos(radians(b.longitude) - radians($13)) + sin(radians($12)) * sin(radians(b.latitude))))) end) as distance_km`;
  const filters = `
    from businesses b
    where b.published = true and b.suspended = false
      and ($1 = '' or b.name ilike $3 or b.headline ilike $3 or b.description ilike $3 or b.city ilike $3
        or exists (select 1 from business_services s where s.business_id = b.id and s.active = true and s.name ilike $3))
      and ($2 = '' or b.city ilike $4 or b.postal_code ilike $4 or b.service_area_label ilike $4
        or exists (select 1 from service_areas a where a.business_id = b.id and a.label ilike $4)
        or (
          $12::float8 is not null and b.latitude is not null and b.longitude is not null
          and (
            6371 * acos(least(1.0, greatest(-1.0,
              cos(radians($12)) * cos(radians(b.latitude)) * cos(radians(b.longitude) - radians($13))
              + sin(radians($12)) * sin(radians(b.latitude))
            )))
          ) <= greatest(coalesce(b.travel_radius_km, 0), $14::int)
        ))
      and ($5 = '' or b.category = $5)
      and ($6::boolean = false or b.verified = true)
      and ($7::boolean = false or exists (
        select 1 from business_services s where s.business_id = b.id and s.active = true and s.instant_booking = true))
      and ($8::boolean = false or b.remote_assessment = true)
      and ($9::int is null or (
        select min(s.price_cents) from business_services s
        where s.business_id = b.id and s.active = true and s.price_cents is not null
      ) >= $9)
      and ($10::int is null or (
        select min(s.price_cents) from business_services s
        where s.business_id = b.id and s.active = true and s.price_cents is not null
      ) <= $10)
  `;
  const params = [
    q,
    where,
    like,
    placeLike,
    category,
    Boolean(input.verified),
    Boolean(input.instant),
    Boolean(input.remote),
    priceMin,
    priceMax,
    minRating,
    lat,
    lng,
    radiusKm,
  ];
  const rated = `
    select ${CARD_SQL}, ${distanceSql} ${filters}
      and ($11::int <= 0 or (
        coalesce((select count(*) from reviews r where r.business_id = b.id and r.published = true), 0) > 0
        and coalesce((select avg(r.rating) from reviews r where r.business_id = b.id and r.published = true), 0) >= $11
      ))
  `;
  const totalRows = await sql.query<{ n: number }>(`select count(*)::int as n from (${rated}) listed`, params);
  const rows = await sql.query<Record<string, unknown>>(
    `select * from (${rated}) b order by ${order} limit ${PAGE} offset ${(page - 1) * PAGE}`,
    params,
  );
  const items = rows.map((row) => {
    const item = card(row);
    if (item.distanceKm == null && lat != null && item.lat != null && item.lng != null) {
      item.distanceKm = Math.round(haversineKm(lat, lng!, item.lat, item.lng) * 10) / 10;
    }
    return item;
  });
  return {
    items,
    total: totalRows[0]?.n ?? 0,
    page,
    pages: Math.max(1, Math.ceil((totalRows[0]?.n ?? 0) / PAGE)),
    origin: place ? { id: place.id, name: place.name, lat: place.lat, lng: place.lng, radiusKm } : null,
  };
}

export async function toggleFavorite(userId: string, slug: string) {
  const sql = await db();
  const rows = await sql<{ id: string }>`
    select id from businesses where slug = ${slug} and published = true and suspended = false
  `;
  const business = rows[0];
  if (!business) throw new Error("Profil nije pronađen.");
  const existing = await sql<{ user_id: string }>`
    select user_id from favorites where user_id = ${userId} and business_id = ${business.id}
  `;
  if (existing[0]) {
    await sql`delete from favorites where user_id = ${userId} and business_id = ${business.id}`;
    return { saved: false };
  }
  await sql`insert into favorites (user_id, business_id) values (${userId}, ${business.id})`;
  return { saved: true };
}

export async function customerHome(userId: string) {
  const sql = await db();
  const users = await sql<{ email: string; name: string }>`select email, name from "user" where id = ${userId}`;
  const email = normalizeEmail(users[0]?.email ?? "");
  const name = users[0]?.name ?? "";
  await sql`
    insert into profiles (user_id, full_name, kind)
    values (${userId}, ${name}, 'customer')
    on conflict (user_id) do nothing
  `;
  const flags = await sql<{ suspended: boolean; kind: string }>`
    select suspended, kind from profiles where user_id = ${userId}
  `;
  if (flags[0]?.suspended) throw new Error("Ovaj račun je obustavljen.");
  if (email) {
    await sql`
      update customers set user_id = ${userId}
      where email_norm = ${email} and (user_id is null or user_id = ${userId})
    `;
  }
  const requests = await sql<{
    id: string;
    reference: string;
    title: string;
    status: string;
    public_token: string;
    created_at: unknown;
    business_name: string;
    slug: string;
  }>`
    select b.id, b.reference, b.title, b.status, b.public_token, b.created_at, biz.name as business_name, biz.slug
    from bookings b
    join customers c on c.id = b.customer_id
    join businesses biz on biz.id = b.business_id
    where c.user_id = ${userId}
    order by b.created_at desc
    limit 40
  `;
  const saved = await sql.query<Record<string, unknown>>(
    `select ${CARD_SQL} from favorites f
     join businesses b on b.id = f.business_id
     where f.user_id = $1 and b.published = true and b.suspended = false
     order by f.created_at desc`,
    [userId],
  );
  const partner = await sql<{ id: string }>`select id from business_members where user_id = ${userId} limit 1`;
  const { inquiriesForUser } = await import("./inquiries.server");
  const inquiries = email ? await inquiriesForUser(userId, email) : [];
  return {
    name,
    email,
    partner: Boolean(partner[0]),
    requests: requests.map((row) => ({
      id: row.id,
      reference: row.reference,
      title: row.title,
      status: row.status,
      token: row.public_token,
      business: row.business_name,
      slug: row.slug,
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? ""),
    })),
    saved: saved.map(card),
    inquiries,
  };
}

async function requireAdmin(userId: string) {
  const sql = await db();
  const rows = await sql<{ user_id: string }>`select user_id from platform_admins where user_id = ${userId}`;
  if (!rows[0]) throw new Error("Samo za administratora platforme.");
  return sql;
}

export async function adminGate(userId: string) {
  const sql = await db();
  const mine = await sql<{ user_id: string }>`select user_id from platform_admins where user_id = ${userId}`;
  const count = await sql<{ n: number }>`select count(*)::int as n from platform_admins`;
  return { admin: Boolean(mine[0]), canClaim: (count[0]?.n ?? 0) === 0 };
}

export async function claimAdmin(userId: string) {
  const gate = await adminGate(userId);
  if (gate.admin) return gate;
  if (!gate.canClaim) throw new Error("Administrator već postoji.");
  const sql = await db();
  await sql`insert into platform_admins (user_id) values (${userId})`;
  return { admin: true, canClaim: false };
}

export async function adminOverview(userId: string) {
  const sql = await requireAdmin(userId);
  const [users, businesses, bookings, reviews] = await Promise.all([
    sql<{ n: number }>`select count(*)::int as n from "user"`,
    sql<{ n: number }>`select count(*)::int as n from businesses`,
    sql<{ n: number }>`select count(*)::int as n from bookings`,
    sql<{ n: number }>`select count(*)::int as n from reviews where published = true`,
  ]);
  const list = await sql<{
    id: string;
    name: string;
    slug: string;
    category: string;
    city: string;
    published: boolean;
    verified: boolean;
    featured: boolean;
    suspended: boolean;
    created_at: unknown;
  }>`
    select id, name, slug, category, city, published, verified, featured, suspended, created_at
    from businesses order by created_at desc limit 80
  `;
  const people = await sql<{ id: string; name: string; email: string; suspended: boolean | null }>`
    select u.id, u.name, u.email, p.suspended
    from "user" u
    left join profiles p on p.user_id = u.id
    order by u."createdAt" desc
    limit 80
  `;
  const reported = await sql<{ id: string; business_id: string; body: string; report_reason: string | null; customer_name: string }>`
    select id, business_id, body, report_reason, customer_name from reviews
    where reported = true order by created_at desc limit 30
  `;
  const cats = await sql<{ id: string; active: boolean; sort_order: number }>`
    select id, active, sort_order from categories order by sort_order
  `;
  return {
    users: users[0]?.n ?? 0,
    businesses: businesses[0]?.n ?? 0,
    bookings: bookings[0]?.n ?? 0,
    reviews: reviews[0]?.n ?? 0,
    businessesList: list.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      category: row.category,
      city: row.city,
      published: row.published,
      verified: row.verified,
      featured: row.featured,
      suspended: row.suspended,
    })),
    people: people.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      suspended: Boolean(row.suspended),
    })),
    reported: reported.map((row) => ({
      id: row.id,
      businessId: row.business_id,
      body: row.body,
      reason: row.report_reason,
      name: row.customer_name,
    })),
    categories: cats,
  };
}

export async function adminSetBusiness(
  userId: string,
  businessId: string,
  patch: { verified?: boolean; featured?: boolean; suspended?: boolean; published?: boolean },
) {
  const sql = await requireAdmin(userId);
  await sql`
    update businesses set
      verified = coalesce(${patch.verified ?? null}, verified),
      featured = coalesce(${patch.featured ?? null}, featured),
      suspended = coalesce(${patch.suspended ?? null}, suspended),
      published = coalesce(${patch.published ?? null}, published),
      updated_at = now()
    where id = ${businessId}
  `;
  return { ok: true };
}

export async function adminSetUser(userId: string, targetId: string, suspended: boolean) {
  const sql = await requireAdmin(userId);
  if (targetId === userId && suspended) throw new Error("Ne možete obustaviti sami sebe.");
  await sql`
    insert into profiles (user_id, suspended, kind)
    values (${targetId}, ${suspended}, 'customer')
    on conflict (user_id) do update set suspended = ${suspended}, updated_at = now()
  `;
  if (suspended) {
    await sql`update businesses set suspended = true, updated_at = now() where owner_user_id = ${targetId}`;
  }
  return { ok: true };
}

export async function adminSetCategory(userId: string, categoryId: string, active: boolean) {
  const sql = await requireAdmin(userId);
  if (!CATEGORIES.includes(categoryId as (typeof CATEGORIES)[number])) throw new Error("Nepoznata kategorija.");
  await sql`update categories set active = ${active} where id = ${categoryId}`;
  return { ok: true };
}

export async function adminHideReview(userId: string, reviewId: string) {
  const sql = await requireAdmin(userId);
  await sql`update reviews set published = false, reported = false where id = ${reviewId}`;
  return { ok: true };
}

export async function reportReview(userId: string, reviewId: string, reason: string) {
  const sql = await db();
  const note = text(reason, 500);
  if (note.length < 3) throw new Error("Napišite zašto recenziju treba provjeriti.");
  await sql`
    update reviews set reported = true, report_reason = ${note} where id = ${reviewId}
  `;
  return { ok: true };
}

export async function rememberSlug(businessId: string, previous: string, next: string) {
  if (!previous || previous === next) return;
  const sql = await db();
  await sql`delete from slug_redirects where slug = ${next}`;
  await sql`
    insert into slug_redirects (slug, business_id) values (${previous}, ${businessId})
    on conflict (slug) do update set business_id = ${businessId}
  `;
}

export async function partnerOrThrow(userId: string) {
  return requireMember(userId);
}
