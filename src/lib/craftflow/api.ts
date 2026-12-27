import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

function obj(input: unknown) {
  if (!input || typeof input !== "object") throw new Error("Neispravan unos");
  return input as Record<string, unknown>;
}

export const getPublicProfile = createServerFn({ method: "GET" })
  .validator((input: unknown) => {
    const slug = String(obj(input).slug ?? "");
    if (!/^[a-z0-9-]{1,60}$/.test(slug)) throw new Error("Neispravan profil.");
    return { slug };
  })
  .handler(async ({ data }) => {
    const mod = await import("./server/public.server");
    return mod.getPublicProfile(data.slug);
  });

export const trackEvent = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const row = obj(input);
    return {
      slug: String(row.slug ?? ""),
      kind: String(row.kind ?? ""),
      source: row.source ? String(row.source) : undefined,
      serviceId: row.serviceId ? String(row.serviceId) : undefined,
    };
  })
  .handler(async ({ data }) => {
    const mod = await import("./server/public.server");
    await mod.trackEvent(data);
    return { ok: true };
  });

export const newCaptcha = createServerFn({ method: "POST" })
  .validator(() => ({}))
  .handler(async () => {
    const mod = await import("./server/public.server");
    return mod.newCaptcha();
  });

export const submitInquiry = createServerFn({ method: "POST" })
  .validator((input: unknown) => input as any)
  .handler(async ({ data }) => {
    const mod = await import("./server/inquiries.server");
    const { getSessionUser } = await import("@/lib/auth/verify.server");
    const session = await getSessionUser(typeof data?.sessionToken === "string" ? data.sessionToken : undefined).catch(() => null);
    return mod.submitInquiry({ ...data, userId: session?.id ?? null });
  });

export const getInquiry = createServerFn({ method: "GET" })
  .validator((input: unknown) => ({ token: String(obj(input).token ?? "") }))
  .handler(async ({ data }) => {
    const mod = await import("./server/inquiries.server");
    return mod.getInquiry(data.token);
  });

export const acceptOffer = createServerFn({ method: "POST" })
  .validator((input: unknown) => ({ token: String(obj(input).token ?? ""), offerId: String(obj(input).offerId ?? "") }))
  .handler(async ({ data }) => {
    const mod = await import("./server/inquiries.server");
    return mod.acceptOffer(data.token, data.offerId);
  });

export const listLeads = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/inquiries.server");
    return mod.listLeads(context.userId);
  });

export const answerLead = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as any)
  .handler(async ({ data, context }) => {
    const mod = await import("./server/inquiries.server");
    return mod.answerLead(context.userId, data);
  });

export const sendInquiryMessage = createServerFn({ method: "POST" })
  .validator((input: unknown) => input as any)
  .handler(async ({ data }) => {
    const mod = await import("./server/inquiries.server");
    return mod.postCustomerMessage(String(data?.token ?? ""), String(data?.offerId ?? ""), String(data?.body ?? ""));
  });

export const sendLeadMessage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as any)
  .handler(async ({ data, context }) => {
    const mod = await import("./server/inquiries.server");
    return mod.postBusinessMessage(context.userId, String(data?.offerId ?? ""), String(data?.body ?? ""));
  });

export const submitBooking = createServerFn({ method: "POST" })
  .validator((input: unknown) => input as any)
  .handler(async ({ data }) => {
    const mod = await import("./server/public.server");
    return mod.submitBooking(data);
  });

export const getPortal = createServerFn({ method: "GET" })
  .validator((input: unknown) => ({ token: String(obj(input).token ?? "") }))
  .handler(async ({ data }) => {
    const mod = await import("./server/public.server");
    return mod.getPortal(data.token);
  });

export const customerReply = createServerFn({ method: "POST" })
  .validator((input: unknown) => input as any)
  .handler(async ({ data }) => {
    const mod = await import("./server/public.server");
    return mod.customerReply(data);
  });

