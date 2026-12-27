import { Link } from "@tanstack/react-router";
import { BadgeCheck, MapPin, Star } from "lucide-react";
import type { ProCard as Pro } from "@/lib/craftflow/server/marketplace.server";
import { money } from "@/lib/craftflow/format";
import { categoryLabel } from "@/lib/craftflow/labels";
import { useLocale } from "@/lib/craftflow/locale";

export function ProCard({ pro }: { pro: Pro }) {
  const { locale } = useLocale();
  const de = locale === "de";
  const place = pro.city || pro.area;
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
      <div className="relative h-36 bg-ink">
        {pro.previewUrl || pro.logoUrl ? (
          <img src={pro.previewUrl || pro.logoUrl || ""} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full place-items-center font-serif text-3xl text-paper">{pro.name.slice(0, 1)}</div>
        )}
        {pro.verified ? (
          <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-surface px-2 py-1 text-xs font-semibold text-good">
            <BadgeCheck className="size-3.5" /> {de ? "Provjereno" : "Verified"}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs font-semibold tracking-wide text-ink-soft uppercase">{categoryLabel(locale, pro.category)}</p>
        <h3 className="font-serif text-2xl leading-tight">{pro.name}</h3>
        {place ? (
          <p className="inline-flex items-center gap-1 text-sm text-ink-soft">
            <MapPin className="size-4" /> {place}
            {pro.distanceKm != null ? ` · ${pro.distanceKm} km` : ""}
            {pro.radiusKm ? ` · radijus ${pro.radiusKm} km` : ""}
          </p>
        ) : pro.distanceKm != null ? (
          <p className="text-sm font-semibold text-accent">{pro.distanceKm} km</p>
        ) : null}
        {pro.reviewCount > 0 && pro.rating != null ? (
          <p className="inline-flex items-center gap-1 text-sm">
            <Star className="size-4 fill-warn text-warn" /> {pro.rating.toFixed(1)} · {pro.reviewCount}
          </p>
        ) : (
          <p className="text-sm text-ink-soft">{de ? "Još nema recenzija" : "No reviews yet"}</p>
        )}
        <p className="line-clamp-3 text-sm leading-6 text-ink-soft">{pro.headline || pro.description}</p>
        <p className="text-sm font-medium">
          {pro.fromPrice != null ? `${de ? "od" : "from"} ${money(pro.fromPrice, "EUR", locale)}` : de ? "Cijena na upit" : "Price on request"}
          {pro.instant ? ` · ${de ? "brza rezervacija" : "instant booking"}` : ""}
        </p>
        <Link
          to="/majstor/$slug"
          params={{ slug: pro.slug }}
          search={{ book: undefined, service: undefined }}
          className="mt-auto inline-flex min-h-11 items-center text-sm font-semibold text-accent"
        >
          {de ? "Pogledaj profil" : "View profile"}
        </Link>
      </div>
    </article>
  );
}
