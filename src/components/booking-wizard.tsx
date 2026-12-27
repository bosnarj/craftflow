import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { newCaptcha, submitBooking, trackEvent } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { money } from "@/lib/craftflow/format";
import { problemLabel, urgencyLabel } from "@/lib/craftflow/labels";
import { useLocale } from "@/lib/craftflow/locale";
import { prepareUpload, type PreparedFile } from "@/lib/craftflow/media";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import type { PublicProfile } from "@/components/public-site";

const PROBLEMS = ["repair", "install", "leak", "electrical", "damage", "renovation", "maintenance", "other"];

type FileDraft = PreparedFile & { caption: string; progress: number };

export function BookingWizard({ profile, serviceId }: { profile: PublicProfile; serviceId?: string }) {
  const { locale } = useLocale();
  const de = locale === "de";
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState(!serviceId);
  const [picked, setPicked] = useState(serviceId ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [problemType, setProblemType] = useState("repair");
  const [urgency, setUrgency] = useState("flexible");
  const [preferredDate, setPreferredDate] = useState("");
  const [preferredTime, setPreferredTime] = useState("");
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [files, setFiles] = useState<FileDraft[]>([]);
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [directions, setDirections] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [contactMethod, setContactMethod] = useState("email");
  const [consent, setConsent] = useState(false);
  const [company, setCompany] = useState("");
  const [captcha, setCaptcha] = useState<{ id: string; a: number; b: number } | null>(null);
  const [answer, setAnswer] = useState("");

  useEffect(() => {
    trackEvent({ data: { slug: profile.slug, kind: "form_start", source: document.referrer ? new URL(document.referrer).host : "direct" } }).catch(() => undefined);
  }, [profile.slug]);

  useEffect(() => {
    if (step !== 5) return;
    newCaptcha({ data: {} })
      .then(setCaptcha)
      .catch((error) => toast.error(errorText(error)));
  }, [step]);

  const service = profile.services.find((item) => item.id === picked);
  const steps = de
    ? ["Usluga", "Problem", "Fotografije", "Mjesto", "Kontakt", "Pregled"]
    : ["Service", "Problem", "Photos", "Place", "Contact", "Review"];

  async function onFiles(list: FileList | null) {
    if (!list) return;
    setBusy(true);
    try {
      const next = [...files];
      for (const file of Array.from(list)) {
        const prepared = await prepareUpload(file, (ratio) => {
          setFiles((current) =>
            current.map((item) => (item.name === file.name ? { ...item, progress: ratio } : item)),
          );
        });
        next.push({ ...prepared, caption: "", progress: 1 });
      }
      setFiles(next);
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      toast.error(
        code === "too-large"
          ? de
            ? "Datoteka je prevelika. Odaberite manju fotografiju ili kraći video."
            : "Datoteka je prevelika. Odaberite manju fotografiju ili kraći video."
          : de
            ? "Ovaj format datoteke nije podržan."
            : "Taj format datoteke nije podržan.",
      );
    } finally {
      setBusy(false);
    }
  }

  function next() {
    if (step === 0 && !custom && !picked) return toast.error(de ? "Odaberite uslugu." : "Odaberite uslugu.");
    if (step === 1 && (title.trim().length < 3 || description.trim().length < 10)) {
      return toast.error(de ? "Dodajte naslov i opis." : "Dodajte naslov i pravi opis.");
    }
    if (step === 3 && (!street.trim() || !city.trim() || !postalCode.trim())) {
      return toast.error(de ? "Dodajte adresu." : "Dodajte adresu.");
    }
    if (step === 4 && (!name.trim() || !email.includes("@") || phone.trim().length < 5)) {
      return toast.error(de ? "Dodajte ime, e-mail i telefon." : "Dodajte ime, e-poštu i telefon.");
    }
    setStep((value) => Math.min(5, value + 1));
  }

  async function submit() {
    if (!consent) return toast.error(de ? "Potvrdite obavijest o privatnosti." : "Prihvatite obavijest o privatnosti.");
    if (!captcha || !answer.trim()) return toast.error(de ? "Riješite računski zadatak." : "Riješite kontrolni zadatak.");
    setBusy(true);
    try {
      const result = await submitBooking({
        data: {
          slug: profile.slug,
          serviceId: custom ? null : picked,
          custom,
          title,
          description,
          problemType,
          urgency,
          preferredDate: preferredDate || null,
          preferredTime: preferredTime || null,
          budgetMin: budgetMin ? Math.round(Number(budgetMin) * 100) : null,
          budgetMax: budgetMax ? Math.round(Number(budgetMax) * 100) : null,
          street,
          city,
          postalCode,
          directions,
          name,
          email,
          phone,
          contactMethod,
          attachments: files.map((file) => ({
            dataUrl: file.dataUrl,
            kind: file.kind,
            caption: file.caption,
            mime: file.mime,
          })),
          captchaId: captcha.id,
          captchaAnswer: answer,
          honeypot: company,
          consent,
          source: "website",
          sessionToken: window.sessionStorage.getItem("grok-auth.bearer-token") ?? undefined,
        },
      });
      await navigate({ to: "/c/$token", params: { token: result.token }, search: { welcome: "1" } });
    } catch (error) {
      toast.error(errorText(error));
      newCaptcha({ data: {} }).then(setCaptcha).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-xl gap-5 px-4 py-6">
      <div>
        <p className="text-xs font-semibold tracking-wide text-ink-soft uppercase">{profile.name}</p>
        <h1 className="mt-1 font-serif text-3xl">{de ? "Zatraži uslugu" : "Request a service"}</h1>
        <p className="mt-2 text-sm text-ink-soft">
          {de ? "Ništa nije potvrđeno dok obrt ne prihvati." : "Nothing is confirmed until the business accepts it."}
        </p>
      </div>
      <ol className="grid grid-cols-6 gap-1">
        {steps.map((label, index) => (
          <li key={label} className="grid gap-1">
            <span className={`h-1 rounded-full ${index <= step ? "bg-accent" : "bg-line"}`} />
            <span className="hidden text-[11px] text-ink-soft sm:block">{label}</span>
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <div className="grid gap-2">
          {profile.services.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setPicked(item.id);
                setCustom(false);
              }}
              className={`rounded-2xl border p-4 text-left ${picked === item.id && !custom ? "border-accent bg-accent-soft" : "border-line bg-surface"}`}
            >
              <span className="font-semibold">{item.name}</span>
              <span className="mt-1 block text-sm text-ink-soft">
                {item.priceCents != null ? money(item.priceCents, profile.currency, locale) : de ? "Cijena na upit" : "Price on request"}
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCustom(true)}
            className={`rounded-2xl border p-4 text-left ${custom ? "border-accent bg-accent-soft" : "border-line bg-surface"}`}
          >
            <span className="font-semibold">{de ? "Drugi posao" : "Other / custom job"}</span>
          </button>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="grid gap-3">
          <Field label={de ? "Kratki naslov" : "Job title"}>
            <Input value={title} onChange={(event) => setTitle(event.target.value)} />
          </Field>
          <Field label={de ? "U čemu je problem?" : "Describe the problem"}>
            <Textarea value={description} onChange={(event) => setDescription(event.target.value)} />
          </Field>
          <Field label={de ? "Vrsta" : "Type"}>
            <Select value={problemType} onChange={(event) => setProblemType(event.target.value)}>
              {PROBLEMS.map((id) => (
                <option key={id} value={id}>
                  {problemLabel(locale, id)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={de ? "Hitnost" : "Urgency"}>
            <Select value={urgency} onChange={(event) => setUrgency(event.target.value)}>
              {["emergency", "soon", "flexible"].map((id) => (
                <option key={id} value={id}>
                  {urgencyLabel(locale, id)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={de ? "Željeni datum" : "Preferred date"}>
              <Input type="date" value={preferredDate} onChange={(event) => setPreferredDate(event.target.value)} />
            </Field>
            <Field label={de ? "Željeno vrijeme" : "Preferred time"}>
              <Input type="time" value={preferredTime} onChange={(event) => setPreferredTime(event.target.value)} />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={de ? "Budžet od" : "Budget from"} hint={profile.currency}>
              <Input inputMode="decimal" value={budgetMin} onChange={(event) => setBudgetMin(event.target.value)} />
            </Field>
            <Field label={de ? "Budžet do" : "Budget to"}>
              <Input inputMode="decimal" value={budgetMax} onChange={(event) => setBudgetMax(event.target.value)} />
            </Field>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="grid gap-3">
          <p className="text-sm text-ink-soft">
            {de
              ? "Fotografije i kratki video pomažu izbjeći nepotreban dolazak. Na mobitelu možete snimiti odmah."
              : "Photos and a short video help avoid a wasted visit. On a phone you can take the picture directly."}
          </p>
          <input
            className="block w-full text-sm"
            type="file"
            accept="image/*,video/mp4,video/webm,video/quicktime"
            capture="environment"
            multiple
            onChange={(event) => {
              void onFiles(event.target.files);
              event.target.value = "";
            }}
          />
          <div className="grid gap-3">
            {files.map((file, index) => (
              <div key={`${file.name}-${index}`} className="rounded-2xl border border-line bg-surface p-3">
                {file.kind === "image" ? (
                  <img src={file.dataUrl} alt="" className="h-36 w-full rounded-xl object-cover" />
                ) : (
                  <video src={file.dataUrl} className="h-36 w-full rounded-xl" controls />
                )}
                <Input
                  className="mt-2"
                  placeholder={de ? "Opis fotografije" : "Caption"}
                  value={file.caption}
                  onChange={(event) =>
                    setFiles((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, caption: event.target.value } : item)))
                  }
                />
                <button type="button" className="mt-2 text-sm font-semibold text-bad" onClick={() => setFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                  {de ? "Ukloni" : "Remove"}
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="grid gap-3">
          <Field label={de ? "Ulica" : "Street"}>
            <Input value={street} onChange={(event) => setStreet(event.target.value)} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={de ? "Pošta" : "Postal code"}>
              <Input value={postalCode} onChange={(event) => setPostalCode(event.target.value)} />
            </Field>
            <Field label={de ? "Grad" : "City"}>
              <Input value={city} onChange={(event) => setCity(event.target.value)} />
            </Field>
          </div>
          <Field label={de ? "Upute za pristup" : "Directions"}>
            <Textarea value={directions} onChange={(event) => setDirections(event.target.value)} />
          </Field>
        </div>
      ) : null}

      {step === 4 ? (
        <div className="grid gap-3">
          <Field label={de ? "Ime" : "Full name"}>
            <Input value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="E-mail">
            <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </Field>
          <Field label={de ? "Telefon" : "Phone"}>
            <Input value={phone} onChange={(event) => setPhone(event.target.value)} />
          </Field>
          <Field label={de ? "Željeni kontakt" : "Preferred contact"}>
            <Select value={contactMethod} onChange={(event) => setContactMethod(event.target.value)}>
              <option value="email">E-mail</option>
              <option value="phone">{de ? "Telefon" : "Phone"}</option>
              <option value="whatsapp">WhatsApp</option>
            </Select>
          </Field>
        </div>
      ) : null}

      {step === 5 ? (
        <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 text-sm">
          <p>
            <span className="font-semibold">{de ? "Usluga: " : "Service: "}</span>
            {custom ? (de ? "Poseban posao" : "Custom job") : service?.name}
          </p>
          <p>
            <span className="font-semibold">{title}</span> — {description}
          </p>
          <p>
            {street}, {postalCode} {city}
          </p>
          <p>
            {name} · {email} · {phone}
          </p>
          <p>
            {files.length} {de ? "datoteke" : "files"}
            {preferredDate ? ` · ${preferredDate} ${preferredTime}` : ""}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {files.map((file, index) =>
              file.kind === "image" ? (
                <img key={index} src={file.dataUrl} alt={file.caption} className="h-20 w-full rounded-lg object-cover" />
              ) : (
                <div key={index} className="grid h-20 place-items-center rounded-lg bg-paper text-xs">
                  Videozapis
                </div>
              ),
            )}
          </div>
          {captcha ? (
            <Field label={de ? `Koliko je ${captcha.a} + ${captcha.b}?` : `What is ${captcha.a} + ${captcha.b}?`}>
              <Input inputMode="numeric" value={answer} onChange={(event) => setAnswer(event.target.value)} />
            </Field>
          ) : null}
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-1 size-4" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
            <span>
              {de
                ? "Slažem se da ovi podaci i datoteke idu samo ovom obrtu."
                : "I agree that these details and files go only to this business."}
            </span>
          </label>
          <label className="sr-only">
            Tvrtka
            <input value={company} onChange={(event) => setCompany(event.target.value)} tabIndex={-1} autoComplete="off" />
          </label>
        </div>
      ) : null}

      <div className="flex gap-2">
        {step > 0 ? (
          <Button type="button" variant="secondary" onClick={() => setStep((value) => value - 1)}>
            {de ? "Natrag" : "Back"}
          </Button>
        ) : null}
        {step < 5 ? (
          <Button type="button" onClick={next} disabled={busy}>
            {de ? "Dalje" : "Continue"}
          </Button>
        ) : (
          <Button type="button" onClick={() => void submit()} disabled={busy}>
            {busy ? (de ? "Šalje se…" : "Sending…") : de ? "Pošalji zahtjev" : "Submit request"}
          </Button>
        )}
      </div>
    </div>
  );
}
