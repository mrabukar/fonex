"use client";

import { useState, useSyncExternalStore } from "react";
import type { ShopBranch } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { directionsLink, hoursText, openText } from "@/lib/branches";
import { plural } from "@/lib/format";

const FEW = 3;
const MINUTE = 60_000;

const everyMinute = (tick: () => void) => {
  const timer = setInterval(tick, MINUTE / 2);
  return () => clearInterval(timer);
};
/** The current minute, or null on the server, which can't know when the page will be read. */
function useNow() {
  const minute = useSyncExternalStore(
    everyMinute,
    () => Math.floor(Date.now() / MINUTE),
    () => null,
  );
  return minute === null ? null : new Date(minute * MINUTE);
}

/** The branches where a shopper can see this product today. */
export function AvailableAt({ name, branches }: { name: string; branches: ShopBranch[] }) {
  const [all, setAll] = useState(false);
  const now = useNow();
  if (!branches.length) return null;
  const shown = all ? branches : branches.slice(0, FEW);
  return (
    <section className="at-branch" aria-labelledby="available-at">
      <h2 className="h3" id="available-at">
        See the {name} in person
      </h2>
      <ul>
        {shown.map((b) => {
          const state = now && openText(b, now);
          return (
            <li key={b.id}>
              <Icon name="store" size={22} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>
                  {b.name}, {b.city}
                </b>
                {state && <p className={state.open ? "sm open" : "sm mut"}>{state.text}</p>}
                <p className="sm mut">{b.address}</p>
                <p className="sm mut">{hoursText(b)}</p>
              </div>
              {b.latitude !== null && b.longitude !== null && (
                <a
                  href={directionsLink(b.latitude, b.longitude)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn sec2 s"
                >
                  Take me there<span className="sr">, directions to {b.name}</span>
                </a>
              )}
            </li>
          );
        })}
      </ul>
      {branches.length > FEW && !all && (
        <button type="button" className="btn s" onClick={() => setAll(true)}>
          Show all {plural(branches.length, "branch", "branches")}
        </button>
      )}
      <p className="sm mut">Colours can differ between branches, so ask before you visit.</p>
    </section>
  );
}
