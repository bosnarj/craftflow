import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Droplets,
  Fan,
  Hammer,
  HardHat,
  Home,
  Paintbrush,
  Sparkles,
  Square,
  Wrench,
  Zap,
} from "lucide-react";
import { getHome } from "@/lib/craftflow/api";
import { CATEGORIES } from "@/lib/craftflow/format";
import { categoryLabel } from "@/lib/craftflow/labels";
import { PLACES } from "@/lib/craftflow/places";
import { useLocale } from "@/lib/craftflow/locale";
import { MarketingHeader } from "@/components/chrome";
import { HrMap } from "@/components/hr-map";
import { ProCard } from "@/components/pro-card";

export const Route = createFileRoute("/")({
  loader: () => getHome(),
  head: () => ({
    meta: [
      { title: "CraftFlow — Pronađite pravog majstora" },
      { name: "description", content: "Pronađite lokalne majstore. Usporedite profile, pogledajte radove i pošaljite zahtjev s fotografijama." },
    ],
  }),
  component: HomePage,
});

const ICONS = {
  electrician: Zap,
  plumber: Droplets,
  tiler: Square,
  painter: Paintbrush,
  carpenter: Hammer,
  hvac: Fan,
  roofer: Home,
  construction: HardHat,
  handyman: Wrench,
  cleaning: Sparkles,
} as const;

