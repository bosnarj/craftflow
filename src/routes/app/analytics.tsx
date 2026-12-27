import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Area, AreaChart, Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { loadAnalytics } from "@/lib/craftflow/api";
import { useLocale } from "@/lib/craftflow/locale";
import { Card } from "@/components/ui";

export const Route = createFileRoute("/app/analytics")({ component: AnalyticsPage });

function AnalyticsPage() {
  const { locale } = useLocale();
  const de = locale === "de";
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Awaited<ReturnType<typeof loadAnalytics>> | null>(null);
  useEffect(() => { loadAnalytics({ data: { days } }).then(setData).catch(() => undefined); }, [days]);
  if (!data) return <p className="text-sm text-ink-soft">{de ? "Učitavanje…" : "Loading…"}</p>;
  const tiles = [
    [de ? "Posjete profilu" : "Profile visits", data.profile],
    [de ? "Pregledi usluga" : "Service visits", data.service],
    [de ? "Započeti obrasci" : "Form starts", data.formStarts],
    [de ? "Zahtjevi" : "Requests", data.requests],
    [de ? "Potvrđeno" : "Confirmed", data.confirmed],
    [de ? "Stopa" : "Conversion", `${data.conversion}%`],
  ];
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-4xl">{de ? "Analitika" : "Analytics"}</h1>
        <div className="flex gap-2">
          {[30, 90].map((value) => (
            <button key={value} type="button" className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold" onClick={() => setDays(value)}>{value}d</button>
          ))}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {tiles.map(([label, value]) => (
          <Card key={String(label)} className="p-4">
            <p className="text-xs font-semibold text-ink-soft uppercase">{label}</p>
            <p className="mt-2 font-serif text-3xl">{value}</p>
          </Card>
        ))}
      </div>
      {data.level === "basic" ? (
        <p className="text-sm text-ink-soft">{de ? "Tijekovi i izvori kreću od Professional plana." : "Trends and sources start on Professional."}</p>
      ) : (
        <Card className="h-72 p-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.series}>
              <XAxis dataKey="day" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Area dataKey="visits" name={de ? "Posjete" : "Visits"} stroke="#0e5bd7" fill="#e7efff" />
              <Area dataKey="requests" name={de ? "Zahtjevi" : "Requests"} stroke="#0d7a4f" fill="#e5f6ee" />
            </AreaChart>
          </ResponsiveContainer>
        </Card>
      )}
      {data.services.length > 0 ? (
        <Card className="h-64 p-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.services}>
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" name={de ? "Broj" : "Count"} fill="#0e5bd7" radius={6} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      ) : null}
      {data.sources.length > 0 ? (
        <div className="grid gap-2">
          <h2 className="font-semibold">{de ? "Izvori" : "Sources"}</h2>
          {data.sources.map((source) => <p key={source.source} className="text-sm">{source.source} · {source.count}</p>)}
        </div>
      ) : null}
    </div>
  );
}
