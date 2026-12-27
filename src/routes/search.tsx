import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { searchPros } from "@/lib/craftflow/api";
import { CATEGORIES } from "@/lib/craftflow/format";
import { categoryLabel } from "@/lib/craftflow/labels";
import { PLACES, findPlace } from "@/lib/craftflow/places";
import { useLocale } from "@/lib/craftflow/locale";
import { MarketingHeader } from "@/components/chrome";
import { HrMap } from "@/components/hr-map";
import { ProCard } from "@/components/pro-card";

type Search = {
  q?: string;
  where?: string;
  category?: string;
  sort?: string;
  page?: number;
  verified?: "1";
  instant?: "1";
  remote?: "1";
  rating?: string;
  radius?: number;
};

export const Route = createFileRoute("/search")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    q: typeof search.q === "string" && search.q ? search.q : undefined,
    where: typeof search.where === "string" && search.where ? search.where : undefined,
    category: typeof search.category === "string" && search.category ? search.category : undefined,
    sort: typeof search.sort === "string" ? search.sort : "recommended",
    page: Math.max(1, Number(search.page ?? 1) || 1),
    verified: search.verified === "1" || search.verified === true ? "1" : undefined,
    instant: search.instant === "1" || search.instant === true ? "1" : undefined,
    remote: search.remote === "1" || search.remote === true ? "1" : undefined,
    rating: typeof search.rating === "string" && search.rating ? search.rating : undefined,
    radius:
      search.radius == null || search.radius === ""
        ? undefined
        : Math.max(5, Math.min(150, Number(search.radius) || 50)),
  }),
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) =>
    searchPros({
      data: {
        q: deps.q,
        where: deps.where,
        category: deps.category,
        sort: deps.sort,
        page: deps.page,
        verified: deps.verified === "1",
        instant: deps.instant === "1",
        remote: deps.remote === "1",
        minRating: Number(deps.rating || 0),
        radiusKm: deps.radius,
      },
    }),
  component: SearchPage,
});

