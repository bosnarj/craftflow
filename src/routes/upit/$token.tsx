import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { MarketingHeader } from "@/components/chrome";
import { acceptOffer, getInquiry, sendInquiryMessage } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { money } from "@/lib/craftflow/format";
import { categoryLabel } from "@/lib/craftflow/labels";
import { useLocale } from "@/lib/craftflow/locale";

export const Route = createFileRoute("/upit/$token")({
  component: InquiryStatus,
});

function InquiryStatus() {
  const { token } = Route.useParams();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const [data, setData] = useState<Awaited<ReturnType<typeof getInquiry>> | null | undefined>(undefined);
  const [busy, setBusy] = useState("");
  const [draft, setDraft] = useState<Record<string, string>>({});

  function load() {
    getInquiry({ data: { token } }).then(setData).catch((error) => toast.error(errorText(error)));
  }
  useEffect(load, [token]);

  if (data === undefined) return <main className="grid min-h-screen place-items-center bg-paper text-sm text-ink-soft">Učitavanje…</main>;
  if (!data) {
    return (
      <div className="min-h-screen bg-paper">
        <MarketingHeader />
        <main className="mx-auto max-w-3xl px-4 py-10 text-sm">Upit nije pronađen.</main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper">
      <MarketingHeader />
      <main className="mx-auto grid max-w-3xl gap-4 px-4 py-8">
        <p className="text-xs font-semibold tracking-[0.14em] text-accent uppercase">{categoryLabel(locale, data.category)} · {data.place} · {data.radiusKm} km</p>
        <h1 className="font-serif text-4xl">{data.title}</h1>
        <p className="text-sm leading-6 text-ink-soft">{data.description}</p>
        {data.details ? <p className="whitespace-pre-wrap text-sm leading-6">{data.details}</p> : null}
        {data.whenText ? <p className="text-sm">Kad: {data.whenText}</p> : null}
        {data.photos.length ? (
          <div className="grid grid-cols-3 gap-2">
            {data.photos.map((photo) => <img key={photo.id} src={photo.url} alt="" className="h-28 w-full rounded-xl object-cover" />)}
          </div>
        ) : null}
        <p className="text-sm text-ink-soft">
          {data.status === "chosen" ? "Odabrali ste ponudu." : data.waiting ? `${data.waiting} majstora još gleda upit.` : "Nema novih odgovora."}
          {" "}Spremite ovu stranicu.
        </p>
        <div className="grid gap-3">
          {data.offers.length === 0 ? <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-ink-soft">Još nema ponuda. Majstori se javljaju sami, kad im posao odgovara.</p> : null}
          {data.offers.map((offer) => (
            <article key={offer.id} className="rounded-2xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link to="/majstor/$slug" params={{ slug: offer.slug }} search={{ book: undefined, service: undefined }} className="font-semibold">{offer.name}</Link>
                  <p className="text-sm text-ink-soft">{offer.city}{offer.verified ? " · provjereno" : ""}</p>
                </div>
                <p className="font-serif text-2xl">{offer.priceCents ? money(offer.priceCents, "EUR", locale) : "Cijena na upit"}</p>
              </div>
              <p className="mt-2 text-sm leading-6">{offer.message}</p>
              {offer.startText ? <p className="mt-1 text-sm text-ink-soft">Mogu početi: {offer.startText}</p> : null}
              {offer.messages.length ? (
                <ul className="mt-3 grid gap-2">
                  {offer.messages.map((item) => (
                    <li key={item.id} className="rounded-xl bg-paper px-3 py-2 text-sm">
                      <span className="font-semibold">{item.from === "customer" ? "Vi" : offer.name}. </span>
                      {item.body}
                    </li>
                  ))}
                </ul>
              ) : null}
              {offer.status === "offered" || offer.status === "accepted" ? (
                <form
                  className="mt-3 flex gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const body = (draft[offer.id] ?? "").trim();
                    if (body.length < 2) return;
                    setBusy(offer.id);
                    sendInquiryMessage({ data: { token, offerId: offer.id, body } })
                      .then(() => {
                        setDraft({ ...draft, [offer.id]: "" });
                        load();
                      })
                      .catch((error) => toast.error(errorText(error)))
                      .finally(() => setBusy(""));
                  }}
                >
                  <input
                    value={draft[offer.id] ?? ""}
                    onChange={(event) => setDraft({ ...draft, [offer.id]: event.target.value })}
                    placeholder="Pitajte prije odabira"
                    className="min-h-11 flex-1 rounded-xl border border-line px-3 text-sm"
                  />
                  <button type="submit" className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold" disabled={busy === offer.id}>Pošalji</button>
                </form>
              ) : null}
              {offer.status === "offered" && data.status === "open" ? (
                <button
                  type="button"
                  className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink"
                  disabled={busy === offer.id}
                  onClick={() => {
                    setBusy(offer.id);
                    acceptOffer({ data: { token, offerId: offer.id } })
                      .then((result) => navigate({ to: "/c/$token", params: { token: result.token }, search: { welcome: undefined } }))
                      .catch((error) => toast.error(errorText(error)))
                      .finally(() => setBusy(""));
                  }}
                >
                  Odaberi ovu ponudu
                </button>
              ) : null}
              {offer.status === "accepted" ? <p className="mt-2 text-sm font-semibold text-good">Odabrano</p> : null}
              {offer.status === "lost" ? <p className="mt-2 text-sm text-ink-soft">Nije odabrano</p> : null}
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
