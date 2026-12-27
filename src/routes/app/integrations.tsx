import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { chooseCalendar, connectGoogle, disconnectGoogleAccount, integrations, rotateIcs } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { useLocale } from "@/lib/craftflow/locale";
import { useWorkspace } from "@/components/chrome";
import { Button } from "@/components/ui";

export const Route = createFileRoute("/app/integrations")({ component: IntegrationsPage });

function IntegrationsPage() {
  const { data } = useWorkspace();
  const { locale } = useLocale();
  const de = locale === "de";
  const [info, setInfo] = useState<Awaited<ReturnType<typeof integrations>> | null>(null);
  function load() { integrations().then(setInfo).catch((error) => toast.error(errorText(error))); }
  useEffect(() => { load(); }, []);
  return (
    <div className="grid gap-4">
      <h1 className="font-serif text-4xl">{de ? "Integracije" : "Integrations"}</h1>
      <section className="rounded-2xl border border-line bg-surface p-4">
        <h2 className="font-semibold">{de ? "CraftFlow kalendar" : "CraftFlow calendar"}</h2>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          {de
            ? "Termini se ovdje spremaju i provjeravaju se preklapanja. Svaki potvrđeni posao možete dodati u Google kalendar. Privatna datoteka kalendara dostupna je od Professional plana."
            : "Appointments are stored here and checked for overlaps. Each confirmed job can be added to Google Calendar. A private calendar file is available on Professional."}
        </p>
        {info?.icsUrl ? <p className="mt-2 break-all text-sm">{info.icsUrl}</p> : <p className="mt-2 text-sm text-ink-soft">{de ? "Nije uključeno u trenutni plan." : "Nije uključeno u trenutni plan."}</p>}
        {data.role === "owner" && data.entitlements.externalCalendar ? (
          <Button className="mt-3" variant="secondary" onClick={() => rotateIcs().then((next) => setInfo((current) => current ? { ...current, icsUrl: next.icsUrl } : current)).catch((error) => toast.error(errorText(error)))}>
            {de ? "Obnovi poveznicu kalendara" : "Rotate calendar link"}
          </Button>
        ) : null}
      </section>
      <section className="rounded-2xl border border-line bg-surface p-4">
        <h2 className="font-semibold">Google kalendar</h2>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          {info?.google.configured
            ? info.google.connected
              ? `${de ? "Povezano" : "Connected"}${info.google.email ? ` · ${info.google.email}` : ""}`
              : de ? "OAuth je postavljen. Povežite račun obrta." : "OAuth is configured. Connect this business's Google account."
            : de
              ? "Dvosmjerna sinkronizacija treba Google OAuth i ključ za šifriranje na poslužitelju. Dok toga nema, tokeni se ne spremaju. Poveznica jednim klikom i datoteka kalendara i dalje rade."
              : "Two-way sync needs Google OAuth and an encryption key on the server. Until those exist, no tokens are stored. One-click links and the calendar file still work."}
        </p>
        {info?.google.configured && data.role === "owner" ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {!info.google.connected ? (
              <Button onClick={() => connectGoogle().then((result) => { if (result.url) window.location.href = result.url; else toast.error(de ? "Nije postavljeno." : "Not configured."); }).catch((error) => toast.error(errorText(error)))}>
                {de ? "Poveži Google" : "Connect Google"}
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => disconnectGoogleAccount().then(load).catch((error) => toast.error(errorText(error)))}>{de ? "Odspoji" : "Disconnect"}</Button>
            )}
          </div>
        ) : null}
        {info && info.calendars.length > 0 ? (
          <label className="mt-3 grid gap-1 text-sm">
            {de ? "Kalendar" : "Calendar"}
            <select className="min-h-11 rounded-xl border border-line px-3" value={info.google.calendarId ?? ""} onChange={(event) => chooseCalendar({ data: { calendarId: event.target.value } }).then(load)}>
              {info.calendars.map((calendar) => <option key={calendar.id} value={calendar.id}>{calendar.name}</option>)}
            </select>
          </label>
        ) : null}
      </section>
      <section className="rounded-2xl border border-line bg-surface p-4 text-sm">
        <h2 className="font-semibold">E-mail</h2>
        <p className="mt-2 text-ink-soft">
          {info?.resend
            ? de ? "Transakcijska pošta ide preko Resenda." : "Transactional email is sending through Resend."
            : de ? "Bez Resenda sve poruke ostaju u zapisu pod Postavkama i na poveznici kupca. Tijek rada i dalje radi." : "Without Resend, every message stays in the log under Settings and on the customer link. The workflow still runs."}
        </p>
      </section>
    </div>
  );
}
