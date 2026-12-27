import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { billing, cancelSubscription, startCheckout } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { money } from "@/lib/craftflow/format";
import { useLocale } from "@/lib/craftflow/locale";
import { PLAN_IDS } from "@/lib/craftflow/plans";
import { Button } from "@/components/ui";

export const Route = createFileRoute("/app/subscription")({ component: SubscriptionPage });

const copy = {
  free: { en: "Profile, 3 projects, 8 requests a month, photos.", de: "Profil, 3 projekta, 8 zahtjeva mjesečno, fotografije." },
  professional: { en: "Unlimited requests, video, calendar export, analytics.", de: "Neograničeni zahtjevi, video, kalendar, analitika." },
  business: { en: "Team, assignment, sources, higher limits.", de: "Tim, dodjela, izvori, veći limiti." },
};

function SubscriptionPage() {
  const { locale } = useLocale();
  const de = locale === "de";
  const [info, setInfo] = useState<Awaited<ReturnType<typeof billing>> | null>(null);
  function load() { billing().then(setInfo).catch((error) => toast.error(errorText(error))); }
  useEffect(() => { load(); }, []);
  if (!info?.entitlements) return <p className="text-sm text-ink-soft">{de ? "Učitavanje…" : "Loading…"}</p>;
  const entitlements = info.entitlements;
  return (
    <div className="grid gap-4">
      <h1 className="font-serif text-4xl">{de ? "Pretplata" : "Subscription"}</h1>
      <p className="text-sm text-ink-soft">
        {de ? "Aktivno" : "Effective"}: {entitlements.plan} · {entitlements.status} · {info.requestsThisMonth}
        {entitlements.requestsPerMonth ? `/${entitlements.requestsPerMonth}` : ""} {de ? "zahtjeva" : "requests"}
      </p>
      <div className="grid gap-3 lg:grid-cols-3">
        {PLAN_IDS.map((plan) => (
          <article key={plan} className={`rounded-2xl border p-4 ${entitlements.plan === plan ? "border-accent bg-accent-soft" : "border-line bg-surface"}`}>
            <h2 className="font-semibold capitalize">{plan}</h2>
            <p className="mt-1 font-serif text-3xl">{money(plan === "free" ? 0 : plan === "professional" ? 3900 : 6900, "EUR", locale)}</p>
            <p className="mt-2 text-sm leading-6">{de ? copy[plan].de : copy[plan].en}</p>
            <Button className="mt-3" variant="secondary" onClick={() => startCheckout({ data: { plan } }).then((result) => {
              if (result.url) window.location.href = result.url;
              else if (result.activated) toast.success(de ? "Plan je ažuriran." : "Plan updated.");
              else toast.message(de ? "Stripe nije spojen. Ništa nije označeno kao plaćeno." : "Stripe is not connected. Nothing is marked paid.");
              load();
            }).catch((error) => toast.error(errorText(error)))}>
              {de ? "Odaberi plan" : "Choose plan"}
            </Button>
          </article>
        ))}
      </div>
      <Button variant="ghost" onClick={() => cancelSubscription().then(setInfo).catch((error) => toast.error(errorText(error)))}>
        {de ? "Otkaži pretplatu ili probu" : "Cancel subscription or trial"}
      </Button>
      <div className="grid gap-1 text-sm">
        {info.events.map((event, index) => <p key={index}>{event.createdAt?.slice(0, 10)} · {event.kind} · {event.detail}</p>)}
      </div>
    </div>
  );
}
