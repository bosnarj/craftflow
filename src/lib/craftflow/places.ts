export type Place = {
  id: string;
  name: string;
  lat: number;
  lng: number;
};

export const PLACES: Place[] = [
  { id: "zagreb", name: "Zagreb", lat: 45.815, lng: 15.9819 },
  { id: "jarun", name: "Jarun", lat: 45.7565, lng: 15.9819 },
  { id: "dubrava", name: "Dubrava", lat: 45.833, lng: 16.06 },
  { id: "sesvete", name: "Sesvete", lat: 45.831, lng: 16.109 },
  { id: "velika-gorica", name: "Velika Gorica", lat: 45.7125, lng: 16.0756 },
  { id: "zapresic", name: "Zaprešić", lat: 45.8564, lng: 15.8078 },
  { id: "samobor", name: "Samobor", lat: 45.8032, lng: 15.711 },
  { id: "sveta-nedelja", name: "Sveta Nedelja", lat: 45.798, lng: 15.7806 },
  { id: "dugo-selo", name: "Dugo Selo", lat: 45.8058, lng: 16.246 },
  { id: "jastrebarsko", name: "Jastrebarsko", lat: 45.6697, lng: 15.6492 },
  { id: "ivanic", name: "Ivanić-Grad", lat: 45.7086, lng: 16.3969 },
  { id: "karlovac", name: "Karlovac", lat: 45.4929, lng: 15.5553 },
  { id: "sisak", name: "Sisak", lat: 45.4661, lng: 16.3783 },
  { id: "kutina", name: "Kutina", lat: 45.475, lng: 16.776 },
  { id: "petrinja", name: "Petrinja", lat: 45.4375, lng: 16.29 },
  { id: "varazdin", name: "Varaždin", lat: 46.3057, lng: 16.3366 },
  { id: "cakovec", name: "Čakovec", lat: 46.3844, lng: 16.4339 },
  { id: "krapina", name: "Krapina", lat: 46.1608, lng: 15.8744 },
  { id: "zabok", name: "Zabok", lat: 46.0294, lng: 15.9033 },
  { id: "bjelovar", name: "Bjelovar", lat: 45.8988, lng: 16.8423 },
  { id: "koprivnica", name: "Koprivnica", lat: 46.1628, lng: 16.8275 },
  { id: "krizevci", name: "Križevci", lat: 45.9861, lng: 16.5306 },
  { id: "virovitica", name: "Virovitica", lat: 45.8319, lng: 17.3839 },
  { id: "daruvar", name: "Daruvar", lat: 45.5906, lng: 17.225 },
  { id: "slavonski-brod", name: "Slavonski Brod", lat: 45.1603, lng: 18.0156 },
  { id: "osijek", name: "Osijek", lat: 45.555, lng: 18.6955 },
  { id: "dakovo", name: "Đakovo", lat: 45.3083, lng: 18.4106 },
  { id: "vukovar", name: "Vukovar", lat: 45.3517, lng: 19 },
  { id: "vinkovci", name: "Vinkovci", lat: 45.2883, lng: 18.8047 },
  { id: "nasice", name: "Našice", lat: 45.4886, lng: 18.0878 },
  { id: "pozega", name: "Požega", lat: 45.3403, lng: 17.6853 },
  { id: "nova-gradiska", name: "Nova Gradiška", lat: 45.255, lng: 17.3831 },
  { id: "rijeka", name: "Rijeka", lat: 45.3271, lng: 14.4422 },
  { id: "opatija", name: "Opatija", lat: 45.337, lng: 14.305 },
  { id: "crikvenica", name: "Crikvenica", lat: 45.177, lng: 14.6928 },
  { id: "pula", name: "Pula", lat: 44.8666, lng: 13.8496 },
  { id: "porec", name: "Poreč", lat: 45.2272, lng: 13.595 },
  { id: "rovinj", name: "Rovinj", lat: 45.0812, lng: 13.6387 },
  { id: "pazin", name: "Pazin", lat: 45.24, lng: 13.9367 },
  { id: "zadar", name: "Zadar", lat: 44.1194, lng: 15.2314 },
  { id: "sibenik", name: "Šibenik", lat: 43.735, lng: 15.8952 },
  { id: "knin", name: "Knin", lat: 44.0408, lng: 16.1981 },
  { id: "split", name: "Split", lat: 43.5081, lng: 16.4402 },
  { id: "solin", name: "Solin", lat: 43.543, lng: 16.493 },
  { id: "kastela", name: "Kaštela", lat: 43.548, lng: 16.39 },
  { id: "trogir", name: "Trogir", lat: 43.5164, lng: 16.2514 },
  { id: "makarska", name: "Makarska", lat: 43.2969, lng: 17.0178 },
  { id: "imotski", name: "Imotski", lat: 43.4467, lng: 17.2167 },
  { id: "sinj", name: "Sinj", lat: 43.7031, lng: 16.6381 },
  { id: "omis", name: "Omiš", lat: 43.4447, lng: 16.6886 },
  { id: "dubrovnik", name: "Dubrovnik", lat: 42.6507, lng: 18.0944 },
  { id: "metkovic", name: "Metković", lat: 43.0542, lng: 17.6481 },
  { id: "ploce", name: "Ploče", lat: 43.056, lng: 17.431 },
  { id: "gospic", name: "Gospić", lat: 44.5461, lng: 15.3747 },
  { id: "ogulin", name: "Ogulin", lat: 45.2661, lng: 15.2286 },
  { id: "senj", name: "Senj", lat: 44.9894, lng: 14.9058 },
];

