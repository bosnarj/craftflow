import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { resetHint } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { Button, Field, Input } from "@/components/ui";

type Search = { za?: "obrt" | "korisnik" };

export const Route = createFileRoute("/zaboravljena-lozinka")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    za: search.za === "obrt" ? "obrt" : "korisnik",
  }),
  head: () => ({ meta: [{ title: "Zaboravljena lozinka · CraftFlow" }] }),
  component: ForgotPage,
});

function ForgotPage() {
  const { za } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [emailed, setEmailed] = useState(false);
  const back = za === "obrt" ? "/obrt" : "/korisnik";

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setToken(null);
    try {
      const response = await fetch("/api/auth/request-password-reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, redirectTo: `${window.location.origin}/nova-lozinka` }),
      });
      if (!response.ok) throw new Error("Reset lozinke trenutačno nije dostupan.");
      let hint = await resetHint({ data: { email } });
      for (let i = 0; i < 4 && !hint.token && !hint.emailed; i += 1) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        hint = await resetHint({ data: { email } });
      }
      setEmailed(hint.emailed);
      setToken(hint.token);
      toast.success(hint.emailed ? "Ako račun postoji, poslali smo e-poštu." : "Ako račun postoji, poveznica je ispod.");
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={`grid min-h-screen place-items-center px-4 py-10 ${za === "obrt" ? "bg-ink" : "bg-paper"}`}>
      <div className="w-full max-w-md">
        <Link to={back} className={`font-serif text-2xl ${za === "obrt" ? "text-paper" : ""}`}>
          CraftFlow
        </Link>
        <div className="mt-6 rounded-3xl border border-line bg-surface p-6 shadow-card">
          <p className="text-xs font-semibold tracking-[0.14em] text-accent uppercase">{za === "obrt" ? "Poslovni račun" : "Korisnički račun"}</p>
          <h1 className="mt-2 font-serif text-3xl">Zaboravljena lozinka</h1>
          <p className="mt-2 text-sm leading-6 text-ink-soft">
            Unesite e-poštu tog računa. Ako je mail spojen, stiže poruka. Inače se poveznica pokaže ovdje.
          </p>
          <form className="mt-5 grid gap-3" onSubmit={(event) => void onSubmit(event)}>
            <Field label="E-pošta">
              <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </Field>
            <Button type="submit" disabled={busy}>{busy ? "…" : "Pošalji poveznicu"}</Button>
          </form>
          {token ? (
            <Link to="/nova-lozinka" search={{ token, za }} className="mt-4 inline-block text-sm font-semibold text-accent">
              Postavite novu lozinku
            </Link>
          ) : null}
          {emailed ? <p className="mt-4 text-sm text-ink-soft">Provjerite sandučić. Poveznica vrijedi jedan sat.</p> : null}
        </div>
      </div>
    </main>
  );
}
