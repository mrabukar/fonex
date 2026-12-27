import { arcs } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";

/** The order's most expensive product stands for all of it. */
export function mainItem<T extends { unitCents: number }>(items: T[]) {
  return items.reduce((best, i) => (i.unitCents > best.unitCents ? i : best));
}

/** The logo's three arcs. One turns gold for each finished step, and the order closes the ring. */
export function OrderRing({
  image,
  tile,
  reached,
  closed = false,
}: {
  image: string;
  /** The product's own colour, so dark phones stand out too. */
  tile: string;
  reached: number;
  closed?: boolean;
}) {
  return (
    <div className="order-ring" aria-hidden="true">
      <svg viewBox="-104 -104 208 208">
        {arcs.map((d, i) => (
          <path key={d} d={d} className={reached > i ? "on" : undefined} />
        ))}
        {closed && <circle r="98.5" pathLength="1" transform="rotate(-90)" />}
      </svg>
      <span style={{ background: tile }}>
        <Pic src={image} eager />
      </span>
    </div>
  );
}
