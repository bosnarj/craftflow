import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { answerLead, listLeads, sendLeadMessage } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { categoryLabel } from "@/lib/craftflow/labels";
import { useLocale } from "@/lib/craftflow/locale";
import { Button, Field, Input, Textarea } from "@/components/ui";

export const Route = createFileRoute("/app/upiti")({ component: LeadsPage });

function LeadsPage() {
  const { locale } = useLocale();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listLeads>>>([]);
  const [price, setPrice] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<Record<string, string>>({});
  const [start, setStart] = useState<Record<string, string>>({});
  const [note, setNote] = useState<Record<string, string>>({});

  function load() {
    listLeads().then(setRows).catch((error) => toast.error(errorText(error)));
  }
  useEffect(load, []);

  function reply(id: string, decision: "offer" | "pass") {
    answerLead({
      data: {
        id,
        decision,
        priceEuros: Number(price[id] || 0),
        message: message[id] ?? "",
        startText: start[id] ?? "",
      },
    })
      .then(() => {
        toast.success(decision === "offer" ? "Ponuda je poslana." : "Upit je preskočen.");
        load();
      })
      .catch((error) => toast.error(errorText(error)));
  }

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="font-serif text-4xl">Upiti u vašem krugu</h1>
        <p className="mt-1 max-w-xl text-sm leading-6 text-ink-soft">
          Kupac je poslao jedan opis. Vi odlučujete želite li dati cijenu. Ako vas odabere, posao ulazi u zahtjeve.
        </p>
      </div>
      {rows.length === 0 ? <p className="text-sm text-ink-soft">Još nema upita za vašu struku i područje.</p> : null}
      {rows.map((row) => (
        <article key={row.id} className="grid gap-3 rounded-2xl border border-line bg-surface p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold tracking-wide text-ink-soft uppercase">{categoryLabel(locale, row.category)} · {row.place} · {row.radiusKm} km</p>
              <h2 className="font-serif text-2xl">{row.title}</h2>
            </div>
            <p className="text-sm font-semibold">{row.status === "pending" ? "Čeka odgovor" : row.status === "offered" ? "Ponuda poslana" : row.status === "accepted" ? "Odabrani ste" : row.status === "passed" ? "Preskočeno" : "Zatvoreno"}</p>
          </div>
          <p className="text-sm leading-6">{row.description}</p>
          {row.details ? <p className="whitespace-pre-wrap text-sm leading-6 text-ink-soft">{row.details}</p> : null}
          {row.whenText ? <p className="text-sm text-ink-soft">Termin: {row.whenText}</p> : null}
          <p className="text-sm">{row.name} · {row.phone} · {row.email}</p>
          {row.status === "pending" && row.inquiryStatus === "open" ? (
            <div className="grid gap-2">
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Cijena u eurima, nije obavezna"><Input value={price[row.id] ?? ""} onChange={(event) => setPrice({ ...price, [row.id]: event.target.value })} /></Field>
                <Field label="Kad možete početi"><Input value={start[row.id] ?? ""} onChange={(event) => setStart({ ...start, [row.id]: event.target.value })} /></Field>
              </div>
              <Field label="Što nudite"><Textarea value={message[row.id] ?? ""} onChange={(event) => setMessage({ ...message, [row.id]: event.target.value })} /></Field>
              <div className="flex gap-2">
                <Button type="button" onClick={() => reply(row.id, "offer")}>Pošalji ponudu</Button>
                <Button type="button" variant="secondary" onClick={() => reply(row.id, "pass")}>Preskoči</Button>
              </div>
            </div>
          ) : row.message ? <p className="text-sm text-ink-soft">Vaša poruka: {row.message}</p> : null}
          {row.messages.length ? (
            <ul className="grid gap-2">
              {row.messages.map((item) => (
                <li key={item.id} className="rounded-xl bg-paper px-3 py-2 text-sm">
                  <span className="font-semibold">{item.from === "business" ? "Vi" : row.name}. </span>
                  {item.body}
                </li>
              ))}
            </ul>
          ) : null}
          {row.status === "offered" || row.status === "accepted" ? (
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const body = (note[row.id] ?? "").trim();
                if (body.length < 2) return;
                sendLeadMessage({ data: { offerId: row.id, body } })
                  .then(() => {
                    setNote({ ...note, [row.id]: "" });
                    load();
                  })
                  .catch((error) => toast.error(errorText(error)));
              }}
            >
              <Input value={note[row.id] ?? ""} onChange={(event) => setNote({ ...note, [row.id]: event.target.value })} placeholder="Dodatna poruka kupcu" />
              <Button type="submit" variant="secondary">Pošalji</Button>
            </form>
          ) : null}
        </article>
      ))}
    </div>
  );
}
