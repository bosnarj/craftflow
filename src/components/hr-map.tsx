import { HR_RING, PLACES, findPlace, kmToPx, nearestPlace, project } from "@/lib/craftflow/places";

const W = 320;
const H = 420;

type Pin = { id: string; name: string; lat: number; lng: number };

export function HrMap({
  placeId,
  radiusKm,
  pins = [],
  onPick,
}: {
  placeId?: string;
  radiusKm?: number;
  pins?: Pin[];
  onPick?: (id: string) => void;
}) {
  const place = findPlace(placeId);
  const ring = HR_RING.map(([lng, lat]) => {
    const point = project(lat, lng, W, H);
    return `${point.x.toFixed(1)},${point.y.toFixed(1)}`;
  }).join(" ");
  const center = place ? project(place.lat, place.lng, W, H) : null;
  const radius = center && radiusKm ? kmToPx(radiusKm, H) : 0;

  function pick(event: React.MouseEvent<SVGSVGElement>) {
    if (!onPick) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * W;
    const y = ((event.clientY - rect.top) / rect.height) * H;
    const lat = 46.62 - (y / H) * (46.62 - 42.28);
    const lng = 13.45 + (x / W) * (19.55 - 13.45);
    const next = nearestPlace(lat, lng);
    if (next) onPick(next.id);
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-72 w-full rounded-2xl bg-[#d7e4d4] sm:h-80"
      role="img"
      aria-label="Karta Hrvatske"
      onClick={pick}
    >
      <polygon points={ring} fill="#f4f1ea" stroke="#16302a" strokeWidth="2" />
      {center && radius > 0 ? <circle cx={center.x} cy={center.y} r={radius} fill="#0e5bd733" stroke="#0e5bd7" strokeWidth="1.5" /> : null}
      {PLACES.filter((item) => ["zagreb", "split", "rijeka", "osijek", "zadar", "pula", "dubrovnik", "varazdin"].includes(item.id)).map((item) => {
        const point = project(item.lat, item.lng, W, H);
        return (
          <text key={item.id} x={point.x + 4} y={point.y - 4} fontSize="8" fill="#16302a">
            {item.name}
          </text>
        );
      })}
      {pins.map((pin) => {
        const point = project(pin.lat, pin.lng, W, H);
        return <circle key={pin.id} cx={point.x} cy={point.y} r="4" fill="#16302a" />;
      })}
      {center ? <circle cx={center.x} cy={center.y} r="5" fill="#0e5bd7" stroke="#fff" strokeWidth="1.5" /> : null}
    </svg>
  );
}
