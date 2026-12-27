import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { listCustomers, saveCustomer } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { useLocale } from "@/lib/craftflow/locale";
import { Button, Field, Input } from "@/components/ui";

export const Route = createFileRoute("/app/customers/")({ component: Customers });

function Customers() {
  const { locale } = useLocale();
  const de = locale === "de";
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listCustomers>>>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  function load(query = q) {
    listCustomers({ data: { q: query } }).then(setRows).catch((error) => toast.error(errorText(error)));
  }
  useEffect(() => { load(); }, [q]);

  return (
    <div className="grid gap-4">
      <h1 className="font-serif text-4xl">{de ? "Kupci" : "Customers"}</h1>
      <Input placeholder={de ? "Pretraga" : "Search"} value={q} onChange={(event) => setQ(event.target.value)} />
      <form className="grid gap-2 rounded-2xl border border-line bg-surface p-4 md:grid-cols-4" onSubmit={(event) => {
        event.preventDefault();
        saveCustomer({ data: { name, email, phone } })
          .then((saved) => navigate({ to: "/app/customers/$id", params: { id: saved.id } }))
          .catch((error) => toast.error(errorText(error)));
      }}>
        <Field label={de ? "Ime" : "Name"}><Input value={name} onChange={(event) => setName(event.target.value)} required /></Field>
        <Field label="E-mail"><Input value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
        <Field label={de ? "Telefon" : "Phone"}><Input value={phone} onChange={(event) => setPhone(event.target.value)} /></Field>
        <div className="flex items-end"><Button type="submit">{de ? "Dodaj" : "Add"}</Button></div>
      </form>
      <div className="grid gap-2">
        {rows.map((row) => (
          <Link key={row.id} to="/app/customers/$id" params={{ id: row.id }} className="flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3">
            <span>
              <span className="block font-semibold">{row.name}</span>
              <span className="text-xs text-ink-soft">{row.email} {row.phone}</span>
            </span>
            <span className="text-sm text-ink-soft">{row.jobs} {de ? "poslova" : "jobs"}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
