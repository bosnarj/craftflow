import type { CategoryId } from "@/lib/craftflow/format";

export const BRIEF: Record<CategoryId, { key: string; label: string }[]> = {
  electrician: [
    { key: "problem", label: "Što ne radi ili što treba postaviti" },
    { key: "place", label: "Stan, kuća ili poslovni prostor" },
  ],
  plumber: [
    { key: "problem", label: "Što curi, ne otječe ili treba zamijeniti" },
    { key: "floor", label: "Kat i ima li vode sada" },
  ],
  tiler: [
    { key: "m2", label: "Približna kvadratura" },
    { key: "where", label: "Kupaonica, kuhinja, pod ili zid" },
  ],
  painter: [
    { key: "m2", label: "Približna kvadratura" },
    { key: "where", label: "Unutra ili vani, treba li gletanje" },
  ],
  carpenter: [
    { key: "what", label: "Vrata, kuhinja, namještaj ili nešto drugo" },
    { key: "count", label: "Koliko komada ili prostorija" },
  ],
  hvac: [
    { key: "what", label: "Klima, grijanje ili servis" },
    { key: "rooms", label: "Koliko prostorija" },
  ],
  roofer: [
    { key: "what", label: "Curenje, zamjena ili novi krov" },
    { key: "type", label: "Crijep, lim ili ravni krov" },
  ],
  construction: [
    { key: "what", label: "Kakvi radovi" },
    { key: "m2", label: "Okvirna kvadratura ili opseg" },
  ],
  handyman: [{ key: "list", label: "Popis sitnih poslova" }],
  cleaning: [
    { key: "m2", label: "Kvadratura" },
    { key: "kind", label: "Jednokratno, nakon radova ili redovno" },
  ],
};

export function detailsText(category: string, answers: Record<string, string>) {
  const fields = (BRIEF as Record<string, { key: string; label: string }[]>)[category] ?? [];
  return fields
    .map((field) => {
      const value = (answers[field.key] ?? "").trim();
      return value ? `${field.label}: ${value}` : "";
    })
    .filter(Boolean)
    .join("\n")
    .slice(0, 1500);
}
