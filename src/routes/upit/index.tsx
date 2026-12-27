import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { MarketingHeader } from "@/components/chrome";
import { HrMap } from "@/components/hr-map";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { BRIEF, detailsText } from "@/lib/craftflow/brief";
import { newCaptcha, submitInquiry } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { CATEGORIES } from "@/lib/craftflow/format";
import { categoryLabel } from "@/lib/craftflow/labels";
import { useLocale } from "@/lib/craftflow/locale";
import { prepareUpload } from "@/lib/craftflow/media";
import { PLACES } from "@/lib/craftflow/places";

type Search = { category?: string; place?: string; radius?: number };

export const Route = createFileRoute("/upit/")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    category: typeof search.category === "string" ? search.category : undefined,
    place: typeof search.place === "string" ? search.place : undefined,
    radius: Number(search.radius) > 0 ? Number(search.radius) : undefined,
  }),
  head: () => ({ meta: [{ title: "Pošalji upit · CraftFlow" }] }),
  component: InquiryPage,
});

function InquiryPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { locale } = useLocale();
  const [category, setCategory] = useState(search.category && CATEGORIES.includes(search.category as (typeof CATEGORIES)[number]) ? search.category : "electrician");
  const [place, setPlace] = useState(search.place && PLACES.some((item) => item.id === search.place) ? search.place : "zagreb");
  const [radius, setRadius] = useState(search.radius ?? 50);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [whenText, setWhenText] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [captcha, setCaptcha] = useState<{ id: string; a: number; b: number } | null>(null);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    newCaptcha({ data: {} }).then(setCaptcha).catch(() => undefined);
  }, []);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!captcha) return;
    setBusy(true);
    try {
      const result = await submitInquiry({
        data: {
          category,
          title,
          description,
          place,
          radiusKm: radius,
          whenText,
          details: detailsText(category, answers),
          name,
          email,
          phone,
          photos,
          captchaId: captcha.id,
          answer,
          sessionToken: window.sessionStorage.getItem("grok-auth.bearer-token") ?? undefined,
        },
      });
      toast.success(result.matched ? `Upit je poslan ${result.matched} majstorima.` : "Upit je spremljen. U tom krugu još nema objavljenog majstora.");
      await navigate({ to: "/upit/$token", params: { token: result.token } });
    } catch (error) {
      toast.error(errorText(error));
      newCaptcha({ data: {} }).then(setCaptcha).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper">
      <MarketingHeader />
      <main className="mx-auto grid max-w-5xl gap-6 px-4 py-8 lg:grid-cols-[280px_1fr]">
        <div>
          <HrMap placeId={place} radiusKm={radius} onPick={setPlace} />
          <p className="mt-3 text-sm leading-6 text-ink-soft">
            Jedan upit ide svim objavljenim majstorima te struke koji pokrivaju ovaj krug. Oni odgovaraju ponudom ili je preskoče. Ništa nije dogovoreno dok vi ne odaberete.
          </p>
        </div>
        <form className="grid gap-3 rounded-3xl border border-line bg-surface p-5 shadow-card" onSubmit={(event) => void onSubmit(event)}>
          <h1 className="font-serif text-4xl">Pošaljite upit</h1>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Usluga">
              <select value={category} onChange={(event) => setCategory(event.target.value)} className="min-h-11 rounded-xl border border-line px-3 text-sm">
                {CATEGORIES.map((id) => <option key={id} value={id}>{categoryLabel(locale, id)}</option>)}
              </select>
            </Field>
            <Field label="Mjesto">
              <select value={place} onChange={(event) => setPlace(event.target.value)} className="min-h-11 rounded-xl border border-line px-3 text-sm">
                {PLACES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </Field>
          </div>
          <Field label={`Radijus ${radius} km`}>
            <input type="range" min={5} max={100} step={5} value={radius} onChange={(event) => setRadius(Number(event.target.value))} />
          </Field>
          <Field label="Naslov"><Input value={title} onChange={(event) => setTitle(event.target.value)} required /></Field>
          <Field label="Što treba napraviti"><Textarea value={description} onChange={(event) => setDescription(event.target.value)} required /></Field>
          {(BRIEF[category as keyof typeof BRIEF] ?? []).map((field) => (
            <Field key={field.key} label={field.label}>
              <Input value={answers[field.key] ?? ""} onChange={(event) => setAnswers({ ...answers, [field.key]: event.target.value })} />
            </Field>
          ))}
          <Field label="Kad vam odgovara"><Input value={whenText} onChange={(event) => setWhenText(event.target.value)} placeholder="Ovaj tjedan, fleksibilno…" /></Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Ime"><Input value={name} onChange={(event) => setName(event.target.value)} required /></Field>
            <Field label="E-pošta"><Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></Field>
            <Field label="Telefon"><Input value={phone} onChange={(event) => setPhone(event.target.value)} required /></Field>
          </div>
          <Field label="Fotografije, do tri">
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(event) => {
                const files = [...(event.target.files ?? [])].slice(0, 3);
                Promise.all(files.map((file) => prepareUpload(file)))
                  .then((items) => setPhotos(items.map((item) => item.dataUrl)))
                  .catch(() => toast.error("Fotografija nije valjana."));
              }}
            />
          </Field>
          {captcha ? (
            <Field label={`Koliko je ${captcha.a} + ${captcha.b}?`}>
              <Input value={answer} onChange={(event) => setAnswer(event.target.value)} required />
            </Field>
          ) : null}
          <Button type="submit" disabled={busy || !captcha}>{busy ? "…" : "Pošalji majstorima u krugu"}</Button>
          <p className="text-xs leading-5 text-ink-soft">
            Besplatno za vas. Firma se mora sama registrirati da vidi upit.{" "}
            <Link to="/cijene" className="font-semibold text-ink">Orijentacijske cijene</Link>
          </p>
        </form>
      </main>
    </div>
  );
}
