export const PLAN_IDS = ["free", "professional", "business"] as const;
export type PlanId = (typeof PLAN_IDS)[number] | "starter";

export type AnalyticsLevel = "basic" | "full" | "advanced";

export type Entitlements = {
  plan: PlanId;
  status: "trialing" | "active" | "canceled" | "past_due" | "expired";
  requestsPerMonth: number | null;
  video: boolean;
  portfolio: boolean;
  maxProjects: number;
  analytics: AnalyticsLevel;
  team: boolean;
  externalCalendar: boolean;
  maxPhotos: number;
  trialEndsAt: string | null;
  priceCents: number;
};

const TABLE: Record<
  "free" | "professional" | "business",
  Omit<Entitlements, "plan" | "status" | "trialEndsAt">
> = {
  free: {
    requestsPerMonth: 8,
    video: false,
    portfolio: true,
    maxProjects: 3,
    analytics: "basic",
    team: false,
    externalCalendar: false,
    maxPhotos: 3,
    priceCents: 0,
  },
  professional: {
    requestsPerMonth: null,
    video: true,
    portfolio: true,
    maxProjects: 40,
    analytics: "full",
    team: false,
    externalCalendar: true,
    maxPhotos: 8,
    priceCents: 3900,
  },
  business: {
    requestsPerMonth: null,
    video: true,
    portfolio: true,
    maxProjects: 80,
    analytics: "advanced",
    team: true,
    externalCalendar: true,
    maxPhotos: 12,
    priceCents: 6900,
  },
};

function tier(plan: string) {
  if (plan === "professional") return "professional" as const;
  if (plan === "business") return "business" as const;
  return "free" as const;
}

export function entitlementsFor(
  plan: PlanId,
  status: Entitlements["status"],
  trialEndsAt: string | null,
): Entitlements {
  const key = tier(plan);
  return { plan: key, status, trialEndsAt, ...TABLE[key] };
}

export function resolveEntitlements(
  sub: { plan: string; status: string; trialEndsAt: string | null } | null,
  now = Date.now(),
): Entitlements {
  const free = entitlementsFor("free", "active", null);
  if (!sub) return free;
  const trialEnd = sub.trialEndsAt ? Date.parse(sub.trialEndsAt) : 0;
  if (sub.status === "trialing" && trialEnd > now) {
    return entitlementsFor("professional", "trialing", sub.trialEndsAt);
  }
  if (sub.status === "active" || sub.status === "trialing") {
    return entitlementsFor(tier(sub.plan), sub.status === "trialing" ? "expired" : "active", sub.trialEndsAt);
  }
  const status: Entitlements["status"] =
    sub.status === "canceled" || sub.status === "past_due" ? sub.status : "expired";
  return { ...free, status };
}

export function isPlanId(value: string): value is PlanId {
  return value === "free" || value === "starter" || value === "professional" || value === "business";
}
