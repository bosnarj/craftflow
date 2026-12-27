import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { getPublicProfile, trackEvent } from "@/lib/craftflow/api";
import { BookingWizard } from "@/components/booking-wizard";
import { PublicSite } from "@/components/public-site";
import { useLocale } from "@/lib/craftflow/locale";

export const Route = createFileRoute("/majstor/$slug")({
  validateSearch: (search: Record<string, unknown>) => ({
    book: search.book === "1" ? "1" : undefined,
    service: typeof search.service === "string" ? search.service : undefined,
  }),
  loader: ({ params }) => getPublicProfile({ data: { slug: params.slug } }),
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData && "name" in loaderData ? `${loaderData.seoTitle} · CraftFlow` : "CraftFlow" },
      { name: "description", content: loaderData && "seoDescription" in loaderData ? loaderData.seoDescription : "CraftFlow" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const data = Route.useLoaderData();
  const { slug } = Route.useParams();
  const search = Route.useSearch();
  const { locale } = useLocale();
  const de = locale === "de";
  useEffect(() => {
    if (!data || !("slug" in data)) return;
    const source = typeof document !== "undefined" && document.referrer ? new URL(document.referrer).host : "direct";
    trackEvent({ data: { slug: data.slug, kind: search.service ? "service" : "profile", source, serviceId: search.service } }).catch(() => undefined);
  }, [data, search.service]);
  if (!data) {
    return (
      <main className="grid min-h-screen place-items-center bg-paper px-4 text-center">
        <div>
          <h1 className="font-serif text-4xl">{de ? "Profil nije pronađen" : "Profile not found"}</h1>
          <Link to="/" className="mt-4 inline-flex font-semibold text-accent">CraftFlow</Link>
        </div>
      </main>
    );
  }
  if (data.slug !== slug) {
    return <Navigate to="/majstor/$slug" params={{ slug: data.slug }} search={search} />;
  }
  if (search.book === "1") {
    return (
      <main className="min-h-screen bg-paper">
        <div className="mx-auto flex max-w-xl justify-between px-4 pt-4">
          <Link to="/majstor/$slug" params={{ slug: data.slug }} search={{ book: undefined, service: undefined }} className="text-sm font-semibold text-accent">
            {de ? "Natrag na profil" : "Back to the profile"}
          </Link>
        </div>
        <BookingWizard profile={data} serviceId={search.service} />
      </main>
    );
  }
  return <PublicSite profile={data} />;
}
