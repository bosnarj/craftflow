import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { errorText } from "@/lib/craftflow/errors";
import { Button, Field, Input } from "@/components/ui";

type Search = { token?: string; za?: "obrt" | "korisnik" };

export const Route = createFileRoute("/nova-lozinka")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    token: typeof search.token === "string" && search.token ? search.token : undefined,
    za: search.za === "obrt" ? "obrt" : "korisnik",
  }),
  head: () => ({ meta: [{ title: "Nova lozinka · CraftFlow" }] }),
  component: NewPasswordPage,
});

function NewPasswordPage() {
  const { token, za } = Route.useSearch();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const back = za === "obrt" ? "/obrt" : "/korisnik";

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ newPassword: password, token }),
      });
      const body = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) throw new Error(body?.message || "Poveznica nije valjana ili je istekla.");
      toast.success("Lozinka je promijenjena. Prijavite se.");
      await navigate({ to: back });
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-paper px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-card">
        <h1 className="font-serif text-3xl">Nova lozinka</h1>
        {token ? (
          <form className="mt-5 grid gap-3" onSubmit={(event) => void onSubmit(event)}>
            <Field label="Nova lozinka" hint="Najmanje 8 znakova">
              <Input type="password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />
            </Field>
            <Button type="submit" disabled={busy}>{busy ? "…" : "Spremi lozinku"}</Button>
          </form>
        ) : (
          <p className="mt-3 text-sm text-ink-soft">Nedostaje poveznica za reset. Zatražite novu.</p>
        )}
        <Link to={back} className="mt-4 inline-block text-sm font-semibold text-accent">Natrag na prijavu</Link>
      </div>
    </main>
  );
}
