import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/b/$slug")({
  validateSearch: (search: Record<string, unknown>) => ({
    book: search.book === "1" ? "1" : undefined,
    service: typeof search.service === "string" ? search.service : undefined,
  }),
  component: LegacyProfile,
});

function LegacyProfile() {
  const { slug } = Route.useParams();
  const search = Route.useSearch();
  return <Navigate to="/majstor/$slug" params={{ slug }} search={search} />;
}
