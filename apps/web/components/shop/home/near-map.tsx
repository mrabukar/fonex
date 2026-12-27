"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Icon } from "@/components/fx/icon";
import { arcs } from "@/components/fx/orbit";
import { COUNTRY, somaliaMap } from "@/components/fx/somalia-map";
import type { From, Pinned } from "./branch-map";

/** Close enough to read the street names around a branch. */
const STREET = 15;
/** Pins closer than this many pixels would cover each other, so they share one. */
const TOGETHER = 44;
/** The details cover this much of the right side on a wide screen. */
const PANEL = 420;
/** Far enough to see the neighbours, but never lost on the other side of the world. */
const REGION = L.latLngBounds([-35, 5], [45, 90]);

/** The Fonex logo on a white badge. Its tip is the exact place. */
const badge = (inside: string) => `
<svg viewBox="0 0 56 68" width="50" height="61" aria-hidden="true">
  <ellipse class="ground" cx="28" cy="65" rx="9" ry="2.500"/>
  <g class="lift">
    <path class="back" d="M28 65 18.200 52.100a26 26 0 1 1 19.600 0Z"/>
    <g transform="translate(28 28) scale(.215)"><path class="ring" d="${arcs.join("")}"/></g>
    <rect class="tile" x="16" y="16" width="24" height="24" rx="7"/>
    ${inside}
  </g>
</svg>`;
const LETTER =
  '<path class="letter" d="M23.200 33.500V22.700h7.600M23.200 28.200h5.600"/><circle cx="35.300" cy="20.900" r="1.500" fill="#fff"/>';

export const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const narrow = () => window.matchMedia("(max-width: 860px)").matches;
/** The controls cover this much of the left side. */
const TOOLS = 94;
/** Room around the country for the pins. On a phone it also leaves room for their names. */
const edges = (): L.FitBoundsOptions => ({
  paddingTopLeft: [12, narrow() ? 160 : 72],
  paddingBottomRight: [12, 12],
});

export function icon(name: string, count: number, on: boolean) {
  const html = document.createElement("div");
  html.innerHTML = badge(
    count > 1 ? `<text class="many" x="28" y="33.500">${count}</text>` : LETTER,
  );
  const label = document.createElement("span");
  label.className = "name";
  label.textContent = name;
  html.append(label);
  return L.divIcon({
    className: `near-pin${on ? " on" : ""}`,
    iconSize: [50, 61],
    iconAnchor: [25, 58],
    html,
  });
}

/** React can run the effects again just after the map was removed. Then there is nothing to draw on. */
export const removed = (map: L.Map) => !map.getPane("markerPane");

/** The map can go one step further out than the whole country, whatever the screen size. */
function furthest(map: L.Map) {
  map.options.minZoom = 0;
  map.setMinZoom(map.getBoundsZoom(COUNTRY, false, L.point(24, narrow() ? 172 : 84)) - 1);
}

export function group(map: L.Map, branches: Pinned[]) {
  const groups: Pinned[][] = [];
  for (const branch of branches) {
    const here = map.latLngToLayerPoint(branch.at);
    const near = groups.find(
      ([first]) => map.latLngToLayerPoint(first.at).distanceTo(here) < TOGETHER,
    );
    if (near) near.push(branch);
    else groups.push([branch]);
  }
  return groups;
}

