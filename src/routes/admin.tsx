import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { adminGate, adminHideReview, adminOverview, adminSetBusiness, adminSetCategory, adminSetUser, claimAdmin } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { categoryLabel } from "@/lib/craftflow/labels";
import { useLocale } from "@/lib/craftflow/locale";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { MarketingHeader } from "@/components/chrome";
import { Button } from "@/components/ui";

export const Route = createFileRoute("/admin")({ component: AdminPage });

function AdminPage() {
  const { user, isPending } = useCurrentUserState();
  const { locale } = useLocale();
  const de = locale === "de";
  const [gate, setGate] = useState<{ admin: boolean; canClaim: boolean } | null>(null);
  const [data, setData] = useState<Awaited<ReturnType<typeof adminOverview>> | null>(null);

  function load() {
    adminGate().then((next) => {
      setGate(next);
      if (next.admin) adminOverview().then(setData).catch((error) => toast.error(errorText(error)));
    }).catch((error) => toast.error(errorText(error)));
  }
  useEffect(() => { if (user) load(); }, [user]);
  if (isPending) return <main className="grid min-h-screen place-items-center bg-paper text-sm">…</main>;
  if (!user) return <RedirectToSignIn to="/obrt" />;

  return (
    <div className="min-h-screen bg-paper">
      <MarketingHeader />
      <main className="mx-auto grid max-w-5xl gap-6 px-4 py-6">
        <h1 className="font-serif text-4xl">{de ? "Administracija" : "Platform admin"}</h1>
        {gate && !gate.admin ? (
          <section className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-sm leading-6">
              {gate.canClaim
                ? de
                  ? "Još nema administratora. Prvi prijavljeni korisnik može preuzeti tu ulogu. Poslije toga samo administrator dodaje ostale."
                  : "No administrator exists yet. The first signed-in person can claim it. After that, only an administrator can add others."
                : de
                  ? "Ovaj račun nije administrator platforme."
                  : "This account is not a platform administrator."}
            </p>
            {gate.canClaim ? <Button className="mt-3" onClick={() => claimAdmin().then(load).catch((error) => toast.error(errorText(error)))}>{de ? "Preuzmi admin" : "Claim admin"}</Button> : null}
          </section>
        ) : null}
        {data ? (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                [de ? "Korisnici" : "Users", data.users],
                [de ? "Obrti" : "Businesses", data.businesses],
                [de ? "Zahtjevi" : "Bookings", data.bookings],
                [de ? "Recenzije" : "Reviews", data.reviews],
              ].map(([label, value]) => (
                <article key={String(label)} className="rounded-2xl border border-line bg-surface p-4">
                  <p className="text-sm text-ink-soft">{label}</p>
                  <p className="font-serif text-3xl">{value}</p>
                </article>
              ))}
            </div>
            <section className="grid gap-3">
              <h2 className="font-semibold">{de ? "Obrti" : "Businesses"}</h2>
              {data.businessesList.map((business) => (
                <article key={business.id} className="grid gap-2 rounded-2xl border border-line bg-surface p-4 text-sm sm:grid-cols-[1fr_auto]">
                  <div>
                    <Link to="/majstor/$slug" params={{ slug: business.slug }} search={{ book: undefined, service: undefined }} className="font-semibold">{business.name}</Link>
                    <p className="text-ink-soft">{categoryLabel(locale, business.category)} · {business.city || "—"} · {business.published ? (de ? "javno" : "public") : de ? "skriveno" : "hidden"}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => adminSetBusiness({ data: { businessId: business.id, verified: !business.verified } }).then(load).catch((error) => toast.error(errorText(error)))}>{business.verified ? (de ? "Makni oznaku" : "Unverify") : de ? "Provjeri" : "Verify"}</Button>
                    <Button variant="secondary" onClick={() => adminSetBusiness({ data: { businessId: business.id, featured: !business.featured } }).then(load).catch((error) => toast.error(errorText(error)))}>{business.featured ? (de ? "Makni istaknuto" : "Unfeature") : de ? "Istakni" : "Feature"}</Button>
                    <Button variant="danger" onClick={() => adminSetBusiness({ data: { businessId: business.id, suspended: !business.suspended } }).then(load).catch((error) => toast.error(errorText(error)))}>{business.suspended ? (de ? "Vrati" : "Restore") : de ? "Suspendiraj" : "Suspend"}</Button>
                  </div>
                </article>
              ))}
            </section>
            <section className="grid gap-2">
              <h2 className="font-semibold">{de ? "Korisnici" : "Users"}</h2>
              {data.people.map((person) => (
                <div key={person.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-sm">
                  <span>{person.name} · {person.email}</span>
                  <Button variant="secondary" onClick={() => adminSetUser({ data: { id: person.id, suspended: !person.suspended } }).then(load).catch((error) => toast.error(errorText(error)))}>
                    {person.suspended ? (de ? "Odblokiraj" : "Unsuspend") : de ? "Suspendiraj" : "Suspend"}
                  </Button>
                </div>
              ))}
            </section>
            <section className="grid gap-2">
              <h2 className="font-semibold">{de ? "Kategorije" : "Categories"}</h2>
              {data.categories.map((category) => (
                <label key={category.id} className="flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3 text-sm">
                  {categoryLabel(locale, category.id)}
                  <input type="checkbox" checked={category.active} onChange={(event) => adminSetCategory({ data: { id: category.id, active: event.target.checked } }).then(load).catch((error) => toast.error(errorText(error)))} />
                </label>
              ))}
            </section>
            <section className="grid gap-2">
              <h2 className="font-semibold">{de ? "Prijavljene recenzije" : "Reported reviews"}</h2>
              {data.reported.length === 0 ? <p className="text-sm text-ink-soft">{de ? "Nema prijava." : "No reports."}</p> : null}
              {data.reported.map((review) => (
                <article key={review.id} className="rounded-2xl border border-line bg-surface p-4 text-sm">
                  <p>{review.body}</p>
                  <p className="mt-1 text-ink-soft">{review.reason}</p>
                  <Button className="mt-2" variant="danger" onClick={() => adminHideReview({ data: { id: review.id } }).then(load).catch((error) => toast.error(errorText(error)))}>{de ? "Sakrij" : "Hide review"}</Button>
                </article>
              ))}
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