function SearchPage() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { locale } = useLocale();
  const de = locale === "de";
  const place = findPlace(search.where);
  const [picked, setPicked] = useState(place?.id ?? "");
  const [radius, setRadius] = useState(search.radius ?? 50);
  function href(patch: Partial<Search>): Search {
    return { ...search, page: 1, ...patch };
  }
  function apply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void navigate({
      to: "/search",
      search: {
        q: String(form.get("q") || "") || undefined,
        where: PLACES.find((item) => item.id === picked)?.name || String(form.get("where") || "") || undefined,
        category: String(form.get("category") || "") || undefined,
        sort: String(form.get("sort") || "nearest"),
        page: 1,
        verified: form.get("verified") ? "1" : undefined,
        instant: form.get("instant") ? "1" : undefined,
        remote: form.get("remote") ? "1" : undefined,
        rating: String(form.get("rating") || "") || undefined,
        radius,
      },
    });
  }
  return (
    <div className="min-h-screen bg-paper">
      <MarketingHeader />
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6">
        <section className="grid gap-4 rounded-3xl border border-line bg-surface p-4 lg:grid-cols-[280px_1fr]">
          <HrMap
            placeId={picked || place?.id}
            radiusKm={radius}
            pins={data.items.flatMap((pro) => (pro.lat != null && pro.lng != null ? [{ id: pro.slug, name: pro.name, lat: pro.lat, lng: pro.lng }] : []))}
            onPick={setPicked}
          />
          <div>
            <h1 className="font-serif text-4xl">{de ? "Majstori u blizini" : "Nearby professionals"}</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-ink-soft">
              {de
                ? "Odaberite mjesto na karti Hrvatske i radijus. Majstor iz Zagreba s pokrićem od 50 km pojavljuje se i ako ste 6 ili 7 km dalje."
                : "Pick a place on the Croatia map and a radius. A Zagreb pro who covers 50 km still shows up when you are 6 or 7 km away."}
            </p>
            <p className="mt-2 text-sm text-ink-soft">{data.total}</p>
          </div>
        </section>
        <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <form className="grid h-fit gap-3 rounded-2xl border border-line bg-surface p-4" onSubmit={apply}>
          <label className="grid gap-1 text-sm font-semibold">
            {de ? "Usluga" : "Service"}
            <input name="q" defaultValue={search.q ?? ""} className="min-h-11 rounded-xl border border-line px-3 font-normal" />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            {de ? "Mjesto" : "Place"}
            <select value={picked} onChange={(event) => setPicked(event.target.value)} className="min-h-11 rounded-xl border border-line px-3 font-normal">
              <option value="">{de ? "Cijela Hrvatska" : "All of Croatia"}</option>
              {PLACES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            {de ? `Radijus: ${radius} km` : `Radius: ${radius} km`}
            <input type="range" min={5} max={100} step={5} value={radius} onChange={(event) => setRadius(Number(event.target.value))} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            {de ? "Kategorija" : "Category"}
            <select name="category" defaultValue={search.category ?? ""} className="min-h-11 rounded-xl border border-line px-3 font-normal">
              <option value="">{de ? "Sve" : "All"}</option>
              {CATEGORIES.map((id) => <option key={id} value={id}>{categoryLabel(locale, id)}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            {de ? "Sortiranje" : "Sort"}
            <select name="sort" defaultValue={search.sort ?? "recommended"} className="min-h-11 rounded-xl border border-line px-3 font-normal">
              <option value="recommended">{de ? "Preporučeno" : "Recommended"}</option>
              <option value="rating">{de ? "Najbolje ocijenjeni" : "Highest rated"}</option>
              <option value="reviews">{de ? "Najviše recenzija" : "Most reviewed"}</option>
              <option value="nearest">{de ? "Najbliži grad" : "Nearest city"}</option>
              <option value="newest">{de ? "Najnoviji" : "Recently added"}</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            {de ? "Minimalna ocjena" : "Minimum rating"}
            <select name="rating" defaultValue={search.rating ?? ""} className="min-h-11 rounded-xl border border-line px-3 font-normal">
              <option value="">{de ? "Sve" : "Any"}</option>
              <option value="4">4+</option>
              <option value="3">3+</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="verified" value="1" defaultChecked={search.verified === "1"} />{de ? "Provjereni" : "Verified"}</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="instant" value="1" defaultChecked={search.instant === "1"} />{de ? "Brza rezervacija" : "Instant booking"}</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="remote" value="1" defaultChecked={search.remote === "1"} />{de ? "Procjena na daljinu" : "Remote assessment"}</label>
          <button type="submit" className="min-h-11 rounded-xl bg-accent text-sm font-semibold text-accent-ink">{de ? "Primijeni" : "Apply"}</button>
        </form>
        <section>
          <h1 className="font-serif text-4xl">{de ? "Majstori" : "Professionals"}</h1>
          <p className="mt-1 text-sm text-ink-soft">{data.total}</p>
          {data.items.length === 0 ? (
            <p className="mt-6 text-sm leading-6 text-ink-soft">
              {de ? "Nema profila za ovu pretragu. Objavljeni profili dolaze samo iz registriranih partnera." : "No profiles match. Listings come only from registered partners."}
            </p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {data.items.map((pro) => <ProCard key={pro.slug} pro={pro} />)}
            </div>
          )}
          <div className="mt-6 flex gap-2">
            {data.page > 1 ? (
              <Link to="/search" search={href({ page: data.page - 1 })} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-semibold">{de ? "Natrag" : "Previous"}</Link>
            ) : null}
            {data.page < data.pages ? (
              <Link to="/search" search={href({ page: data.page + 1 })} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-semibold">{de ? "Dalje" : "Next"}</Link>
            ) : null}
          </div>
        </section>
        </div>
      </main>
    </div>
  );
}
