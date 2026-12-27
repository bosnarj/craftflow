import { createFileRoute, Link } from "@tanstack/react-router";
import { AuthForm } from "@/components/auth-form";

export const Route = createFileRoute("/obrt")({
  head: () => ({ meta: [{ title: "Poslovni račun · CraftFlow" }] }),
  component: BusinessAccountPage,
});

function BusinessAccountPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-ink px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="font-serif text-2xl text-paper">
          CraftFlow
        </Link>
        <p className="mt-6 text-xs font-semibold tracking-[0.16em] text-accent-ink uppercase">Samo za obrte i majstore</p>
        <div className="mt-3 rounded-3xl border border-line bg-surface p-6 shadow-card">
          <h1 className="font-serif text-3xl">Poslovni račun</h1>
          <p className="mt-2 text-sm leading-6 text-ink-soft">
            Profil, zahtjevi, kalendar i cijene. Ako trebate majstora za sebe, ovo nije ta stranica.
          </p>
          <AuthForm kind="business" />
        </div>
        <p className="mt-4 text-sm text-paper/80">
          Trebate uslugu?{" "}
          <Link to="/korisnik" className="font-semibold text-paper">
            Obični račun je odvojen.
          </Link>
        </p>
      </div>
    </main>
  );
}
