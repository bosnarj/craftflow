import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MarketingHeader } from "@/components/chrome";
import { CATEGORIES } from "@/lib/craftflow/format";
import { categoryLabel } from "@/lib/craftflow/labels";
import { useLocale } from "@/lib/craftflow/locale";
import { PRICE_GUIDE } from "@/lib/craftflow/prices";

export const Route = createFileRoute("/cijene")({
  head: () => ({
    meta: [
      { title: "Orijentacijske cijene · CraftFlow" },
      { name: "description", content: "Okvirne cijene radova u Hrvatskoj. Nisu ponuda. Pravu cijenu dobivate od majstora." },
    ],
  }),
  component: PricesPage,
});

function PricesPage() {
  const { locale } = useLocale();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("plumber");
  const rows = PRICE_GUIDE[category];

  return (
    <div className="min-h-screen bg-paper">
      <MarketingHeader />
      <main className="mx-auto grid max-w-3xl gap-5 px-4 py-8">
        <div>
          <h1 className="font-serif text-4xl">Orijentacijske cijene</h1>
          <p className="mt-2 text-sm leading-6 text-ink-soft">
            Okvir za Hrvatsku, uglavnom samo rad. Materijal, kat i hitnost mijenjaju iznos. Ovo nije ponuda i nije preuzeto s druge stranice. Pravu cijenu dobivate kad majstori odgovore na upit.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setCategory(id)}
              className={id === category ? "min-h-11 rounded-full bg-ink px-3 text-sm font-semibold text-paper" : "min-h-11 rounded-full border border-line bg-surface px-3 text-sm"}
            >
              {categoryLabel(locale, id)}
            </button>
          ))}
        </div>
        <ul className="grid gap-2">
          {rows.map((row) => (
            <li key={row.job} className="flex items-baseline justify-between gap-4 rounded-2xl border border-line bg-surface px-4 py-3">
              <span className="text-sm">{row.job}</span>
              <span className="shrink-0 font-semibold">{row.range}</span>
            </li>
          ))}
        </ul>
        <Link
          to="/upit"
          search={{ category, place: undefined, radius: undefined }}
          className="inline-flex min-h-12 w-fit items-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink"
        >
          Pošalji upit za ovu struku
        </Link>
      </main>
    </div>
  );
}
