import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { customerHome, toggleFavorite } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { statusLabel } from "@/lib/craftflow/labels";
import { useLocale } from "@/lib/craftflow/locale";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { MarketingHeader } from "@/components/chrome";
import { ProCard } from "@/components/pro-card";

export const Route = createFileRoute("/account")({ component: AccountPage });

function AccountPage() {
  const { user, isPending } = useCurrentUserState();
  const { locale } = useLocale();
  const de = locale === "de";
  const [data, setData] = useState<Awaited<ReturnType<typeof customerHome>> | null>(null);
  useEffect(() => {
    if (!user) return;
    customerHome().then(setData).catch((error) => toast.error(errorText(error)));
  }, [user]);
  if (isPending) return <main className="grid min-h-screen place-items-center bg-paper text-sm text-ink-soft">{de ? "Učitavanje…" : "Loading…"}</main>;
  if (!user) return <RedirectToSignIn to="/korisnik" />;
  return (
    <div className="min-h-screen bg-paper">
      <MarketingHeader />
      <main className="mx-auto grid max-w-5xl gap-6 px-4 py-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-serif text-4xl">{de ? "Moj račun" : "My account"}</h1>
            <p className="text-sm text-ink-soft">{data?.email}</p>
          </div>
          {data?.partner ? <Link to="/app" className="inline-flex min-h-11 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink">{de ? "Panel partnera" : "Partner dashboard"}</Link> : null}
        </div>
        <section>
          <h2 className="font-semibold">{de ? "Upiti s više ponuda" : "Open inquiries"}</h2>
          {data && data.inquiries.length === 0 ? <p className="mt-2 text-sm text-ink-soft">Još nema takvih upita na ovom računu.</p> : null}
          <div className="mt-3 grid gap-2">
            {data?.inquiries.map((inquiry) => (
              <Link key={inquiry.token} to="/upit/$token" params={{ token: inquiry.token }} className="rounded-2xl border border-line bg-surface p-4">
                <p className="font-semibold">{inquiry.title}</p>
                <p className="text-sm text-ink-soft">{inquiry.place} · {inquiry.offers} ponuda · {inquiry.status === "chosen" ? "odabrano" : "otvoreno"}</p>
              </Link>
            ))}
          </div>
        </section>
        <section>
          <h2 className="font-semibold">{de ? "Moji zahtjevi" : "My requests"}</h2>
          {data && data.requests.length === 0 ? <p className="mt-2 text-sm text-ink-soft">{de ? "Još nema zahtjeva na ovom emailu." : "No requests on this email yet."}</p> : null}
          <div className="mt-3 grid gap-2">
            {data?.requests.map((request) => (
              <Link key={request.id} to="/c/$token" params={{ token: request.token }} search={{ welcome: undefined }} className="rounded-2xl border border-line bg-surface p-4">
                <p className="font-semibold">{request.title}</p>
                <p className="text-sm text-ink-soft">{request.business} · {request.reference} · {statusLabel(locale, request.status)}</p>
              </Link>
            ))}
          </div>
        </section>
        <section>
          <h2 className="font-semibold">{de ? "Spremljeni majstori" : "Saved professionals"}</h2>
          {data && data.saved.length === 0 ? <p className="mt-2 text-sm text-ink-soft">{de ? "Srce na profilu sprema majstora ovdje." : "Save a profile from its page."}</p> : null}
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {data?.saved.map((pro) => (
              <div key={pro.slug} className="grid gap-2">
                <ProCard pro={pro} />
                <button type="button" className="text-left text-sm font-semibold text-bad" onClick={() => toggleFavorite({ data: { slug: pro.slug } }).then(() => customerHome().then(setData)).catch((error) => toast.error(errorText(error)))}>
                  {de ? "Ukloni" : "Remove"}
                </button>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
