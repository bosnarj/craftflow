import type { Locale } from "@/lib/craftflow/locale";

export const STATUS_IDS = [
  "new",
  "under_review",
  "awaiting_info",
  "inspection_required",
  "awaiting_confirmation",
  "confirmed",
  "in_progress",
  "completed",
  "declined",
  "cancelled",
] as const;

export type BookingStatus = (typeof STATUS_IDS)[number];

const STATUS: Record<BookingStatus, string> = {
  new: "Novo",
  under_review: "U pregledu",
  awaiting_info: "Čeka se kupac",
  inspection_required: "Ponuđen obilazak",
  awaiting_confirmation: "Obilazak zakazan",
  confirmed: "Potvrđeno",
  in_progress: "U tijeku",
  completed: "Završeno",
  declined: "Odbijeno",
  cancelled: "Otkazano",
};

export function statusLabel(_locale: Locale, status: string) {
  if (status in STATUS) return STATUS[status as BookingStatus];
  return status;
}

const CATEGORY: Record<string, string> = {
  electrician: "Električar",
  plumber: "Vodoinstalater",
  tiler: "Keramičar",
  painter: "Soboslikar",
  carpenter: "Stolar",
  hvac: "Grijanje i klima",
  roofer: "Krovopokrivač",
  handyman: "Majstor za sve",
  construction: "Građevinski radovi",
  cleaning: "Čišćenje",
};

export function categoryLabel(_locale: Locale, id: string) {
  return CATEGORY[id] ?? id;
}

const URGENCY: Record<string, string> = {
  emergency: "Hitno",
  soon: "Ovaj tjedan",
  flexible: "Fleksibilno",
};

export function urgencyLabel(_locale: Locale, id: string) {
  return URGENCY[id] ?? id;
}

const PROBLEM: Record<string, string> = {
  leak: "Curenje ili voda",
  electrical: "Elektrika",
  damage: "Oštećenje",
  install: "Nova ugradnja",
  repair: "Popravak",
  renovation: "Renovacija",
  maintenance: "Održavanje",
  other: "Ostalo",
};

export function problemLabel(_locale: Locale, id: string) {
  return PROBLEM[id] ?? id;
}