function HomePage() {
  const data = Route.useLoaderData();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const [category, setCategory] = useState("");
  const [where, setWhere] = useState("zagreb");
  const [radius, setRadius] = useState(50);

  function search(event: React.FormEvent) {
    event.preventDefault();
    const place = PLACES.find((item) => item.id === where);
    void navigate({
      to: "/search",
      search: {
        q: undefined,
        where: place?.name,
        category: category || undefined,
        sort: "nearest",
        page: 1,
        verified: undefined,
        instant: undefined,
        remote: undefined,
        rating: undefined,
        radius,
      },
    });
  }

  return (
    <div className="min-h-screen bg-paper">
      <MarketingHeader />
      <main>
        <section className="relative mx-auto max-w-6xl px-4 py-8">
          <div className="relative overflow-hidden rounded-3xl border border-line bg-ink shadow-card">
            <img src="/hero.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
            <div className="relative grid gap-6 bg-ink/55 px-5 py-10 text-paper sm:px-10 sm:py-14">
              <p className="text-xs font-semibold tracking-[0.16em] text-accent-ink uppercase">
                Jedna platforma za lokalne majstore
              </p>
              <h1 className="max-w-2xl font-serif text-4xl leading-[1.05] sm:text-6xl">
                Pronađite pravog majstora za sljedeći posao.
              </h1>
              <p className="max-w-xl text-sm leading-6 text-paper/90">
                Jedan upit ide majstorima te struke u vašem krugu. Oni se javljaju s cijenom, a vi birate. Možete i sami pretražiti profile i recenzije. Ništa nije dogovoreno dok ne odaberete ponudu.
              </p>
              <form onSubmit={search} className="grid gap-3 rounded-2xl bg-surface p-3 text-ink">
                <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <label className="grid gap-1 text-xs font-semibold text-ink-soft">
                    Koja usluga?
                    <select
                      value={category}
                      onChange={(event) => setCategory(event.target.value)}
                      className="min-h-11 rounded-xl border border-line bg-surface px-3 text-sm font-normal text-ink"
                    >
                      <option value="">Odaberite uslugu</option>
                      {CATEGORIES.map((id) => (
                        <option key={id} value={id}>
                          {categoryLabel(locale, id)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1 text-xs font-semibold text-ink-soft">
                    Gdje u Hrvatskoj?
                    <select
                      value={where}
                      onChange={(event) => setWhere(event.target.value)}
                      className="min-h-11 rounded-xl border border-line bg-surface px-3 text-sm font-normal text-ink"
                    >
                      {PLACES.map((place) => (
                        <option key={place.id} value={place.id}>{place.name}</option>
                      ))}
                    </select>
                  </label>
                  <div className="flex flex-wrap gap-2 self-end">
                    <button type="submit" className="min-h-11 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink">
                      Traži
                    </button>
                    <button
                      type="button"
                      className="min-h-11 rounded-xl border border-line bg-paper px-5 text-sm font-semibold"
                      onClick={() => {
                        const place = PLACES.find((item) => item.id === where);
                        void navigate({ to: "/upit", search: { category: category || undefined, place: place?.id, radius } });
                      }}
                    >
                      Pošalji upit
                    </button>
                  </div>
                </div>
                <label className="grid gap-1 text-xs font-semibold text-ink-soft">
                  Radijus: {radius} km
                  <input type="range" min={5} max={100} step={5} value={radius} onChange={(event) => setRadius(Number(event.target.value))} />
                </label>
                <HrMap placeId={where} radiusKm={radius} onPick={setWhere} />
                <p className="text-xs leading-5 text-ink-soft">
                  Karta je samo Hrvatska. Ako je radijus {radius} km, majstor 6 ili 7 km dalje i dalje ulazi u krug. Firme se same prijavljuju. CraftFlow ih ne traži i ne unosi umjesto njih.{" "}
                  <Link to="/cijene" className="font-semibold text-ink">Orijentacijske cijene</Link>
                </p>
              </form>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-6">
          <h2 className="font-serif text-3xl">Kategorije</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {data.categories.map((category) => {
              const Icon = ICONS[category.id as keyof typeof ICONS] ?? Wrench;
              return (
                <Link
                  key={category.id}
                  to="/search"
                  search={{ q: undefined, where: undefined, category: category.id, sort: "recommended", page: 1, verified: undefined, instant: undefined, remote: undefined, rating: undefined, radius: undefined }}
                  className="rounded-2xl border border-line bg-surface p-4 shadow-card"
                >
                  <Icon className="size-5 text-accent" />
                  <p className="mt-3 font-semibold">{categoryLabel(locale, category.id)}</p>
                  <p className="text-sm text-ink-soft">{category.count}</p>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-8">
          <h2 className="font-serif text-3xl">Istaknuti majstori</h2>
          {data.featured.length === 0 ? (
            <p className="mt-3 max-w-xl text-sm leading-6 text-ink-soft">
              Ovdje se pojavljuju samo profili koje administrator istakne. Nema izmišljenih firmi.
            </p>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {data.featured.map((pro) => <ProCard key={pro.slug} pro={pro} />)}
            </div>
          )}
        </section>

        <section className="mx-auto max-w-6xl px-4 py-4">
          <h2 className="font-serif text-3xl">Nedavno dodani</h2>
          {data.recent.length === 0 ? (
            <p className="mt-3 text-sm text-ink-soft">
              Još nema objavljenih profila.{" "}
              <Link to="/obrt" className="font-semibold text-accent">Otvorite poslovni račun</Link>
            </p>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {data.recent.map((pro) => <ProCard key={pro.slug} pro={pro} />)}
            </div>
          )}
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-4 py-10 md:grid-cols-3">
          {[
            ["1", "Jedan upit", "Opišete posao, mjesto i radijus. Isti opis ide svim objavljenim majstorima te struke koji pokrivaju krug. Besplatno je i račun nije obavezan."],
            ["2", "Oni odgovaraju", "Majstor sam odluči hoće li dati cijenu ili preskočiti. Vi usporedite ponude i možete pitati još nešto prije odabira."],
            ["3", "Vi birate", "Zahtjev nastaje tek kad odaberete ponudu. Profil se otvara kad se firma sama registrira. Administrator ga može označiti kao provjeren."],
          ].map(([n, title, body]) => (
            <article key={n} className="rounded-2xl border border-line bg-surface p-5 shadow-card">
              <p className="font-serif text-3xl text-accent">{n}</p>
              <h2 className="mt-2 text-lg font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-ink-soft">{body}</p>
            </article>
          ))}
        </section>

        {data.popular.length > 0 ? (
          <section className="mx-auto max-w-6xl px-4 pb-6">
            <h2 className="font-serif text-3xl">Česte usluge</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {data.popular.map((service) => (
                <Link key={service.name} to="/search" search={{ q: service.name, where: undefined, category: undefined, sort: "recommended", page: 1, verified: undefined, instant: undefined, remote: undefined, rating: undefined, radius: undefined }} className="rounded-full border border-line bg-surface px-3 py-2 text-sm">
                  {service.name} · {service.count}
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {data.quotes.length > 0 ? (
          <section className="mx-auto max-w-6xl px-4 py-8">
            <h2 className="font-serif text-3xl">Recenzije kupaca</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {data.quotes.map((quote) => (
                <blockquote key={quote.id} className="rounded-2xl border border-line bg-surface p-5">
                  <p className="text-sm leading-6">“{quote.body}”</p>
                  <footer className="mt-3 text-sm text-ink-soft">{quote.name} · {quote.business} · {quote.rating}/5</footer>
                </blockquote>
              ))}
            </div>
          </section>
        ) : null}

        <section className="mx-auto max-w-6xl px-4 py-10">
          <div className="rounded-3xl border border-line bg-ink px-6 py-8 text-paper">
            <h2 className="font-serif text-4xl">Više kupaca. Rast firme.</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-paper/80">
              Firme se same registriraju. Besplatan profil, upiti iz vašeg radijusa i kalendar. Vi birate koje poslove uzimate. Provjeru profila radi administrator, ne automatski uvoz.
            </p>
            <Link to="/obrt" className="mt-5 inline-flex min-h-12 items-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink">
              Otvorite poslovni račun
            </Link>
          </div>
        </section>
      </main>
      <footer className="border-t border-line px-4 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-sm text-ink-soft">
          <span>CraftFlow</span>
          <div className="flex flex-wrap gap-4">
            <Link to="/upit" search={{ category: undefined, place: undefined, radius: undefined }}>Upit</Link>
            <Link to="/cijene">Cijene</Link>
            <Link to="/obrt">Poslovni račun</Link>
            <Link to="/korisnik">Prijava</Link>
            <Link to="/search" search={{ q: undefined, where: undefined, category: undefined, sort: "recommended", page: 1, verified: undefined, instant: undefined, remote: undefined, rating: undefined, radius: undefined }}>Pretraga</Link>
            <Link to="/privacy">Privatnost</Link>
            <Link to="/terms">Uvjeti</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
