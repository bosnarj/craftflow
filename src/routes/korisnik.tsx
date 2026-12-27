import { createFileRoute, Link } from "@tanstack/react-router";
import { AuthForm } from "@/components/auth-form";

export const Route = createFileRoute("/korisnik")({
  head: () => ({ meta: [{ title: "Obični račun · CraftFlow" }] }),
  component: CustomerAccountPage,
});

function CustomerAccountPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-paper px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="font-serif text-2xl">
          CraftFlow
        </Link>
        <p className="mt-6 text-xs font-semibold tracking-[0.16em] text-accent uppercase">Za one koji trebaju uslugu</p>
        <div className="mt-3 rounded-3xl border border-line bg-surface p-6 shadow-card">
          <h1 className="font-serif text-3xl">Prijava</h1>
          <p className="mt-2 text-sm leading-6 text-ink-soft">
            Korisnički račun. Ovdje se prijavljujete, spremate majstore i pratite zahtjeve. Ovo nije račun za obrt.
          </p>
          <AuthForm kind="customer" />
        </div>
        <p className="mt-4 text-sm text-ink-soft">
          Imate firmu ili obrt?{" "}
          <Link to="/obrt" className="font-semibold text-ink">
            Poslovni račun je na zasebnoj stranici.
          </Link>
        </p>
      </div>
    </main>
  );
}
