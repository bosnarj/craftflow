import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { inviteEmployee, listTeam, revokeEmployee } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { useLocale } from "@/lib/craftflow/locale";
import { useWorkspace } from "@/components/chrome";
import { Button, Field, Input, Select } from "@/components/ui";

export const Route = createFileRoute("/app/team")({ component: TeamPage });

function TeamPage() {
  const { data } = useWorkspace();
  const { locale } = useLocale();
  const de = locale === "de";
  const [team, setTeam] = useState<Awaited<ReturnType<typeof listTeam>>>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("employee");
  const [link, setLink] = useState("");
  function load() { listTeam().then(setTeam).catch((error) => toast.error(errorText(error))); }
  useEffect(() => { load(); }, []);
  return (
    <div className="grid gap-4">
      <h1 className="font-serif text-4xl">{de ? "Tim" : "Team"}</h1>
      {!data.entitlements.team ? <p className="max-w-lg text-sm leading-6 text-ink-soft">{de ? "Više zaposlenika je u Business planu. Professional proba ih ne uključuje." : "Multiple employees are on the Business plan. The Professional trial does not include seats."}</p> : null}
      {data.role === "owner" && data.entitlements.team ? (
        <form className="grid gap-2 rounded-2xl border border-line bg-surface p-4 md:grid-cols-4" onSubmit={(event) => {
          event.preventDefault();
          inviteEmployee({ data: { name, email, role } }).then((result) => { setLink(result.inviteLink); setName(""); setEmail(""); load(); }).catch((error) => toast.error(errorText(error)));
        }}>
          <Field label={de ? "Ime" : "Name"}><Input value={name} onChange={(event) => setName(event.target.value)} required /></Field>
          <Field label="E-mail"><Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></Field>
          <Field label={de ? "Uloga" : "Role"}>
            <Select value={role} onChange={(event) => setRole(event.target.value)}>
              <option value="employee">{de ? "Zaposlenik" : "Employee"}</option>
              <option value="admin">Admin</option>
            </Select>
          </Field>
          <div className="flex items-end"><Button type="submit">{de ? "Pozovi" : "Invite"}</Button></div>
        </form>
      ) : null}
      {link ? <p className="break-all text-sm">{de ? "Poveznica za pozivnicu" : "Invite link"}: {link}</p> : null}
      <div className="grid gap-2">
        {team.map((person) => (
          <article key={person.id} className="flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3">
            <div>
              <p className="font-semibold" style={{ color: person.color }}>{person.name}</p>
              <p className="text-xs text-ink-soft">{person.email} · {person.role === "owner" ? "Vlasnik" : person.role === "admin" ? "Admin" : "Zaposlenik"} · {person.status === "pending" ? "Na čekanju" : person.status === "revoked" ? "Opozvano" : person.status === "active" ? "Aktivno" : person.status}</p>
            </div>
            {data.role === "owner" && person.role !== "owner" ? (
              <Button variant="ghost" onClick={() => revokeEmployee({ data: { id: person.id } }).then(setTeam).catch((error) => toast.error(errorText(error)))}>{de ? "Ukloni" : "Remove"}</Button>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  );
}
