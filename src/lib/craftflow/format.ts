export function money(cents: number | null | undefined, currency = "EUR", _locale = "hr") {
  if (cents == null) return null;
  return new Intl.NumberFormat("hr-HR", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

export function asIso(value: unknown): string | null {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString();
  const s = String(value);
  const t = Date.parse(s);
  if (Number.isNaN(t)) return s;
  return new Date(t).toISOString();
}

export function slugify(input: string) {
  const base = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "business";
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function normalizePhone(phone: string) {
  return phone.replace(/[^\d+]/g, "");
}

/** Interpret a wall-clock date and time in an IANA timezone as a UTC ISO string. */
export function zonedTimeToUtc(date: string, time: string, timeZone: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) {
    throw new Error("Neispravan datum");
  }
  const utc = Date.UTC(y, m - 1, d, hh, mm, 0);
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const asUtc = (ms: number) => {
    const map: Record<string, string> = {};
    for (const p of fmt.formatToParts(new Date(ms))) map[p.type] = p.value;
    return Date.UTC(+map.year, +map.month - 1, +map.day, +map.hour % 24, +map.minute, +map.second);
  };
  const offset = asUtc(utc) - utc;
  const first = utc - offset;
  const offset2 = asUtc(first) - first;
  return new Date(utc - offset2).toISOString();
}

export function addMinutes(iso: string, minutes: number) {
  return new Date(Date.parse(iso) + minutes * 60_000).toISOString();
}

export function formatWhen(iso: string, timeZone: string, _locale: string) {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("hr-HR", {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatDay(isoOrDate: string, timeZone: string, locale: string) {
  const d = isoOrDate.length === 10 ? new Date(`${isoOrDate}T12:00:00Z`) : new Date(isoOrDate);
  return new Intl.DateTimeFormat("hr-HR", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(d);
}

export function googleCalendarLink(input: {
  title: string;
  start: string;
  end: string;
  details: string;
  location: string;
}) {
  const fmt = (iso: string) =>
    new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: input.title,
    dates: `${fmt(input.start)}/${fmt(input.end)}`,
    details: input.details.slice(0, 1500),
    location: input.location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function hexColor(value: string | null | undefined, fallback = "#0e5bd7") {
  if (value && /^#[0-9a-fA-F]{6}$/.test(value)) return value.toLowerCase();
  return fallback;
}

export function weekdayLabel(day: number, locale: string) {
  const d = new Date(Date.UTC(2024, 0, 7 + day));
  return new Intl.DateTimeFormat("hr-HR", {
    weekday: "long",
    timeZone: "UTC",
  }).format(d);
}

export const CATEGORIES = [
  "electrician",
  "plumber",
  "tiler",
  "painter",
  "carpenter",
  "hvac",
  "roofer",
  "construction",
  "handyman",
  "cleaning",
] as const;

export type CategoryId = (typeof CATEGORIES)[number];

export function isCategory(value: string): value is CategoryId {
  return (CATEGORIES as readonly string[]).includes(value);
}
