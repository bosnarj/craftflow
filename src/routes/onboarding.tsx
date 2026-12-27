import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { getWorkspace, saveOnboarding } from "@/lib/craftflow/api";
import { CATEGORIES } from "@/lib/craftflow/format";
import { errorText } from "@/lib/craftflow/errors";
import { categoryLabel } from "@/lib/craftflow/labels";
import { useLocale } from "@/lib/craftflow/locale";
import { prepareUpload } from "@/lib/craftflow/media";
import { PLACES } from "@/lib/craftflow/places";
import { HrMap } from "@/components/hr-map";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";

export const Route = createFileRoute("/onboarding")({ component: Onboarding });

const ZONES = ["Europe/Zagreb", "Europe/Berlin", "Europe/Vienna", "Europe/Rome"];

function Onboarding() {
  const { user, isPending } = useCurrentUserState();
  const { locale } = useLocale();
  const de = locale === "de";
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [category, setCategory] = useState("electrician");
  const [headline, setHeadline] = useState("");
  const [description, setDescription] = useState("");
  const [logoData, setLogoData] = useState<string | null>(null);
  const [coverData, setCoverData] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [addressPublic, setAddressPublic] = useState(false);
  const [serviceName, setServiceName] = useState("");
  const [servicePrice, setServicePrice] = useState("");
  const [serviceMinutes, setServiceMinutes] = useState("60");
  const [instant, setInstant] = useState(false);
  const [base, setBase] = useState("zagreb");
  const [areas, setAreas] = useState("");
  const [radius, setRadius] = useState("50");
  const [timezone, setTimezone] = useState("Europe/Zagreb");
  const [currency, setCurrency] = useState("EUR");

  useEffect(() => {
    if (!user) return;
    setOwnerName(user.displayName ?? "");
    setEmail(user.primaryEmail ?? "");
    getWorkspace()
      .then((data) => {
        if (data.business) {
          setName(data.business.name);
          setCategory(data.business.category);
          setHeadline(data.business.headline);
          setDescription(data.business.description);
          setStep(Math.min(10, Math.max(0, data.business.onboardingStep - 1)));
        }
      })
      .catch(() => undefined);
  }, [user?.id]);

  if (isPending) return <div className="grid min-h-screen place-items-center bg-paper"><div className="h-10 w-32 animate-pulse rounded-xl bg-line" /></div>;
  if (!user) return <RedirectToSignIn to="/obrt" />;

  const titles = de
    ? ["Obrt", "Djelatnost", "Opis", "Slike", "Kontakt", "Usluga", "Radno vrijeme", "Područje", "Rezervacija", "Kalendar", "Objava"]
    : ["Business", "Trade", "Description", "Images", "Contact", "Service", "Hours", "Area", "Booking", "Calendar", "Publish"];

  async function save(extra: Record<string, unknown>, go?: string) {
    setBusy(true);
    try {
      await saveOnboarding({
        data: {
          name,
          ownerName,
          ownerPhone,
          category,
          headline,
          description,
          logoData,
          coverData,
          email,
          phone,
          address,
          addressPublic,
          timezone,
          currency,
          travelRadiusKm: Number(radius) || null,
          city: PLACES.find((place) => place.id === base)?.name,
          serviceArea: step >= 7 ? areas || PLACES.find((place) => place.id === base)?.name : undefined,
          areas: step >= 7 ? areas.split(",").map((label) => ({ label: label.trim(), radiusKm: Number(radius) || null })).filter((area) => area.label) : undefined,
          step: step + 2,
          ...extra,
        },
      });
      if (go) await navigate({ to: go });
      else setStep((value) => value + 1);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function file(target: "logo" | "cover", file: File | undefined) {
    if (!file) return;
    try {
      const prepared = await prepareUpload(file);
      if (target === "logo") setLogoData(prepared.dataUrl);
      else setCoverData(prepared.dataUrl);
    } catch {
      toast.error(de ? "Fotografija je prevelika ili nije valjana." : "Slika je prevelika ili nije ispravna.");
    }
  }

  return (
    <main className="min-h-screen bg-paper px-4 py-8">
      <div className="mx-auto grid w-full max-w-xl gap-5">
        <p className="text-xs font-semibold tracking-wide text-ink-soft uppercase">
          {step + 1} / {titles.length} · {titles[step]}
        </p>
        <h1 className="font-serif text-4xl">{titles[step]}</h1>
        {step === 0 ? (
          <div className="grid gap-3">
            <Field label={de ? "Naziv obrta" : "Business name"}>
              <Input value={name} onChange={(event) => setName(event.target.value)} />
            </Field>
            <Field label={de ? "Vaše ime" : "Your name"}>
              <Input value={ownerName} onChange={(event) => setOwnerName(event.target.value)} />
            </Field>
            <Field label={de ? "Telefon" : "Phone"}>
              <Input value={ownerPhone} onChange={(event) => setOwnerPhone(event.target.value)} />
            </Field>
          </div>
        ) : null}
        {step === 1 ? (
          <div className="grid gap-2">
            {CATEGORIES.map((id) => (
              <button key={id} type="button" onClick={() => setCategory(id)} className={`min-h-11 rounded-xl border px-3 text-left text-sm font-semibold ${category === id ? "border-accent bg-accent-soft" : "border-line bg-surface"}`}>
                {categoryLabel(locale, id)}
              </button>
            ))}
          </div>
        ) : null}
        {step === 2 ? (
          <div className="grid gap-3">
            <Field label={de ? "Naslov" : "Headline"}>
              <Input value={headline} onChange={(event) => setHeadline(event.target.value)} />
            </Field>
            <Field label={de ? "Opis" : "Description"}>
              <Textarea value={description} onChange={(event) => setDescription(event.target.value)} />
            </Field>
          </div>
        ) : null}
        {step === 3 ? (
          <div className="grid gap-3">
            <Field label="Logo">
              <input type="file" accept="image/*" onChange={(event) => void file("logo", event.target.files?.[0])} />
            </Field>
            {logoData ? <img src={logoData} alt="" className="h-20 w-20 rounded-2xl object-cover" /> : null}
            <Field label={de ? "Naslovna fotografija" : "Cover"}>
              <input type="file" accept="image/*" onChange={(event) => void file("cover", event.target.files?.[0])} />
            </Field>
            {coverData ? <img src={coverData} alt="" className="h-36 w-full rounded-2xl object-cover" /> : null}
          </div>
        ) : null}
        {step === 4 ? (
          <div className="grid gap-3">
            <Field label="E-mail"><Input value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
            <Field label={de ? "Javni telefon" : "Public phone"}><Input value={phone} onChange={(event) => setPhone(event.target.value)} /></Field>
            <Field label={de ? "Adresa" : "Address"}><Input value={address} onChange={(event) => setAddress(event.target.value)} /></Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={addressPublic} onChange={(event) => setAddressPublic(event.target.checked)} />
              {de ? "Prikaži adresu na stranici" : "Show the address on the website"}
            </label>
          </div>
        ) : null}
        {step === 5 ? (
          <div className="grid gap-3">
            <Field label={de ? "Prva usluga" : "First service"}><Input value={serviceName} onChange={(event) => setServiceName(event.target.value)} /></Field>
            <Field label={de ? "Početna cijena u eurima, neobavezno" : "Starting price in euros, optional"}><Input value={servicePrice} onChange={(event) => setServicePrice(event.target.value)} /></Field>
            <Field label={de ? "Trajanje u minutama" : "Duration in minutes"}><Input value={serviceMinutes} onChange={(event) => setServiceMinutes(event.target.value)} /></Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={instant} onChange={(event) => setInstant(event.target.checked)} />
              {de ? "Brza rezervacija za ovu uslugu" : "Instant booking for this service"}
            </label>
          </div>
        ) : null}
        {step === 6 ? (
          <p className="text-sm leading-6 text-ink-soft">
            {de
              ? "Zadano je ponedjeljak–petak 8–17, subota 9–13, nedjelja zatvoreno. To kasnije mijenjate u profilu."
              : "The default is Monday–Friday 08:00–17:00, Saturday 09:00–13:00, Sunday closed. Change it later in the website editor."}
          </p>
        ) : null}
        {step === 7 ? (
          <div className="grid gap-3">
            <Field label={de ? "Baza u Hrvatskoj" : "Base in Croatia"}>
              <Select value={base} onChange={(event) => setBase(event.target.value)}>
                {PLACES.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
              </Select>
            </Field>
            <Field label={de ? `Radijus ${radius} km` : `Radius ${radius} km`}>
              <input type="range" min={5} max={100} step={5} value={radius} onChange={(event) => setRadius(event.target.value)} />
            </Field>
            <HrMap placeId={base} radiusKm={Number(radius)} onPick={setBase} />
            <Field label={de ? "Dodatna mjesta, odvojena zarezom" : "More places, separated by commas"}><Input value={areas} onChange={(event) => setAreas(event.target.value)} /></Field>
          </div>
        ) : null}
        {step === 8 ? (
          <div className="grid gap-3">
            <Field label={de ? "Vremenska zona" : "Timezone"}>
              <Select value={timezone} onChange={(event) => setTimezone(event.target.value)}>
                {ZONES.map((zone) => <option key={zone}>{zone}</option>)}
              </Select>
            </Field>
            <Field label={de ? "Valuta" : "Currency"}>
              <Select value={currency} onChange={(event) => setCurrency(event.target.value)}>
                {["EUR", "CHF", "GBP", "USD", "PLN", "CZK"].map((code) => <option key={code}>{code}</option>)}
              </Select>
            </Field>
            <p className="text-sm text-ink-soft">
              {de
                ? "Bez brze rezervacije svaki zahtjev ostaje otvoren dok ga ne prihvatite."
                : "Unless instant booking is on, every request stays open until you accept it."}
            </p>
          </div>
        ) : null}
        {step === 9 ? (
          <p className="text-sm leading-6 text-ink-soft">
            {de
              ? "Kalendar u CraftFlowu provjerava preklapanja. Datoteku kalendara i Google možete spojiti u integracijama tijekom Professional probe. Ovaj korak možete preskočiti."
              : "CraftFlow's calendar blocks double bookings. A calendar file and Google connect from Integrations during the Professional trial. You can skip this step."}
          </p>
        ) : null}
        {step === 10 ? (
          <p className="text-sm leading-6 text-ink-soft">
            {de
              ? "Objava čini stranicu dostupnom na vašoj adresi. Možete prvo spremiti, a objaviti kasnije."
              : "Publishing makes the page available at your address. You can save now and publish later."}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {step > 0 ? <Button type="button" variant="secondary" onClick={() => setStep((value) => value - 1)}>{de ? "Natrag" : "Back"}</Button> : null}
          {step < 10 ? (
            <Button
              type="button"
              disabled={busy}
              onClick={() =>
                void save(
                  step === 5 && serviceName.trim()
                    ? {
                        services: [{
                          name: serviceName,
                          priceCents: servicePrice ? Math.round(Number(servicePrice) * 100) : null,
                          durationMin: Number(serviceMinutes) || 60,
                          instant,
                        }],
                      }
                    : {},
                )
              }
            >
              {step === 3 || step === 5 || step === 9 ? (de ? "Dalje ili preskoči" : "Continue or skip") : de ? "Spremi i dalje" : "Save and continue"}
            </Button>
          ) : (
            <>
              <Button type="button" variant="secondary" disabled={busy} onClick={() => void save({}, "/app")}>{de ? "Kasnije" : "Finish later"}</Button>
              <Button type="button" disabled={busy} onClick={() => void save({ publish: true }, "/app")}>{de ? "Objavi stranicu" : "Publish website"}</Button>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
