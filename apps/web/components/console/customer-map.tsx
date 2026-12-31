import type { Dashboard } from "@fonex/shared";
import { plural } from "@/lib/format";
import { outline } from "@/lib/place-positions";
import { pointOf } from "@/lib/places";

type Region = Dashboard["regions"][number];

const SCALE = 26;
const x = (longitude: number) => (longitude - 41) * SCALE;
const y = (latitude: number) => (12 - latitude) * SCALE;
const land = `M${outline.map(([lat, lng]) => `${x(lng).toFixed(1)} ${y(lat).toFixed(1)}`).join("L")}Z`;

/** The middle of the districts people ordered from, or null when none is on the map. */
function middleOf(region: Region) {
  const points = region.districts
    .map((d) => pointOf(d.name, region.name))
    .filter((at) => at !== null);
  if (!points.length) return null;
  return {
    x: x(points.reduce((sum, [, lng]) => sum + lng, 0) / points.length),
    y: y(points.reduce((sum, [lat]) => sum + lat, 0) / points.length),
  };
}

/** Somalia, with a circle on each region that ordered. The bigger the circle, the more orders. */
export function CustomerMap({
  regions,
  open,
  onOpen,
}: {
  regions: Region[];
  open: string;
  onOpen: (name: string) => void;
}) {
  const most = Math.max(1, ...regions.map((r) => r.orders));
  // The list has the most orders first, so small circles end up on top, where they can be clicked.
  return (
    <svg
      className="dsb-map"
      viewBox="-8 -10 290 374"
      role="group"
      aria-label="Map of where customers order from"
    >
      <path className="land" d={land} />
      {regions.map((r) => {
        const at = middleOf(r);
        if (!at) return null;
        const choose = () => onOpen(r.name);
        return (
          <g
            key={r.name}
            className={`dot${r.orders === most ? " most" : ""}${r.name === open ? " on" : ""}`}
            role="button"
            tabIndex={0}
            aria-label={`${r.name}, ${plural(r.orders, "order")}`}
            aria-pressed={r.name === open}
            transform={`translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`}
            onClick={choose}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              choose();
            }}
          >
            <title>{r.name}</title>
            {/* The area grows with the orders, not the width, so twice as many looks twice as big. */}
            <circle r={Math.max(13, 28 * Math.sqrt(r.orders / most))} />
            <text y="5">{r.orders}</text>
          </g>
        );
      })}
    </svg>
  );
}
