import { createFileRoute, Link } from "@tanstack/react-router";
import { MarketingHeader } from "@/components/chrome";
import { useLocale } from "@/lib/craftflow/locale";

export const Route = createFileRoute("/privacy")({ component: Privacy });

function Privacy() {
  const { locale } = useLocale();
  const de = locale === "de";
  return (
    <div className="min-h-screen bg-paper">
      <MarketingHeader />
      <article className="mx-auto grid max-w-2xl gap-4 px-4 py-10 text-sm leading-6">
        <h1 className="font-serif text-4xl">{de ? "Privatnost" : "Privacy"}</h1>
        <p>
          {de
            ? "CraftFlow sprema podatke o obrtu, zahtjeve kupaca, fotografije i videozapise da obrt može pregledati posao. Datoteke kupca nisu javne. Vidi ih samo obrt, i kupac preko privatne poveznice zahtjeva."
            : "CraftFlow stores business profiles, job requests, photos, and videos so a business can review a job. Customer files are not public. Only the business, and the customer via their private link, can open them."}
        </p>
        <p>
          {de
            ? "Pravna osnova je sam zahtjev i ugovor s obrtom. Obrt može izvesti podatke u postavkama ili obrisati obrt zajedno sa zahtjevima, datotekama i kupcima."
            : "The legal basis is the request itself and the contract with the business. Owners can export their data in Settings, or delete the business including requests, files, and customers."}
        </p>
        <p>
          {de
            ? "Ne spremamo sirove IP adrese za statistiku. Za ograničenje zlouporabe kratko držimo samo hash."
            : "We do not store raw IP addresses in analytics. Abuse limits keep only a short-lived hash."}
        </p>
        <Link to="/" className="font-semibold text-accent">
          CraftFlow
        </Link>
      </article>
    </div>
  );
}
