import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { authClient, authEnabled, GROK_PROVIDERS, signIn } from "@/lib/auth/client";
import { errorText } from "@/lib/craftflow/errors";
import { getWorkspace } from "@/lib/craftflow/api";
import { Button, Field, Input } from "@/components/ui";

function remember(data: unknown) {
  if (!data || typeof data !== "object" || !("token" in data)) return;
  const token = (data as { token?: string | null }).token;
  if (token) window.sessionStorage.setItem("grok-auth.bearer-token", token);
}

export function AuthForm({ kind }: { kind: "customer" | "business" }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const business = kind === "business";

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "up") {
        const result = await authClient.signUp.email({
          email,
          password,
          name,
          callbackURL: business ? "/onboarding" : "/account",
        });
        if (result.error) throw new Error(result.error.message);
        remember(result.data);
      } else {
        const result = await authClient.signIn.email({
          email,
          password,
          callbackURL: business ? "/app" : "/account",
        });
        if (result.error) throw new Error(result.error.message);
        remember(result.data);
      }
      await authClient.getSession();
      if (business) {
        const workspace = await getWorkspace().catch(() => null);
        if (workspace && "business" in workspace && workspace.business) {
          await navigate({ to: "/app" });
        } else {
          await navigate({ to: "/onboarding" });
        }
      } else {
        await navigate({ to: "/account" });
      }
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className="mt-2 text-sm leading-6 text-ink-soft">
        E-pošta i lozinka ostaju na vašem računu. Lozinku kasnije mijenjate u postavkama. Slanje nove lozinke e-poštom radi tek kad je povezan mail servis.
      </p>
      {authEnabled ? (
        <form className="mt-5 grid gap-3" onSubmit={(event) => void onSubmit(event)}>
          {mode === "up" ? (
            <Field label={business ? "Ime vlasnika" : "Ime i prezime"}>
              <Input value={name} onChange={(event) => setName(event.target.value)} required />
            </Field>
          ) : null}
          <Field label="E-pošta">
            <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" />
          </Field>
          <Field label="Lozinka" hint="Najmanje 8 znakova">
            <Input type="password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete={mode === "up" ? "new-password" : "current-password"} />
          </Field>
          <Button type="submit" disabled={busy}>
            {busy ? "…" : mode === "up" ? (business ? "Otvori poslovni račun" : "Otvori obični račun") : "Prijavi se"}
          </Button>
        </form>
      ) : (
        <p className="mt-4 text-sm">Prijava je isključena.</p>
      )}
      {mode === "in" ? (
        <Link to="/zaboravljena-lozinka" search={{ za: business ? "obrt" : "korisnik" }} className="mt-3 inline-block text-sm font-semibold text-accent">
          Zaboravljena lozinka
        </Link>
      ) : null}
      <div className="mt-4 grid gap-2">
        {GROK_PROVIDERS.map((provider) => (
          <Button
            key={provider.providerId}
            type="button"
            variant="secondary"
            onClick={() => void signIn(provider.providerId, { callbackURL: business ? "/onboarding" : "/account" })}
          >
            Nastavi s {provider.label}
          </Button>
        ))}
      </div>
      <button type="button" className="mt-4 text-sm font-semibold text-accent" onClick={() => setMode(mode === "up" ? "in" : "up")}>
        {mode === "up" ? "Već imam ovaj račun" : business ? "Nemam poslovni račun" : "Nemam obični račun"}
      </button>
    </>
  );
}
