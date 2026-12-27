/**
 * Local email/password sign-in (this app's Better Auth DB — not the broker).
 *
 * `sendResetPassword` stores a short-lived token. If Resend is configured the
 * link is emailed; otherwise the person who asked can open it on the reset page.
 */
export const emailAndPasswordEnabled = true;

const resets = new Map<string, { token: string; at: number }>();

export function resetDelivery(email: string) {
  const row = resets.get(email.trim().toLowerCase());
  if (!row || Date.now() - row.at > 15 * 60_000) return { emailed: Boolean(process.env.RESEND_API_KEY), token: null as string | null };
  return {
    emailed: Boolean(process.env.RESEND_API_KEY),
    token: process.env.RESEND_API_KEY ? null : row.token,
  };
}

export const emailAndPassword = {
  enabled: true,
  sendResetPassword: async ({ user, url, token }: { user: { email: string }; url: string; token: string }) => {
    resets.set(user.email.trim().toLowerCase(), { token, at: Date.now() });
    const key = process.env.RESEND_API_KEY;
    if (!key) return;
    const from = process.env.RESEND_FROM ?? "CraftFlow <notifications@craftflow.app>";
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [user.email],
        subject: "Nova lozinka · CraftFlow",
        text: `Otvorite ovu poveznicu da postavite novu lozinku. Vrijedi jedan sat.\n${url}`,
      }),
    });
  },
};
