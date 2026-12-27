import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Odaberite račun · CraftFlow" }] }),
  component: ChooseAccount,
});

function ChooseAccount() {
  return (
    <main className="grid min-h-screen place-items-center bg-paper px-4 py-10">
      <div className="grid w-full max-w-3xl gap-4">
        <Link to="/" className="font-serif text-2xl">
          CraftFlow
        </Link>
        <h1 className="font-serif text-4xl">Dva odvojena računa</h1>
        <p className="max-w-xl text-sm leading-6 text-ink-soft">
          Prijava i registracija nisu na istoj tipki. Odaberite tko ste, pa tek onda otvorite račun.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <Link to="/korisnik" className="rounded-3xl border border-line bg-surface p-6 shadow-card">
            <p className="text-xs font-semibold tracking-[0.14em] text-accent uppercase">Trebam uslugu</p>
            <h2 className="mt-2 font-serif text-3xl">Obični račun</h2>
            <p className="mt-2 text-sm leading-6 text-ink-soft">Za ljude koji traže majstora, šalju fotografije i prate zahtjev.</p>
          </Link>
          <Link to="/obrt" className="rounded-3xl border border-ink bg-ink p-6 text-paper shadow-card">
            <p className="text-xs font-semibold tracking-[0.14em] text-accent-ink uppercase">Imam obrt</p>
            <h2 className="mt-2 font-serif text-3xl">Poslovni račun</h2>
            <p className="mt-2 text-sm leading-6 text-paper/80">Za majstore i firme. Profil, kalendar i dolazni poslovi.</p>
          </Link>
        </div>
      </div>
    </main>
  );
}
