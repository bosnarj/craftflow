import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { shareKit, updateBusiness } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { weekdayLabel } from "@/lib/craftflow/format";
import { useLocale } from "@/lib/craftflow/locale";
import { prepareUpload } from "@/lib/craftflow/media";
import { useWorkspace } from "@/components/chrome";
import { PLACES, findPlace } from "@/lib/craftflow/places";
import { HrMap } from "@/components/hr-map";
import { Button, Field, Input, Textarea } from "@/components/ui";

export const Route = createFileRoute("/app/website")({ component: WebsitePage });

function WebsitePage() {
  const { data, reload } = useWorkspace();
  const { locale } = useLocale();
  const de = locale === "de";
  const business = data.business;
  const [form, setForm] = useState({ ...business, hours: data.hours, areasText: data.areas.map((area) => area.label).join(", ") });
  const [kit, setKit] = useState<Awaited<ReturnType<typeof shareKit>> | null>(null);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(publish?: boolean) {
    try {
      await updateBusiness({
        data: {
          name: form.name,
          headline: form.headline,
          description: form.description,
          phone: form.phone ?? "",
          email: form.email ?? "",
          address: form.address ?? "",
          addressPublic: form.addressPublic,
          website: form.website ?? "",
          instagram: form.instagram ?? "",
          facebook: form.facebook ?? "",
          whatsapp: form.whatsapp ?? "",
          accent: form.accent,
          years: form.years,
          qualifications: form.qualifications ?? "",
          currency: form.currency,
          timezone: form.timezone,
          serviceArea: form.serviceArea ?? "",
          travelRadiusKm: form.travelRadiusKm,
          city: form.city,
          postalCode: form.postalCode,
          languages: form.languages,
          remoteAssessment: form.remoteAssessment,
          slug: form.slug,
          seoTitle: form.seoTitle ?? "",
          seoDescription: form.seoDescription ?? "",
          logoData: form.logoUrl,
          coverData: form.coverUrl,
          hours: form.hours,
          areas: form.areasText.split(",").map((label) => ({ label: label.trim(), radiusKm: form.travelRadiusKm })).filter((area) => area.label),
          publish,
        },
      });
      await reload();
      toast.success(de ? "Stranica je spremljena." : "Website saved.");
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  const url = `/majstor/${business.slug}`;
  return (
    <div className="grid gap-4">
      <h1 className="font-serif text-4xl">{de ? "Profil" : "Profile"}</h1>
      <p className="text-sm text-ink-soft">{business.published ? (de ? "Objavljeno" : "Published") : de ? "Još nije objavljeno" : "Not published"} · {url}</p>
      <div className="grid gap-3">
        <Field label={de ? "Adresa profila" : "Profile address"} hint="majstor/…"><Input value={form.slug} onChange={(event) => set("slug", event.target.value)} /></Field>
        <Field label={de ? "Grad" : "City"}>
          <select
            value={findPlace(form.city)?.id ?? ""}
            onChange={(event) => set("city", PLACES.find((place) => place.id === event.target.value)?.name ?? "")}
            className="min-h-11 rounded-xl border border-line px-3 text-sm"
          >
            <option value="">{form.city || (de ? "Odaberite" : "Choose")}</option>
            {PLACES.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
          </select>
        </Field>
        <Field label={de ? `Radijus ${form.travelRadiusKm ?? 50} km` : `Radius ${form.travelRadiusKm ?? 50} km`}>
          <input type="range" min={5} max={100} step={5} value={form.travelRadiusKm ?? 50} onChange={(event) => set("travelRadiusKm", Number(event.target.value))} />
        </Field>
        <HrMap placeId={findPlace(form.city)?.id} radiusKm={form.travelRadiusKm ?? 50} onPick={(id) => set("city", PLACES.find((place) => place.id === id)?.name ?? form.city)} />
        <Field label={de ? "Pošta" : "Postal code"}><Input value={form.postalCode} onChange={(event) => set("postalCode", event.target.value)} /></Field>
        <Field label={de ? "Jezici" : "Languages"}><Input value={form.languages} onChange={(event) => set("languages", event.target.value)} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.remoteAssessment} onChange={(event) => set("remoteAssessment", event.target.checked)} />{de ? "Procjena na daljinu" : "Remote assessment"}</label>
        <Field label={de ? "Naslov" : "Headline"}><Input value={form.headline} onChange={(event) => set("headline", event.target.value)} /></Field>
        <Field label={de ? "Opis" : "Description"}><Textarea value={form.description} onChange={(event) => set("description", event.target.value)} /></Field>
        <Field label={de ? "Boja akcenta" : "Accent"}><Input value={form.accent} onChange={(event) => set("accent", event.target.value)} /></Field>
        <Field label={de ? "Godine iskustva" : "Years of experience"}><Input value={form.years ?? ""} onChange={(event) => set("years", event.target.value ? Number(event.target.value) : null)} /></Field>
        <Field label={de ? "Kvalifikacije" : "Qualifications"}><Textarea value={form.qualifications ?? ""} onChange={(event) => set("qualifications", event.target.value)} /></Field>
        <Field label="Logo"><input type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; if (file) prepareUpload(file).then((item) => set("logoUrl", item.dataUrl)).catch(() => toast.error("Fotografija nije valjana.")); }} /></Field>
        <Field label={de ? "Naslovna fotografija" : "Cover"}><input type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; if (file) prepareUpload(file).then((item) => set("coverUrl", item.dataUrl)).catch(() => toast.error("Fotografija nije valjana.")); }} /></Field>
        <Field label={de ? "Telefon" : "Phone"}><Input value={form.phone ?? ""} onChange={(event) => set("phone", event.target.value)} /></Field>
        <Field label="E-mail"><Input value={form.email ?? ""} onChange={(event) => set("email", event.target.value)} /></Field>
        <Field label={de ? "Adresa" : "Address"}><Input value={form.address ?? ""} onChange={(event) => set("address", event.target.value)} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.addressPublic} onChange={(event) => set("addressPublic", event.target.checked)} />{de ? "Prikaži adresu" : "Show address"}</label>
        <Field label={de ? "Područje rada" : "Service area"}><Input value={form.serviceArea ?? ""} onChange={(event) => set("serviceArea", event.target.value)} /></Field>
        <Field label={de ? "Dodatna mjesta" : "More places"}><Input value={form.areasText} onChange={(event) => set("areasText", event.target.value)} /></Field>
        <Field label="Instagram"><Input value={form.instagram ?? ""} onChange={(event) => set("instagram", event.target.value)} /></Field>
        <Field label="Facebook"><Input value={form.facebook ?? ""} onChange={(event) => set("facebook", event.target.value)} /></Field>
        <Field label="WhatsApp"><Input value={form.whatsapp ?? ""} onChange={(event) => set("whatsapp", event.target.value)} /></Field>
        <Field label={de ? "Naslov stranice" : "Page title"}><Input value={form.seoTitle ?? ""} onChange={(event) => set("seoTitle", event.target.value)} /></Field>
        <Field label={de ? "Meta opis" : "Meta description"}><Textarea value={form.seoDescription ?? ""} onChange={(event) => set("seoDescription", event.target.value)} /></Field>
      </div>
      <div className="grid gap-2">
        {form.hours.map((hour, index) => (
          <div key={hour.weekday} className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-2 text-sm">
            <span>{weekdayLabel(hour.weekday, locale)}</span>
            <Input type="time" value={hour.open} onChange={(event) => set("hours", form.hours.map((item, itemIndex) => itemIndex === index ? { ...item, open: event.target.value } : item))} />
            <Input type="time" value={hour.close} onChange={(event) => set("hours", form.hours.map((item, itemIndex) => itemIndex === index ? { ...item, close: event.target.value } : item))} />
            <label className="flex items-center gap-1"><input type="checkbox" checked={hour.closed} onChange={(event) => set("hours", form.hours.map((item, itemIndex) => itemIndex === index ? { ...item, closed: event.target.checked } : item))} />{de ? "Zatvoreno" : "Off"}</label>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void save()}>{de ? "Spremi" : "Save"}</Button>
        <Button variant="secondary" onClick={() => void save(true)}>{de ? "Objavi" : "Publish"}</Button>
        <Button variant="ghost" onClick={() => void save(false)}>{de ? "Sakrij" : "Unpublish"}</Button>
      </div>
      <section className="rounded-2xl border border-line bg-surface p-4">
        <h2 className="font-semibold">{de ? "Podijeli" : "Share"}</h2>
        <Button className="mt-3" variant="secondary" onClick={() => shareKit().then(setKit).catch((error) => toast.error(errorText(error)))}>{de ? "Učitaj poveznicu i QR" : "Load link and QR"}</Button>
        {kit ? (
          <div className="mt-3 grid gap-2">
            <p className="text-sm break-all">{kit.url}</p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => navigator.clipboard.writeText(kit.url)}>{de ? "Kopiraj" : "Copy"}</Button>
              <a className="inline-flex min-h-11 items-center text-sm font-semibold text-accent" href={`https://wa.me/?text=${encodeURIComponent(kit.url)}`} target="_blank" rel="noreferrer">WhatsApp</a>
              <a className="inline-flex min-h-11 items-center text-sm font-semibold text-accent" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(kit.url)}`} target="_blank" rel="noreferrer">Facebook</a>
            </div>
            <div className="max-w-40" dangerouslySetInnerHTML={{ __html: kit.qr }} />
          </div>
        ) : null}
      </section>
    </div>
  );
}
