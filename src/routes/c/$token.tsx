import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { customerCancel, customerPickSlot, customerReply, customerReview, getPortal } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { formatWhen, googleCalendarLink } from "@/lib/craftflow/format";
import { statusLabel } from "@/lib/craftflow/labels";
import { useLocale } from "@/lib/craftflow/locale";
import { prepareUpload } from "@/lib/craftflow/media";
import { Badge, Button, Field, statusTone, Textarea } from "@/components/ui";

export const Route = createFileRoute("/c/$token")({
  validateSearch: (search: Record<string, unknown>) => ({
    welcome: search.welcome === "1" ? "1" : undefined,
  }),
  component: Portal,
});

function Portal() {
  const { token } = Route.useParams();
  const { welcome } = Route.useSearch();
  const { locale } = useLocale();
  const de = locale === "de";
  const [data, setData] = useState<Awaited<ReturnType<typeof getPortal>> | null>(null);
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const next = await getPortal({ data: { token } });
    setData(next);
  }
  useEffect(() => {
    load().catch((error) => toast.error(errorText(error)));
  }, [token]);

  if (!data) {
    return <main className="grid min-h-screen place-items-center bg-paper px-4 text-sm text-ink-soft">{de ? "Učitavanje…" : "Loading…"}</main>;
  }
  if (!data.business) {
    return <main className="grid min-h-screen place-items-center bg-paper">{de ? "Poveznica nije valjana." : "Ova poveznica nije valjana."}</main>;
  }
  const tz = data.business.timezone;
  const appt = data.appointments[0];

  async function reply(files?: { dataUrl: string; kind: "image" | "video"; caption: string }[]) {
    setBusy(true);
    try {
      await customerReply({ data: { token, message, attachments: files ?? [] } });
      setMessage("");
      await load();
      toast.success(de ? "Poslano." : "Sent.");
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-paper px-4 py-8">
      <div className="mx-auto grid w-full max-w-xl gap-4">
        <Link to="/majstor/$slug" params={{ slug: data.business.slug }} search={{ book: undefined, service: undefined }} className="font-serif text-xl">{data.business.name}</Link>
        {welcome === "1" ? (
          <div className="rounded-2xl bg-ink p-5 text-paper">
            <p className="text-xs font-semibold tracking-wide uppercase">{de ? "Zahtjev je spremljen" : "Request saved"}</p>
            <h1 className="mt-2 font-serif text-3xl">{data.reference}</h1>
            <p className="mt-2 text-sm leading-6">
              {data.status === "confirmed"
                ? de ? "Termin je potvrđen." : "The appointment is confirmed."
                : de ? "Obrt pregledava zahtjev. Spremite ovu poveznicu." : "The business will review this. Save this link."}
            </p>
          </div>
        ) : (
          <h1 className="font-serif text-3xl">{data.reference}</h1>
        )}
        <div className="flex items-center gap-2">
          <Badge tone={statusTone(data.status)}>{statusLabel(locale, data.status)}</Badge>
          <span className="text-sm text-ink-soft">{data.serviceName}</span>
        </div>
        <p className="text-sm leading-6">{data.description}</p>
        <p className="text-sm text-ink-soft">{data.address}</p>
        {data.slots.length > 0 && data.status === "inspection_required" ? (
          <div className="grid gap-2">
            <h2 className="font-semibold">{de ? "Odaberite vrijeme obilaska" : "Choose an inspection time"}</h2>
            {data.slots.map((slot) => (
              <Button
                key={slot.id}
                type="button"
                variant="secondary"
                disabled={busy || !slot.startsAt}
                onClick={() => {
                  setBusy(true);
                  customerPickSlot({ data: { token, slotId: slot.id } })
                    .then(() => load())
                    .catch((error) => toast.error(errorText(error)))
                    .finally(() => setBusy(false));
                }}
              >
                {slot.startsAt ? formatWhen(slot.startsAt, tz, locale) : ""}
              </Button>
            ))}
          </div>
        ) : null}
        {appt?.startsAt && appt.endsAt ? (
          <a
            className="text-sm font-semibold text-accent"
            href={googleCalendarLink({
              title: appt.title,
              start: appt.startsAt,
              end: appt.endsAt,
              details: `${data.reference}\n${data.description}`,
              location: appt.address ?? data.address,
            })}
            target="_blank"
            rel="noreferrer"
          >
            {de ? "Dodaj u Google kalendar" : "Add to Google Calendar"}
          </a>
        ) : null}
        <div className="grid gap-2">
          {data.messages.map((item) => (
            <article key={item.id} className="rounded-2xl border border-line bg-surface p-3 text-sm">
              <p className="text-xs font-semibold text-ink-soft">{item.author === "business" ? data.business?.name : de ? "Vi" : "You"}</p>
              <p className="mt-1 leading-6">{item.body}</p>
            </article>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {data.attachments.map((file) =>
            file.kind === "video" ? (
              <video key={file.id} src={file.dataUrl} controls className="w-full rounded-xl" />
            ) : (
              <img key={file.id} src={file.dataUrl} alt={file.caption} className="h-28 w-full rounded-xl object-cover" />
            ),
          )}
        </div>
        {!["completed", "declined", "cancelled"].includes(data.status) ? (
          <div className="grid gap-2">
            <Field label={de ? "Poruka ili dodatne datoteke" : "Message or more files"}>
              <Textarea value={message} onChange={(event) => setMessage(event.target.value)} />
            </Field>
            <input
              type="file"
              accept="image/*,video/mp4,video/webm"
              multiple
              onChange={(event) => {
                const list = Array.from(event.target.files ?? []);
                void (async () => {
                  const attachments = [];
                  for (const file of list) {
                    const prepared = await prepareUpload(file);
                    attachments.push({ dataUrl: prepared.dataUrl, kind: prepared.kind, caption: "" });
                  }
                  await reply(attachments);
                })().catch((error) => toast.error(errorText(error)));
              }}
            />
            <Button type="button" disabled={busy} onClick={() => void reply()}>{de ? "Pošalji ažuriranje" : "Send update"}</Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                if (!confirm(de ? "Zaista otkazati zahtjev?" : "Cancel this request?")) return;
                customerCancel({ data: { token } }).then(() => load()).catch((error) => toast.error(errorText(error)));
              }}
            >
              {de ? "Otkaži zahtjev" : "Cancel request"}
            </Button>
          </div>
        ) : null}
        {data.status === "completed" && !data.review ? (
          <form
            className="grid gap-2 rounded-2xl border border-line bg-surface p-4"
            onSubmit={(event) => {
              event.preventDefault();
              setBusy(true);
              customerReview({ data: { token, rating, body: review } })
                .then(() => load())
                .catch((error) => toast.error(errorText(error)))
                .finally(() => setBusy(false));
            }}
          >
            <h2 className="font-semibold">{de ? "Recenzija" : "Review"}</h2>
            <Field label={de ? "Zvjezdice" : "Stars"}>
              <input type="number" min={1} max={5} value={rating} onChange={(event) => setRating(Number(event.target.value))} className="min-h-11 rounded-xl border border-line px-3" />
            </Field>
            <Textarea value={review} onChange={(event) => setReview(event.target.value)} />
            <Button type="submit" disabled={busy}>{de ? "Pošalji recenziju" : "Send review"}</Button>
          </form>
        ) : null}
        {data.review ? <p className="text-sm">{de ? "Vaša recenzija" : "Your review"}: {data.review.rating}/5 — {data.review.body}</p> : null}
      </div>
    </main>
  );
}
