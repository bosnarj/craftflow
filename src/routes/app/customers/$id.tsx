import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { getCustomer, saveCustomer } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { statusLabel } from "@/lib/craftflow/labels";
import { useLocale } from "@/lib/craftflow/locale";
import { Button, Field, Input, Textarea } from "@/components/ui";

export const Route = createFileRoute("/app/customers/$id")({ component: CustomerPage });

function CustomerPage() {
  const { id } = Route.useParams();
  const { locale } = useLocale();
  const de = locale === "de";
  const [customer, setCustomer] = useState<Awaited<ReturnType<typeof getCustomer>> | null>(null);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    getCustomer({ data: { id } }).then((next) => { setCustomer(next); setNotes(next.notes); }).catch((error) => toast.error(errorText(error)));
  }, [id]);
  if (!customer) return <p className="text-sm text-ink-soft">{de ? "Učitavanje…" : "Loading…"}</p>;
  return (
    <div className="grid gap-4">
      <Link to="/app/customers" className="text-sm font-semibold text-accent">{de ? "Svi kupci" : "All customers"}</Link>
      <h1 className="font-serif text-4xl">{customer.name}</h1>
      <p className="text-sm text-ink-soft">{customer.email} · {customer.phone}<br />{customer.street} {customer.postalCode} {customer.city}</p>
      <Field label={de ? "Interna bilješka" : "Internal notes"}>
        <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
      </Field>
      <Button onClick={() => saveCustomer({ data: { id, name: customer.name, email: customer.email ?? "", phone: customer.phone ?? "", street: customer.street ?? "", city: customer.city ?? "", postalCode: customer.postalCode ?? "", notes } }).then(() => toast.success(de ? "Spremljeno." : "Saved.")).catch((error) => toast.error(errorText(error)))}>
        {de ? "Spremi" : "Save"}
      </Button>
      <h2 className="font-semibold">{de ? "Poslovi" : "Jobs"}</h2>
      {customer.jobs.map((job) => (
        <Link key={job.id} to="/app/requests/$id" params={{ id: job.id }} className="rounded-xl border border-line bg-surface px-3 py-2 text-sm">
          {job.reference} · {job.title} · {statusLabel(locale, job.status)}
        </Link>
      ))}
    </div>
  );
}