export const HR_RING: Array<[number, number]> = [
  [18.83, 45.91], [19.07, 45.52], [19.39, 45.24], [19.01, 44.86], [18.55, 45.08],
  [17.86, 45.07], [17.0, 45.23], [16.53, 45.21], [16.32, 45.0], [15.96, 45.23],
  [15.75, 44.82], [16.24, 44.35], [16.46, 44.04], [16.92, 43.67], [17.3, 43.45],
  [17.67, 43.03], [18.56, 42.65], [18.45, 42.48], [17.51, 42.85], [16.93, 43.21],
  [16.02, 43.51], [15.17, 44.24], [15.38, 44.32], [14.92, 44.74], [14.9, 45.08],
  [14.26, 45.23], [13.95, 44.8], [13.66, 45.14], [13.68, 45.48], [13.72, 45.5],
  [14.41, 45.47], [14.6, 45.63], [14.94, 45.47], [15.33, 45.45], [15.32, 45.73],
  [15.67, 45.83], [15.77, 46.24], [16.56, 46.5], [16.88, 46.38], [17.63, 45.95],
  [18.46, 45.76], [18.83, 45.91],
];

const LNG_MIN = 13.45;
const LNG_MAX = 19.55;
const LAT_MIN = 42.28;
const LAT_MAX = 46.62;

export function project(lat: number, lng: number, width: number, height: number) {
  return {
    x: ((lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * width,
    y: ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * height,
  };
}

export function kmToPx(km: number, height: number) {
  return (km / 111) * (height / (LAT_MAX - LAT_MIN));
}

export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const lat1 = (aLat * Math.PI) / 180;
  const lat2 = (bLat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(h)));
}

function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .trim();
}

export function findPlace(value: string | null | undefined) {
  const query = fold(value ?? "");
  if (!query) return null;
  return (
    PLACES.find((place) => fold(place.name) === query || place.id === query) ??
    PLACES.find((place) => fold(place.name).startsWith(query) || query.startsWith(fold(place.name))) ??
    null
  );
}

export function nearestPlace(lat: number, lng: number) {
  let best = PLACES[0];
  let bestKm = Infinity;
  for (const place of PLACES) {
    const km = haversineKm(lat, lng, place.lat, place.lng);
    if (km < bestKm) {
      best = place;
      bestKm = km;
    }
  }
  return bestKm <= 70 ? best : null;
}
