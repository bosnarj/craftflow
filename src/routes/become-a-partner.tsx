import { createFileRoute, Link } from "@tanstack/react-router";
import { MarketingHeader } from "@/components/chrome";
import { useLocale } from "@/lib/craftflow/locale";

export const Route = createFileRoute("/become-a-partner")({
  head: () => ({
    meta: [
      { title: "Za obrte · CraftFlow" },
      { name: "description", content: "Otvorite profil obrta i primajte upite iz svog radijusa." },
    ],
  }),
  component: PartnerLanding,
});

function PartnerLanding() {
  const { locale } = useLocale();
  const de = locale === "de";
  const points = de
    ? [
        "Upiti iz vašeg radijusa stižu vama. Date cijenu ili preskočite. Kupac bira.",
        "Kupci vas pronalaze po gradu i struci.",
        "Profil se otvara sam, s jedinstvenom adresom.",
        "Pokažite prijašnje radove.",
        "Zahtjevi stižu s fotografijama i kratkim videom.",
        "Vi potvrđujete, tražite još ili zakažete obilazak.",
        "Kalendar ostaje vaš. Google se spaja kad su podaci spremni.",
        "Recenzije dolaze samo nakon završenog posla.",
      ]
    : [
        "Local customers find you by trade and city.",
        "Your profile is created automatically, with its own address.",
        "Show the work you have already done.",
        "Requests arrive with photos and a short video.",
        "You confirm, ask for more, or book a visit.",
        "The calendar stays yours. Google connects when credentials exist.",
        "Reviews come only after a finished job.",
      ];
  return (
    <div className="min-h-screen bg-paper">
      <MarketingHeader />
      <main className="mx-auto grid max-w-3xl gap-6 px-4 py-10">
        <p className="text-xs font-semibold tracking-[0.16em] text-accent uppercase">{de ? "Za obrte" : "For trades"}</p>
        <h1 className="font-serif text-5xl leading-tight">{de ? "Više kupaca. Rast firme." : "Get more customers. Grow your business."}</h1>
        <ul className="grid gap-2 text-sm leading-6">
          {points.map((point) => <li key={point} className="rounded-2xl border border-line bg-surface px-4 py-3">{point}</li>)}
        </ul>
        <div className="rounded-3xl border border-line bg-ink p-6 text-paper">
          <h2 className="font-serif text-3xl">{de ? "Besplatan profil" : "Free profile"}</h2>
          <p className="mt-2 text-sm leading-6 text-paper/80">
            {de
              ? "Osnovni profil, ograničen broj radova i zahtjeva mjesečno. Professional otključava video, kalendarski izvoz i neograničene zahtjeve kad je naplata spojena."
              : "A basic profile, with a cap on projects and monthly requests. Professional unlocks video, calendar export, and unlimited requests once billing is connected."}
          </p>
          <Link to="/obrt" className="mt-5 inline-flex min-h-12 items-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink">
            {de ? "Otvorite besplatan profil" : "Create your free business profile"}
          </Link>
        </div>
      </main>
    </div>
  );
}
