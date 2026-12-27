import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { createBlock, createManual, listCalendar, removeAppointment } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { formatWhen } from "@/lib/craftflow/format";
import { useLocale } from "@/lib/craftflow/locale";
import { useWorkspace } from "@/components/chrome";
import { Badge, Button, Field, Input } from "@/components/ui";

export const Route = createFileRoute("/app/calendar")({ component: CalendarPage });

function CalendarPage() {
  const { data } = useWorkspace();
  const { locale } = useLocale();
  const de = locale === "de";
  const [cursor, setCursor] = useState(() => new Date());
  const [view, setView] = useState<"day" | "week" | "month">("week");
  const [events, setEvents] = useState<Awaited<ReturnType<typeof listCalendar>>>([]);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("09:00");
  const [blockStart, setBlockStart] = useState("");
  const [blockEnd, setBlockEnd] = useState("");

  const range = useMemo(() => {
    const start = new Date(cursor);
    if (view === "week") {
      const day = start.getDay();
      start.setDate(start.getDate() - day);
    } else if (view === "month") {
      start.setDate(1);
    }
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + (view === "day" ? 1 : view === "week" ? 7 : 35));
    return { from: start.toISOString(), to: end.toISOString(), start };
  }, [cursor, view]);

  function load() {
    listCalendar({ data: { from: range.from, to: range.to } }).then(setEvents).catch((error) => toast.error(errorText(error)));
  }
  useEffect(() => {
    load();
  }, [range.from, range.to]);

  const days = Array.from({ length: view === "day" ? 1 : view === "week" ? 7 : 35 }, (_, index) => {
    const day = new Date(range.start);
    day.setDate(day.getDate() + index);
    return day;
  });

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-4xl">{de ? "Kalendar" : "Calendar"}</h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setCursor(new Date(cursor.getTime() - (view === "day" ? 1 : view === "week" ? 7 : 30) * 86400_000))}>{de ? "Natrag" : "Prev"}</Button>
          {(["day", "week", "month"] as const).map((mode) => (
            <Button key={mode} variant={view === mode ? "primary" : "secondary"} onClick={() => setView(mode)}>
              {mode === "day" ? (de ? "Dan" : "Day") : mode === "week" ? (de ? "Tjedan" : "Week") : de ? "Mjesec" : "Month"}
            </Button>
          ))}
          <Button variant="secondary" onClick={() => setCursor(new Date(cursor.getTime() + (view === "day" ? 1 : view === "week" ? 7 : 30) * 86400_000))}>{de ? "Dalje" : "Next"}</Button>
        </div>
      </div>
      <div className={`grid gap-2 ${view === "day" ? "grid-cols-1" : "grid-cols-7"}`}>
        {days.map((day) => {
          const key = day.toDateString();
          const items = events.filter((event) => event.startsAt && new Date(event.startsAt).toDateString() === key);
          return (
            <div key={key} className={`rounded-2xl border border-line bg-surface p-2 ${view === "day" ? "min-h-48" : "min-h-16 sm:min-h-28"}`}>
              <p className="text-[10px] font-semibold text-ink-soft sm:text-xs">{day.toLocaleDateString(de ? "hr-HR" : "en-GB", { weekday: view === "month" ? "narrow" : "short", day: "numeric" })}</p>
              <div className="mt-2 grid gap-1">
                {items.map((event) => (
                  <div key={event.id} className="rounded-lg bg-paper p-1.5 text-xs">
                    <p className="font-semibold leading-4">{event.type === "block" ? (de ? "Blok" : "Blocked") : event.type === "inspection" ? (de ? "Obilazak" : "Inspection") : event.title}</p>
                    {event.startsAt && event.type !== "block" && view !== "month" ? <p className="hidden sm:block">{formatWhen(event.startsAt, data.business.timezone, locale)}</p> : null}
                    {data.role !== "employee" ? (
                      <button type="button" className="font-semibold text-bad" aria-label={de ? "Ukloni" : "Remove"} onClick={() => removeAppointment({ data: { id: event.id } }).then(load).catch((error) => toast.error(errorText(error)))}>
                        ×
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {data.role !== "employee" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <form className="grid gap-2 rounded-2xl border border-line bg-surface p-4" onSubmit={(event) => {
            event.preventDefault();
            createManual({ data: { title, date, time, durationMin: 60 } }).then(() => { toast.success(de ? "Termin je dodan." : "Appointment created."); load(); }).catch((error) => toast.error(errorText(error)));
          }}>
            <h2 className="font-semibold">{de ? "Ručni termin" : "Manual appointment"}</h2>
            <Field label={de ? "Naslov" : "Title"}><Input value={title} onChange={(event) => setTitle(event.target.value)} required /></Field>
            <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
            <Input type="time" value={time} onChange={(event) => setTime(event.target.value)} required />
            <Button type="submit">{de ? "Dodaj" : "Create"}</Button>
          </form>
          <form className="grid gap-2 rounded-2xl border border-line bg-surface p-4" onSubmit={(event) => {
            event.preventDefault();
            createBlock({ data: { startDate: blockStart, endDate: blockEnd || blockStart, title: de ? "Nedostupno" : "Unavailable" } }).then(() => { toast.success(de ? "Dani su blokirani." : "Dates blocked."); load(); }).catch((error) => toast.error(errorText(error)));
          }}>
            <h2 className="font-semibold">{de ? "Blokiraj dane" : "Block dates"}</h2>
            <Input type="date" value={blockStart} onChange={(event) => setBlockStart(event.target.value)} required />
            <Input type="date" value={blockEnd} onChange={(event) => setBlockEnd(event.target.value)} />
            <p className="text-xs text-ink-soft">{de ? "Obilasci i potvrđeni poslovi ostaju odvojeni na popisu." : "Inspections and confirmed jobs stay distinct in the list."}</p>
            <Button type="submit" variant="secondary">{de ? "Blokiraj" : "Block"}</Button>
          </form>
        </div>
      ) : null}
      <div className="flex gap-2 text-xs">
        <Badge tone="accent">{de ? "Posao" : "Job"}</Badge>
        <Badge tone="warn">{de ? "Obilazak" : "Inspection"}</Badge>
        <Badge>{de ? "Blok" : "Block"}</Badge>
      </div>
    </div>
  );
}
