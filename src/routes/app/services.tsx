import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { deleteService, saveService } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { money } from "@/lib/craftflow/format";
import { useLocale } from "@/lib/craftflow/locale";
import { prepareUpload } from "@/lib/craftflow/media";
import { useWorkspace } from "@/components/chrome";
import { Button, Field, Input, Textarea } from "@/components/ui";

export const Route = createFileRoute("/app/services")({ component: ServicesPage });

function ServicesPage() {
  const { data, reload } = useWorkspace();
  const { locale } = useLocale();
  const de = locale === "de";
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [duration, setDuration] = useState("60");
  const [instant, setInstant] = useState(false);
  const [imageData, setImageData] = useState<string | null>(null);

  return (
    <div className="grid gap-5">
      <h1 className="font-serif text-4xl">{de ? "Usluge" : "Services"}</h1>
      <form className="grid gap-3 rounded-2xl border border-line bg-surface p-4" onSubmit={(event) => {
        event.preventDefault();
        saveService({ data: { name, description, priceCents: price ? Math.round(Number(price) * 100) : null, durationMin: Number(duration) || 60, instant, imageData } })
          .then(async () => { setName(""); setDescription(""); setPrice(""); setImageData(null); await reload(); toast.success(de ? "Usluga je spremljena." : "Service saved."); })
          .catch((error) => toast.error(errorText(error)));
      }}>
        <Field label={de ? "Naziv" : "Name"}><Input value={name} onChange={(event) => setName(event.target.value)} required /></Field>
        <Field label={de ? "Opis" : "Description"}><Textarea value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={de ? "Početna cijena" : "Starting price"}><Input value={price} onChange={(event) => setPrice(event.target.value)} /></Field>
          <Field label={de ? "Minute" : "Minutes"}><Input value={duration} onChange={(event) => setDuration(event.target.value)} /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={instant} onChange={(event) => setInstant(event.target.checked)} />
          {de ? "Dopusti brzu rezervaciju" : "Allow instant booking"}
        </label>
        <input type="file" accept="image/*" onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          prepareUpload(file).then((prepared) => setImageData(prepared.dataUrl)).catch(() => toast.error(de ? "Fotografija nije valjana." : "Invalid image."));
        }} />
        <Button type="submit">{de ? "Dodaj uslugu" : "Add service"}</Button>
      </form>
      <div className="grid gap-3">
        {data.services.map((service) => (
          <article key={service.id} className="flex items-start justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
            <div>
              <h2 className="font-semibold">{service.name}</h2>
              <p className="text-sm text-ink-soft">{service.description}</p>
              <p className="mt-1 text-sm">{service.priceCents != null ? money(service.priceCents, data.business.currency, locale) : de ? "Bez fiksne cijene" : "No fixed price"} · {service.durationMin} min {service.instant ? (de ? "· odmah" : "· Instant") : ""}</p>
            </div>
            <Button variant="ghost" onClick={() => deleteService({ data: { id: service.id } }).then(() => reload()).catch((error) => toast.error(errorText(error)))}>{de ? "Obriši" : "Delete"}</Button>
          </article>
        ))}
      </div>
    </div>
  );
}
