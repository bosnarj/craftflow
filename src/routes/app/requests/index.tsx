import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { listBookings } from "@/lib/craftflow/api";
import { statusLabel, urgencyLabel } from "@/lib/craftflow/labels";
import { STATUS_IDS } from "@/lib/craftflow/labels";
import { useLocale } from "@/lib/craftflow/locale";
import { useWorkspace } from "@/components/chrome";
import { Badge, Input, Select, statusTone } from "@/components/ui";

export const Route = createFileRoute("/app/requests/")({ component: Requests });

function Requests() {
  const { data } = useWorkspace();
  const { locale } = useLocale();
  const de = locale === "de";
  const [status, setStatus] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [urgency, setUrgency] = useState("");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listBookings>>>([]);
  const [mode, setMode] = useState<"cards" | "table">("cards");

  useEffect(() => {
    listBookings({ data: { status: status || undefined, serviceId: serviceId || undefined, urgency: urgency || undefined, q: q || undefined } })
      .then(setRows)
      .catch(() => setRows([]));
  }, [status, serviceId, urgency, q]);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-serif text-4xl">{de ? "Zahtjevi" : "Requests"}</h1>
        <button type="button" className="text-sm font-semibold text-accent" onClick={() => setMode(mode === "cards" ? "table" : "cards")}>
          {mode === "cards" ? (de ? "Tablica" : "Table") : de ? "Kartice" : "Cards"}
        </button>
      </div>
      <div className="grid gap-2 md:grid-cols-4">
        <Input placeholder={de ? "Pretraga" : "Search"} value={q} onChange={(event) => setQ(event.target.value)} />
        <Select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">{de ? "Svi statusi" : "All statuses"}</option>
          {STATUS_IDS.map((id) => <option key={id} value={id}>{statusLabel(locale, id)}</option>)}
        </Select>
        <Select value={serviceId} onChange={(event) => setServiceId(event.target.value)}>
          <option value="">{de ? "Sve usluge" : "All services"}</option>
          {data.services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
        </Select>
        <Select value={urgency} onChange={(event) => setUrgency(event.target.value)}>
          <option value="">{de ? "Svaka hitnost" : "Any urgency"}</option>
          {["emergency", "soon", "flexible"].map((id) => <option key={id} value={id}>{urgencyLabel(locale, id)}</option>)}
        </Select>
      </div>
      {mode === "table" ? (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs text-ink-soft">
              <tr>
                <th className="px-3 py-3">{de ? "Posao" : "Job"}</th>
                <th>{de ? "Kupac" : "Customer"}</th>
                <th>{de ? "Status" : "Status"}</th>
                <th>{de ? "Grad" : "City"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-line">
                  <td className="px-3 py-3"><Link to="/app/requests/$id" params={{ id: row.id }} className="font-semibold">{row.title}</Link><div className="text-xs text-ink-soft">{row.reference}</div></td>
                  <td>{row.contactName}</td>
                  <td><Badge tone={statusTone(row.status)}>{statusLabel(locale, row.status)}</Badge></td>
                  <td>{row.city}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-3">
          {rows.map((row) => (
            <Link key={row.id} to="/app/requests/$id" params={{ id: row.id }} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{row.title}</p>
                  <p className="text-xs text-ink-soft">{row.reference} · {row.serviceName} · {row.files} {de ? "datoteke" : "files"}</p>
                </div>
                <Badge tone={statusTone(row.status)}>{statusLabel(locale, row.status)}</Badge>
              </div>
              <p className="mt-2 text-sm text-ink-soft">{row.contactName} · {row.city} · {urgencyLabel(locale, row.urgency)}</p>
            </Link>
          ))}
        </div>
      )}
      {rows.length === 0 ? <p className="text-sm text-ink-soft">{de ? "Nema zahtjeva za ovaj filtar." : "No requests for this filter."}</p> : null}
    </div>
  );
}
