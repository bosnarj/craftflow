import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { listBookings, listCalendar } from "@/lib/craftflow/api";
import { formatWhen } from "@/lib/craftflow/format";
import { statusLabel } from "@/lib/craftflow/labels";
import { useLocale } from "@/lib/craftflow/locale";
import { useWorkspace } from "@/components/chrome";
import { Badge, Card, statusTone } from "@/components/ui";

export const Route = createFileRoute("/app/")({ component: Overview });

function Overview() {
  const { data } = useWorkspace();
  const { locale } = useLocale();
  const de = locale === "de";
  const [requests, setRequests] = useState<Awaited<ReturnType<typeof listBookings>>>([]);
  const [events, setEvents] = useState<Awaited<ReturnType<typeof listCalendar>>>([]);
  useEffect(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 7 * 86400_000);
    listBookings({ data: {} }).then(setRequests).catch(() => undefined);
    listCalendar({ data: { from: start.toISOString(), to: end.toISOString() } }).then(setEvents).catch(() => undefined);
  }, []);
  const counts = data.counts as Record<string, number>;
  const tiles = [
    [de ? "Novo" : "New", counts.new ?? 0],
    [de ? "Otvoreno" : "Pending", (counts.under_review ?? 0) + (counts.awaiting_info ?? 0) + (counts.inspection_required ?? 0)],
    [de ? "Potvrđeno" : "Confirmed", counts.confirmed ?? 0],
    [de ? "Ovaj tjedan" : "This week", data.upcoming],
  ];
  return (
    <div className="grid gap-5">
      <div>
        <h1 className="font-serif text-4xl">{data.business.name}</h1>
        <p className="mt-1 text-sm text-ink-soft">
          {data.entitlements.status === "trialing"
            ? de
              ? `Professional proba do ${data.entitlements.trialEndsAt ? new Date(data.entitlements.trialEndsAt).toLocaleDateString() : ""}`
              : `Professional trial until ${data.entitlements.trialEndsAt ? new Date(data.entitlements.trialEndsAt).toLocaleDateString() : ""}`
            : data.entitlements.plan}
          {" · "}
          {data.requestsThisMonth}
          {data.entitlements.requestsPerMonth ? ` / ${data.entitlements.requestsPerMonth}` : ""} {de ? "zahtjeva ovaj mjesec" : "requests this month"}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map(([label, value]) => (
          <Card key={String(label)} className="p-4">
            <p className="text-xs font-semibold text-ink-soft uppercase">{label}</p>
            <p className="mt-2 font-serif text-4xl">{value}</p>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{de ? "Zadnji zahtjevi" : "Latest requests"}</h2>
            <Link to="/app/requests" className="text-sm font-semibold text-accent">{de ? "Sve" : "All"}</Link>
          </div>
          <div className="mt-3 grid gap-2">
            {requests.slice(0, 5).map((request) => (
              <Link key={request.id} to="/app/requests/$id" params={{ id: request.id }} className="flex items-center justify-between gap-3 rounded-xl px-2 py-2 hover:bg-paper">
                <span>
                  <span className="block text-sm font-semibold">{request.title}</span>
                  <span className="text-xs text-ink-soft">{request.reference} · {request.contactName}</span>
                </span>
                <Badge tone={statusTone(request.status)}>{statusLabel(locale, request.status)}</Badge>
              </Link>
            ))}
            {requests.length === 0 ? <p className="text-sm text-ink-soft">{de ? "Još nema zahtjeva." : "No requests yet."}</p> : null}
          </div>
        </Card>
        <Card className="p-4">
          <h2 className="font-semibold">{de ? "Sljedeći termini" : "Upcoming"}</h2>
          <div className="mt-3 grid gap-2">
            {events.filter((event) => event.type !== "block").slice(0, 6).map((event) => (
              <p key={event.id} className="text-sm">
                <span className="font-semibold">{event.startsAt ? formatWhen(event.startsAt, data.business.timezone, locale) : ""}</span>
                <span className="text-ink-soft"> · {event.title}</span>
              </p>
            ))}
            {events.filter((event) => event.type !== "block").length === 0 ? <p className="text-sm text-ink-soft">{de ? "Nema termina." : "Nothing scheduled."}</p> : null}
          </div>
        </Card>
      </div>
    </div>
  );
}