export const customerPickSlot = createServerFn({ method: "POST" })
  .validator((input: unknown) => input as any)
  .handler(async ({ data }) => {
    const mod = await import("./server/public.server");
    return mod.customerPickSlot(data);
  });

export const customerReview = createServerFn({ method: "POST" })
  .validator((input: unknown) => input as any)
  .handler(async ({ data }) => {
    const mod = await import("./server/public.server");
    return mod.customerReview(data);
  });

export const customerCancel = createServerFn({ method: "POST" })
  .validator((input: unknown) => ({ token: String(obj(input).token ?? "") }))
  .handler(async ({ data }) => {
    const mod = await import("./server/public.server");
    return mod.customerCancel(data.token);
  });

export const getWorkspace = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/owner.server");
    return mod.getWorkspace(context.userId);
  });

export const saveOnboarding = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as any)
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.saveOnboarding(context.userId, data);
  });

export const updateBusiness = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as any)
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.updateBusiness(context.userId, data);
  });

export const saveService = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as any)
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.saveService(context.userId, data);
  });

export const deleteService = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ id: String(obj(input).id ?? "") }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.deleteService(context.userId, data.id);
  });

export const saveProject = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as any)
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.saveProject(context.userId, data);
  });

export const deleteProject = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ id: String(obj(input).id ?? "") }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.deleteProject(context.userId, data.id);
  });

export const loadProjects = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/owner.server");
    return mod.projectsFor(context.userId);
  });

export const listBookings = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const row = obj(input ?? {});
    return {
      status: row.status ? String(row.status) : undefined,
      serviceId: row.serviceId ? String(row.serviceId) : undefined,
      urgency: row.urgency ? String(row.urgency) : undefined,
      q: row.q ? String(row.q) : undefined,
    };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.listBookings(context.userId, data);
  });

export const getBooking = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ id: String(obj(input).id ?? "") }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.getBooking(context.userId, data.id);
  });

export const markReviewing = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ id: String(obj(input).id ?? "") }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.markReviewing(context.userId, data.id);
  });

export const saveNote = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as any)
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.saveNote(context.userId, data.id, data.note);
  });

export const decide = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as any)
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.decide(context.userId, data.id, data.decision);
  });

export const listCalendar = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const row = obj(input);
    return { from: String(row.from ?? ""), to: String(row.to ?? "") };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.listCalendar(context.userId, data.from, data.to);
  });

export const createManual = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as any)
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.createManual(context.userId, data);
  });

export const createBlock = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as any)
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.createBlock(context.userId, data);
  });

export const removeAppointment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ id: String(obj(input).id ?? "") }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.removeAppointment(context.userId, data.id);
  });

export const listCustomers = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ q: input ? String(obj(input).q ?? "") : "" }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.listCustomers(context.userId, data.q);
  });

export const getCustomer = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ id: String(obj(input).id ?? "") }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.getCustomer(context.userId, data.id);
  });

export const saveCustomer = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as any)
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.saveCustomer(context.userId, data);
  });

export const listReviews = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/owner.server");
    return mod.listReviews(context.userId);
  });

export const respondReview = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as any)
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.respondReview(context.userId, data.id, data.response, data.published);
  });

export const loadAnalytics = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ days: Number(obj(input ?? {}).days ?? 30) }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.analytics(context.userId, data.days);
  });

export const listTeam = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/owner.server");
    return mod.listTeam(context.userId);
  });

export const inviteEmployee = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as any)
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.inviteEmployee(context.userId, data);
  });

export const revokeEmployee = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ id: String(obj(input).id ?? "") }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.revokeEmployee(context.userId, data.id);
  });

export const acceptInvite = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ token: String(obj(input).token ?? "") }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.acceptInvite(context.userId, data.token);
  });

export const assignBooking = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as any)
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.assignBooking(context.userId, data.id, data.employeeId);
  });

export const updateSettings = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as any)
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.updateSettings(context.userId, data);
  });

