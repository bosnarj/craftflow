import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { assignBooking, decide, getBooking, listTeam, markReviewing, saveNote } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { formatWhen, googleCalendarLink, money } from "@/lib/craftflow/format";
import { problemLabel, statusLabel, urgencyLabel } from "@/lib/craftflow/labels";
import { useLocale } from "@/lib/craftflow/locale";
import { useWorkspace } from "@/components/chrome";
import { Badge, Button, Field, Input, statusTone, Textarea } from "@/components/ui";

export const Route = createFileRoute("/app/requests/$id")({ component: RequestDetail });

type Booking = Awaited<ReturnType<typeof getBooking>>;

function RequestDetail() {
  const { id } = Route.useParams();
  const { data, reload } = useWorkspace();
  const { locale } = useLocale();
  const de = locale === "de";
  const [booking, setBooking] = useState<Booking | null>(null);
  const [team, setTeam] = useState<Awaited<ReturnType<typeof listTeam>>>([]);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("09:00");
  const [note, setNote] = useState("");
  const [info, setInfo] = useState("");
  const [reason, setReason] = useState("");
  const [slots, setSlots] = useState([{ date: "", time: "10:00" }]);
  const [busy, setBusy] = useState(false);

  async function load() {
    const next = await getBooking({ data: { id } });
    setBooking(next);
    setNote(next.internalNotes);
    if (next.preferredDate) setDate(next.preferredDate);
    if (next.preferredTime) setTime(next.preferredTime);
  }

  useEffect(() => {
    load().catch((error) => toast.error(errorText(error)));
    markReviewing({ data: { id } }).catch(() => undefined);
    listTeam().then(setTeam).catch(() => undefined);
  }, [id]);

  async function run(decision: {
    action: string;
    date?: string;
    time?: string;
    message?: string;
    reason?: string;
    slots?: { date: string; time: string }[];
    note?: string;
    appointmentId?: string;
    employeeId?: string | null;
  }) {
    setBusy(true);
    try {
      await decide({ data: { id, decision } });
      toast.success(de ? "Spremljeno." : "Saved.");
      await load();
      await reload();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  if (!booking) return <p className="text-sm text-ink-soft">{de ? "Učitavanje…" : "Loading…"}</p>;
  const closed = ["declined", "cancelled", "completed"].includes(booking.status);
  const canManage = data.role !== "employee";
  const deciding = canManage && !closed && !["confirmed", "in_progress"].includes(booking.status);

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/app/requests" className="text-sm font-semibold text-accent">{de ? "Svi zahtjevi" : "All requests"}</Link>
          <h1 className="mt-1 font-serif text-4xl">{booking.title}</h1>
          <p className="text-sm text-ink-soft">{booking.reference} · {booking.serviceName}</p>
        </div>
        <Badge tone={statusTone(booking.status)}>{statusLabel(locale, booking.status)}</Badge>
      </div>

      {deciding ? (
        <div className="grid gap-3 lg:grid-cols-2">
          <section className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="font-semibold">{de ? "Potvrdi posao" : "Confirm job"}</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
              <Input type="time" value={time} onChange={(event) => setTime(event.target.value)} />
            </div>
            <Button className="mt-3" disabled={busy} onClick={() => void run({ action: "confirm", date, time, note })}>{de ? "Potvrdi termin" : "Confirm appointment"}</Button>
          </section>
          <section className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="font-semibold">{de ? "Traži više podataka" : "Request more information"}</h2>
            <Textarea className="mt-3" value={info} onChange={(event) => setInfo(event.target.value)} placeholder={de ? "Koje fotografije ili mjere nedostaju?" : "Which photos or measurements are missing?"} />
            <Button className="mt-3" variant="secondary" disabled={busy} onClick={() => void run({ action: "info", message: info })}>{de ? "Pitaj kupca" : "Ask the customer"}</Button>
          </section>
          <section className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="font-semibold">{de ? "Ponudi obilazak" : "Offer an inspection"}</h2>
            <div className="mt-3 grid gap-2">
              {slots.map((slot, index) => (
                <div key={index} className="grid grid-cols-2 gap-2">
                  <Input type="date" value={slot.date} onChange={(event) => setSlots((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, date: event.target.value } : item))} />
                  <Input type="time" value={slot.time} onChange={(event) => setSlots((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, time: event.target.value } : item))} />
                </div>
              ))}
              <button type="button" className="text-left text-sm font-semibold text-accent" onClick={() => setSlots((current) => current.length < 4 ? [...current, { date: "", time: "10:00" }] : current)}>
                {de ? "Još jedan termin" : "Add another time"}
              </button>
            </div>
            <Button className="mt-3" variant="secondary" disabled={busy} onClick={() => void run({ action: "inspection", slots: slots.filter((slot) => slot.date && slot.time) })}>
              {de ? "Pošalji termine" : "Send times"}
            </Button>
          </section>
          <section className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="font-semibold">{de ? "Odbij" : "Decline"}</h2>
            <Textarea className="mt-3" value={reason} onChange={(event) => setReason(event.target.value)} />
            <Button className="mt-3" variant="danger" disabled={busy} onClick={() => void run({ action: "decline", reason })}>{de ? "Odbij zahtjev" : "Decline request"}</Button>
          </section>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {booking.status === "confirmed" || booking.status === "in_progress" ? (
          <Button variant="secondary" disabled={busy} onClick={() => void run({ action: "progress" })}>{de ? "U tijeku" : "Mark in progress"}</Button>
        ) : null}
        {["confirmed", "in_progress", "awaiting_confirmation"].includes(booking.status) ? (
          <Button disabled={busy} onClick={() => void run({ action: "complete" })}>{de ? "Označi kao završeno" : "Mark completed"}</Button>
        ) : null}
        {!closed && canManage ? <Button variant="ghost" disabled={busy} onClick={() => void run({ action: "cancel" })}>{de ? "Otkaži" : "Cancel"}</Button> : null}
      </div>

      {booking.appointments.filter((appt) => appt.status === "scheduled").map((appt) => (
        <div key={appt.id} className="rounded-2xl border border-line bg-surface p-4 text-sm">
          <p className="font-semibold">{appt.type === "inspection" ? (de ? "Obilazak" : "Inspection") : de ? "Termin" : "Appointment"} · {appt.startsAt ? formatWhen(appt.startsAt, data.business.timezone, locale) : ""}</p>
          <a
            className="mt-2 inline-flex font-semibold text-accent"
            href={googleCalendarLink({
              title: `${booking.serviceName} · ${booking.contactName}`,
              start: appt.startsAt ?? "",
              end: appt.endsAt ?? "",
              details: `${booking.reference}\n${booking.contactPhone}\n${booking.description}`,
              location: `${booking.street}, ${booking.postalCode} ${booking.city}`,
            })}
            target="_blank"
            rel="noreferrer"
          >
            {de ? "Otvori u Google kalendaru" : "Open in Google Calendar"}
          </a>
          <div className="mt-2 flex flex-wrap gap-2">
            <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            <Input type="time" value={time} onChange={(event) => setTime(event.target.value)} />
            <Button variant="secondary" disabled={busy} onClick={() => void run({ action: "reschedule", appointmentId: appt.id, date, time })}>{de ? "Pomakni" : "Reschedule"}</Button>
          </div>
        </div>
      ))}

      <section className="grid gap-2 rounded-2xl border border-line bg-surface p-4 text-sm">
        <p><span className="font-semibold">{booking.contactName}</span> · {booking.contactEmail} · {booking.contactPhone} · {booking.contactMethod}</p>
        <p>{booking.street}, {booking.postalCode} {booking.city}</p>
        {booking.directions ? <p>{booking.directions}</p> : null}
        <p className="text-ink-soft">{problemLabel(locale, booking.problemType)} · {urgencyLabel(locale, booking.urgency)} · {booking.preferredDate} {booking.preferredTime}</p>
        {booking.budgetMin != null || booking.budgetMax != null ? (
          <p>{money(booking.budgetMin, data.business.currency, locale)} – {money(booking.budgetMax, data.business.currency, locale)}</p>
        ) : null}
        <p className="leading-6">{booking.description}</p>
        {canManage && data.entitlements.team ? (
          <Field label={de ? "Dodijeli" : "Assign"}>
            <select
              className="min-h-11 rounded-xl border border-line bg-surface px-3"
              value={booking.assignedEmployeeId ?? ""}
              onChange={(event) => {
                assignBooking({ data: { id, employeeId: event.target.value || null } })
                  .then(() => load())
                  .catch((error) => toast.error(errorText(error)));
              }}
            >
              <option value="">{de ? "Nitko" : "Unassigned"}</option>
              {team.filter((person) => person.active).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
          </Field>
        ) : null}
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        {booking.files.map((file) => (
          <figure key={file.id} className="overflow-hidden rounded-2xl border border-line bg-surface">
            {file.kind === "video" ? <video src={file.dataUrl} controls className="w-full" /> : <img src={file.dataUrl} alt={file.caption} className="max-h-80 w-full object-cover" />}
            <figcaption className="flex items-center justify-between gap-2 p-3 text-sm">
              <span>{file.caption}</span>
              <a className="font-semibold text-accent" href={file.dataUrl} download>{de ? "Preuzmi" : "Download"}</a>
            </figcaption>
          </figure>
        ))}
      </div>

      <section className="grid gap-2">
        <h2 className="font-semibold">{de ? "Poruke" : "Messages"}</h2>
        {booking.messages.map((message) => (
          <article key={message.id} className="rounded-2xl border border-line bg-surface p-3 text-sm">
            <p className="text-xs font-semibold text-ink-soft">{message.author}</p>
            <p className="mt-1 leading-6">{message.body}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-2">
        <h2 className="font-semibold">{de ? "Interna bilješka" : "Internal note"}</h2>
        <Textarea value={note} onChange={(event) => setNote(event.target.value)} />
        <Button variant="secondary" onClick={() => saveNote({ data: { id, note } }).then(() => toast.success(de ? "Bilješka je spremljena." : "Note saved.")).catch((error) => toast.error(errorText(error)))}>
          {de ? "Spremi bilješku" : "Save note"}
        </Button>
      </section>
    </div>
  );
}
