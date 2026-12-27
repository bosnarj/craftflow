import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { BadgeCheck, MapPin, Phone, Star } from "lucide-react";
import { toast } from "sonner";
import type { getPublicProfile } from "@/lib/craftflow/api";
import { profileQr, toggleFavorite } from "@/lib/craftflow/api";
import { money, weekdayLabel } from "@/lib/craftflow/format";
import { categoryLabel } from "@/lib/craftflow/labels";
import { useLocale } from "@/lib/craftflow/locale";
import { errorText } from "@/lib/craftflow/errors";
import { Badge } from "@/components/ui";

export type PublicProfile = NonNullable<Awaited<ReturnType<typeof getPublicProfile>>>;

export function PublicSite({ profile }: { profile: PublicProfile }) {
  const { locale } = useLocale();
  const de = locale === "de";
  const [qr, setQr] = useState<string | null>(null);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "HomeAndConstructionBusiness",
    name: profile.name,
    description: profile.seoDescription,
    telephone: profile.phone ?? undefined,
    email: profile.email ?? undefined,
    address: profile.address ?? undefined,
    areaServed: profile.serviceArea ?? undefined,
    image: profile.coverUrl ?? profile.logoUrl ?? undefined,
    aggregateRating:
      profile.rating && profile.reviewCount
        ? { "@type": "AggregateRating", ratingValue: profile.rating.toFixed(1), reviewCount: profile.reviewCount }
        : undefined,
  };
  return (
    <div style={{ ["--color-accent" as string]: profile.accent }} className="bg-paper text-ink">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[1.2fr_0.8fr] lg:py-14">
        <div className="rise">
          <div className="flex items-center gap-3">
            {profile.logoUrl ? (
              <img src={profile.logoUrl} alt="" className="size-14 rounded-2xl border border-line object-cover" />
            ) : (
              <div className="grid size-14 place-items-center rounded-2xl bg-ink font-serif text-xl text-paper">
                {profile.name.slice(0, 1)}
              </div>
            )}
            <div>
              <p className="text-xs font-semibold tracking-wide text-ink-soft uppercase">
                {categoryLabel(locale, profile.category)}
              </p>
              <h1 className="font-serif text-4xl leading-tight text-ink sm:text-5xl">{profile.name}</h1>
              {profile.verified ? (
                <p className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-good">
                  <BadgeCheck className="size-4" /> {de ? "Provjereno od CraftFlowa" : "Verified by CraftFlow"}
                </p>
              ) : null}
            </div>
          </div>
          <p className="mt-5 max-w-xl text-lg leading-7 text-ink">{profile.headline}</p>
          <p className="mt-3 max-w-xl text-sm leading-6 text-ink-soft">{profile.description}</p>
          <div className="mt-4 flex flex-wrap gap-2 text-sm text-ink-soft">
            {profile.city ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4" /> {profile.city}
              </span>
            ) : null}
            {profile.serviceArea ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4" /> {profile.serviceArea}
                {profile.travelRadiusKm ? ` · ${profile.travelRadiusKm} km` : ""}
              </span>
            ) : null}
            {profile.phone ? (
              <a className="inline-flex items-center gap-1" href={`tel:${profile.phone}`}>
                <Phone className="size-4" /> {profile.phone}
              </a>
            ) : null}
            {profile.rating ? (
              <span className="inline-flex items-center gap-1">
                <Star className="size-4 fill-warn text-warn" /> {profile.rating.toFixed(1)} · {profile.reviewCount}
              </span>
            ) : null}
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/majstor/$slug"
              params={{ slug: profile.slug }}
              search={{ book: "1", service: undefined }}
              className="inline-flex min-h-12 items-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink"
            >
              {de ? "Zatraži uslugu" : "Request a service"}
            </Link>
            <button
              type="button"
              className="inline-flex min-h-12 items-center rounded-xl border border-line bg-surface px-4 text-sm font-semibold"
              onClick={() =>
                toggleFavorite({ data: { slug: profile.slug } })
                  .then((result) => toast.success(result.saved ? (de ? "Spremljeno." : "Saved.") : de ? "Uklonjeno." : "Removed."))
                  .catch(() => toast.error(de ? "Prijavite se da spremite profil." : "Sign in to save this profile."))
              }
            >
              {de ? "Spremi" : "Save"}
            </button>
            <button
              type="button"
              className="inline-flex min-h-12 items-center text-sm font-semibold text-accent"
              onClick={() => {
                const url = window.location.href;
                void navigator.clipboard.writeText(url);
                toast.success(de ? "Link je kopiran." : "Link copied.");
              }}
            >
              {de ? "Kopiraj link" : "Copy link"}
            </button>
            <a className="inline-flex min-h-12 items-center text-sm font-semibold text-accent" href={`https://wa.me/?text=${encodeURIComponent(typeof window !== "undefined" ? window.location.href : "")}`}>WhatsApp</a>
            <button type="button" className="inline-flex min-h-12 items-center text-sm font-semibold text-accent" onClick={() => profileQr({ data: { slug: profile.slug } }).then((result) => setQr(result.svg)).catch((error) => toast.error(errorText(error)))}>QR</button>
          </div>
          {qr ? <div className="mt-4 max-w-36" dangerouslySetInnerHTML={{ __html: qr }} /> : null}
        </div>
        <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
          {profile.coverUrl ? (
            <img src={profile.coverUrl} alt="" className="h-72 w-full object-cover" />
          ) : (
            <div className="grid h-72 place-items-end bg-ink p-6 text-paper">
              <p className="font-serif text-3xl">{de ? "Prvo fotografije. Zatim dolazak." : "Photos first. Then the drive."}</p>
            </div>
          )}
        </div>
      </section>

      <section id="services" className="mx-auto max-w-6xl px-4 py-8">
        <h2 className="font-serif text-3xl">{de ? "Usluge" : "Services"}</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {profile.services.map((service) => (
            <article key={service.id} className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
              {service.imageUrl ? <img src={service.imageUrl} alt="" className="h-40 w-full object-cover" /> : null}
              <div className="grid gap-2 p-5">
                <h3 className="text-lg font-semibold">{service.name}</h3>
                <p className="text-sm leading-6 text-ink-soft">{service.description}</p>
                <p className="text-sm font-medium">
                  {service.priceCents != null
                    ? `${de ? "od" : "from"} ${money(service.priceCents, profile.currency, locale)}`
                    : de
                      ? "Cijena nakon pregleda"
                      : "Price after review"}
                  {" · "}
                  {service.durationMin} {de ? "min" : "min"}
                </p>
                <Link to="/majstor/$slug" params={{ slug: profile.slug }} search={{ book: "1", service: service.id }} className="text-sm font-semibold text-accent">
                  {de ? "Zatraži ovu uslugu" : "Request this service"}
                </Link>
              </div>
            </article>
          ))}
          {profile.services.length === 0 ? (
            <p className="text-sm text-ink-soft">{de ? "Usluge će se pojaviti ovdje." : "Services will appear here."}</p>
          ) : null}
        </div>
      </section>

      <section id="work" className="mx-auto max-w-6xl px-4 py-8">
        <h2 className="font-serif text-3xl">{de ? "Radovi" : "Selected work"}</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {profile.portfolio.map((project) => (
            <article key={project.id} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
              <div className="grid grid-cols-2 gap-2">
                {project.images.slice(0, 4).map((image, index) => (
                  <figure key={index} className="overflow-hidden rounded-xl">
                    <img src={image.url} alt={image.caption || project.title} className="h-36 w-full object-cover" />
                    {image.kind !== "photo" ? (
                      <figcaption className="mt-1 text-xs text-ink-soft">
                        {image.kind === "before" ? (de ? "Prije" : "Before") : de ? "Poslije" : "After"}
                      </figcaption>
                    ) : null}
                  </figure>
                ))}
              </div>
              <h3 className="mt-3 font-semibold">{project.title}</h3>
              {project.category ? <Badge>{project.category}</Badge> : null}
              <p className="mt-2 text-sm leading-6 text-ink-soft">{project.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-2">
        <div>
          <h2 className="font-serif text-3xl">{de ? "O obrtu" : "About"}</h2>
          <p className="mt-3 text-sm leading-6 text-ink-soft">{profile.description}</p>
          {profile.years ? (
            <p className="mt-3 text-sm font-medium">
              {profile.years} {de ? "godina iskustva" : "years of experience"}
            </p>
          ) : null}
          {profile.qualifications ? <p className="mt-2 text-sm leading-6">{profile.qualifications}</p> : null}
          <ul className="mt-4 grid gap-1 text-sm text-ink-soft">
            {profile.hours.map((hour) => (
              <li key={hour.weekday} className="flex justify-between gap-4 border-b border-line py-1">
                <span>{weekdayLabel(hour.weekday, locale)}</span>
                <span>{hour.closed ? (de ? "Zatvoreno" : "Closed") : `${hour.open}–${hour.close}`}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-serif text-3xl">{de ? "Recenzije" : "Reviews"}</h2>
          <div className="mt-4 grid gap-3">
            {profile.reviews.map((review) => (
              <article key={review.id} className="rounded-2xl border border-line bg-surface p-4">
                <p className="text-sm font-semibold">
                  {review.name} · {review.rating}/5
                </p>
                <p className="mt-1 text-sm leading-6 text-ink-soft">{review.body}</p>
                {review.response ? (
                  <p className="mt-2 text-sm leading-6">
                    <span className="font-semibold">{profile.name}: </span>
                    {review.response}
                  </p>
                ) : null}
              </article>
            ))}
            {profile.reviews.length === 0 ? (
              <p className="text-sm text-ink-soft">{de ? "Još nema recenzija." : "No reviews yet."}</p>
            ) : null}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="rounded-3xl bg-ink px-6 py-8 text-paper">
          <h2 className="font-serif text-3xl">{de ? "Kontakt" : "Contact"}</h2>
          <div className="mt-4 grid gap-2 text-sm">
            {profile.phone ? <p>{profile.phone}</p> : null}
            {profile.email ? <p>{profile.email}</p> : null}
            {profile.address ? <p>{profile.address}</p> : null}
            <div className="flex flex-wrap gap-3 pt-2">
              {profile.website ? <a href={profile.website}>{de ? "Web-stranica" : "Website"}</a> : null}
              {profile.instagram ? <a href={profile.instagram}>Instagram</a> : null}
              {profile.facebook ? <a href={profile.facebook}>Facebook</a> : null}
              {profile.whatsapp ? <a href={`https://wa.me/${profile.whatsapp.replace(/[^\d]/g, "")}`}>WhatsApp</a> : null}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
