import type { CategoryId } from "@/lib/craftflow/format";

/** Orientation only. Not a quote and not taken from another site. */
export const PRICE_GUIDE: Record<CategoryId, { job: string; range: string }[]> = {
  electrician: [
    { job: "Zamjena utičnice ili prekidača", range: "20–45 €" },
    { job: "Traženje kvara u stanu", range: "40–90 €" },
    { job: "Jedna točka rasvjete, rad", range: "35–80 €" },
  ],
  plumber: [
    { job: "Zamjena slavine, rad", range: "35–80 €" },
    { job: "Odštopavanje odvoda", range: "50–130 €" },
    { job: "Zamjena WC školjke, rad", range: "60–140 €" },
  ],
  tiler: [
    { job: "Polaganje pločica, rad", range: "25–50 €/m²" },
    { job: "Skidanje stare obloge", range: "8–18 €/m²" },
  ],
  painter: [
    { job: "Bojanje zidova, rad bez materijala", range: "6–14 €/m²" },
    { job: "Gletanje", range: "8–16 €/m²" },
  ],
  carpenter: [
    { job: "Ugradnja unutarnjih vrata", range: "40–90 € / kom" },
    { job: "Sitna popravka namještaja", range: "30–80 €" },
  ],
  hvac: [
    { job: "Servis klime", range: "40–80 €" },
    { job: "Montaža split klime, rad", range: "150–350 €" },
  ],
  roofer: [
    { job: "Izlazak zbog curenja", range: "80–200 €" },
    { job: "Zamjena crijepa, rad", range: "20–40 €/m²" },
  ],
  construction: [
    { job: "Rušenje pregradnog zida", range: "15–35 €/m²" },
    { job: "Estrih, rad", range: "12–25 €/m²" },
  ],
  handyman: [
    { job: "Sat rada", range: "20–35 €" },
    { job: "Izlazak na sitni popravak", range: "od 40 €" },
  ],
  cleaning: [
    { job: "Generalno čišćenje stana", range: "2–4 €/m²" },
    { job: "Čišćenje nakon radova", range: "3–6 €/m²" },
  ],
};