/** The street map with a pin for every branch. */
export function NearMap({
  branches,
  chosen,
  from,
  full,
  onPick,
  onFull,
}: {
  branches: Pinned[];
  chosen: Pinned | null;
  from: From | null;
  /** The map fills the whole screen. */
  full: boolean;
  onPick: (id: string) => void;
  onFull: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [made, setMade] = useState<ReturnType<typeof somaliaMap> | null>(null);
  const [zoom, setZoom] = useState(0);
  const [offline, setOffline] = useState(false);
  const moved = useRef(false);
  /** The whole country is in view, so it should stay that way when the screen changes. */
  const whole = useRef(true);

  useEffect(() => {
    if (!box.current) return;
    // One finger scrolls the page on a phone. Two fingers move the map.
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const next = somaliaMap(box.current, setOffline, {
      dragging: !touch,
      zoomSnap: 0,
      maxBounds: REGION,
      maxBoundsViscosity: 1,
    });
    furthest(next.map);
    next.map.fitBounds(COUNTRY, edges());
    next.map.on("movestart", () => {
      whole.current = false;
    });
    next.map.on("resize", () => {
      const again = whole.current;
      furthest(next.map);
      if (!again) return;
      next.map.fitBounds(COUNTRY, { ...edges(), animate: false });
      whole.current = true;
    });
    next.map.on("zoomend", () => setZoom(next.map.getZoom()));
    setMade(next);
    return () => {
      next.map.remove();
    };
  }, []);

  // In full screen there is no page to scroll, so one finger or the wheel moves the map.
  useEffect(() => {
    if (!made || removed(made.map) || !full) return;
    const { map } = made;
    const touch = !map.dragging.enabled();
    map.dragging.enable();
    map.scrollWheelZoom.enable();
    return () => {
      if (touch) map.dragging.disable();
      map.scrollWheelZoom.disable();
    };
  }, [made, full]);

  useEffect(() => {
    if (!made || removed(made.map)) return;
    const { map } = made;
    const layer = L.layerGroup().addTo(map);
    for (const members of group(map, branches)) {
      const [first] = members;
      const single = members.length === 1;
      const on = !!chosen && members.includes(chosen);
      const marker = L.marker(L.latLngBounds(members.map((b) => b.at)).getCenter(), {
        icon: icon(single ? first.name : first.city, members.length, on),
        zIndexOffset: on ? 1000 : 0,
      }).addTo(layer);
      marker
        .getElement()
        ?.setAttribute(
          "aria-label",
          single
            ? `${first.name}, ${first.city}`
            : `${members.length} branches around ${first.city}`,
        );
      marker.on("click", () => {
        if (single) return onPick(first.id);
        const bounds = L.latLngBounds(members.map((b) => b.at));
        // Branches in the same building never come apart, so each tap opens the next one.
        if (map.getZoom() >= STREET + 1)
          return onPick(members[(chosen ? members.indexOf(chosen) + 1 : 0) % members.length].id);
        box.current?.focus({ preventScroll: true });
        map.flyToBounds(bounds, {
          paddingTopLeft: [TOOLS, 80],
          paddingBottomRight: [chosen && !narrow() ? PANEL + 100 : 120, 60],
          maxZoom: STREET + 1,
          animate: !calm(),
          duration: 0.8,
        });
      });
    }
    return () => {
      layer.remove();
    };
  }, [made, zoom, branches, chosen, onPick]);

  useEffect(() => {
    if (!made || removed(made.map) || !from) return;
    const layer = L.layerGroup().addTo(made.map);
    if (chosen)
      L.polyline([from.at, chosen.at], { className: "route", interactive: false }).addTo(layer);
    L.marker(from.at, {
      icon: L.divIcon({ className: "you", iconSize: [20, 20] }),
      interactive: false,
      keyboard: false,
    }).addTo(layer);
    return () => {
      layer.remove();
    };
  }, [made, chosen, from]);

  useEffect(() => {
    if (!made || removed(made.map)) return;
    const { map } = made;
    if (!chosen) {
      // The first view is already the whole country.
      if (!moved.current) return;
      map.flyToBounds(COUNTRY, { ...edges(), animate: !calm(), duration: 0.8 });
      whole.current = true;
      return;
    }
    moved.current = true;
    const phone = narrow();
    map.flyToBounds(L.latLngBounds(from ? [from.at, chosen.at] : [chosen.at, chosen.at]), {
      // On a phone the details cover the lower half in full screen. In the page they push
      // the top of the map out of view.
      paddingTopLeft: [TOOLS, phone && !full ? 364 : 100],
      paddingBottomRight: phone ? [60, full ? map.getSize().y * 0.55 + 20 : 110] : [PANEL + 50, 60],
      maxZoom: STREET,
      animate: !calm(),
      duration: 1,
    });
  }, [made, chosen, from, full]);

  return (
    <div className="near-map">
      <div
        ref={box}
        className="canvas country-map"
        role="region"
        aria-label="Map of Fonex branches"
      />
      {offline && (
        <div className="note" role="alert">
          <p>The streets didn’t load. The pins still work.</p>
          <button type="button" className="btn sec2 s" onClick={() => made?.tiles.redraw()}>
            Try again
          </button>
        </div>
      )}
      <div className="tools" role="group" aria-label="Map controls">
        {document.fullscreenEnabled && (
          <button
            type="button"
            aria-label={full ? "Leave full screen" : "Full screen"}
            onClick={onFull}
          >
            <Icon name={full ? "shrink" : "expand"} size={20} />
            <span className="tip" aria-hidden="true">
              {full ? "Leave full screen" : "Full screen"}
            </span>
          </button>
        )}
        <div className="zoom">
          <button type="button" aria-label="Zoom in" onClick={() => made?.map.zoomIn()}>
            <Icon name="plus" size={20} />
            <span className="tip" aria-hidden="true">
              Zoom in
            </span>
          </button>
          <button type="button" aria-label="Zoom out" onClick={() => made?.map.zoomOut()}>
            <Icon name="minus" size={20} />
            <span className="tip" aria-hidden="true">
              Zoom out
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