export const listNotifications = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/owner.server");
    return mod.listNotifications(context.userId);
  });

export const shareKit = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/owner.server");
    return mod.shareKit(context.userId);
  });

export const rotateIcs = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/owner.server");
    return mod.rotateIcs(context.userId);
  });

export const billing = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/owner.server");
    return mod.billing(context.userId);
  });

export const startCheckout = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ plan: String(obj(input).plan ?? "") }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.startCheckout(context.userId, data.plan);
  });

export const cancelSubscription = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/owner.server");
    return mod.cancelSubscription(context.userId);
  });

export const exportData = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/owner.server");
    return mod.exportData(context.userId);
  });

export const deleteWorkspace = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/owner.server");
    return mod.deleteWorkspace(context.userId);
  });

export const integrations = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/owner.server");
    return mod.integrations(context.userId);
  });

export const connectGoogle = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/owner.server");
    return mod.connectGoogle(context.userId);
  });

export const disconnectGoogleAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/owner.server");
    return mod.disconnectGoogleAccount(context.userId);
  });

export const chooseCalendar = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ calendarId: String(obj(input).calendarId ?? "") }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/owner.server");
    return mod.chooseCalendar(context.userId, data.calendarId);
  });

export const getHome = createServerFn({ method: "GET" })
  .handler(async () => {
    const mod = await import("./server/marketplace.server");
    return mod.homeFeed();
  });

export const searchPros = createServerFn({ method: "GET" })
  .validator((input: unknown) => input as any)
  .handler(async ({ data }) => {
    const mod = await import("./server/marketplace.server");
    return mod.searchPros(data ?? {});
  });

export const resetHint = createServerFn({ method: "POST" })
  .validator((input: unknown) => ({ email: String(obj(input).email ?? "").trim().toLowerCase() }))
  .handler(async ({ data }) => {
    const { resetDelivery } = await import("@/lib/auth/email-password");
    return resetDelivery(data.email);
  });

export const toggleFavorite = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ slug: String(obj(input).slug ?? "") }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/marketplace.server");
    return mod.toggleFavorite(context.userId, data.slug);
  });

export const customerHome = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/marketplace.server");
    return mod.customerHome(context.userId);
  });

export const adminGate = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/marketplace.server");
    return mod.adminGate(context.userId);
  });

export const claimAdmin = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/marketplace.server");
    return mod.claimAdmin(context.userId);
  });

export const adminOverview = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const mod = await import("./server/marketplace.server");
    return mod.adminOverview(context.userId);
  });

export const adminSetBusiness = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as any)
  .handler(async ({ data, context }) => {
    const mod = await import("./server/marketplace.server");
    return mod.adminSetBusiness(context.userId, String(data.businessId ?? ""), data);
  });

export const adminSetUser = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ id: String(obj(input).id ?? ""), suspended: Boolean(obj(input).suspended) }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/marketplace.server");
    return mod.adminSetUser(context.userId, data.id, data.suspended);
  });

export const adminSetCategory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ id: String(obj(input).id ?? ""), active: Boolean(obj(input).active) }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/marketplace.server");
    return mod.adminSetCategory(context.userId, data.id, data.active);
  });

export const adminHideReview = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ id: String(obj(input).id ?? "") }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/marketplace.server");
    return mod.adminHideReview(context.userId, data.id);
  });

export const profileQr = createServerFn({ method: "GET" })
  .validator((input: unknown) => ({ slug: String(obj(input).slug ?? "") }))
  .handler(async ({ data }) => {
    const mod = await import("./server/public.server");
    return mod.profileQr(data.slug);
  });

export const reportReview = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ id: String(obj(input).id ?? ""), reason: String(obj(input).reason ?? "") }))
  .handler(async ({ data, context }) => {
    const mod = await import("./server/marketplace.server");
    return mod.reportReview(context.userId, data.id, data.reason);
  });

