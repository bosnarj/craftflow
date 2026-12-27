import { createFileRoute, Link } from "@tanstack/react-router";
import { MarketingHeader } from "@/components/chrome";
import { useLocale } from "@/lib/craftflow/locale";

export const Route = createFileRoute("/terms")({ component: Terms });

function Terms() {
  const { locale } = useLocale();
  const de = locale === "de";
  return (
    <div className="min-h-screen bg-paper">
      <MarketingHeader />
      <article className="mx-auto grid max-w-2xl gap-4 px-4 py-10 text-sm leading-6">
        <h1 className="font-serif text-4xl">{de ? "Uvjeti" : "Terms"}</h1>
        <p>
          {de
            ? "CraftFlow daje softver. Obrt ostaje odgovoran za ponude, termine, cijene i izvedbu radova. Zahtjev nije posao dok ga obrt ne potvrdi ili dok za tu uslugu nije uključena brza rezervacija."
            : "CraftFlow provides the software. The business remains responsible for quotes, appointments, prices, and the work itself. A request is not a job until the business confirms it, or instant booking is switched on for that specific service."}
        </p>
        <p>
          {de
            ? "Cijene na stranici su početne, ako ih obrt navede. Pretplata slijedi odabrani plan. Bez povezanog plaćanja istekla proba ostaje na ograničenjima Starter plana."
            : "Prices on a public page are starting prices when the business provides them. Subscription limits follow the active plan. Without a connected payment provider, an expired trial falls back to Starter limits."}
        </p>
        <Link to="/" className="font-semibold text-accent">
          CraftFlow
        </Link>
      </article>
    </div>
  );
}
