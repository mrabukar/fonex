"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Icon } from "@/components/fx/icon";
import { LIMITS, somaliaMap } from "@/components/fx/somalia-map";
import type { From, Pinned } from "@/components/shop/home/branch-map";
import { calm, group, icon, removed } from "@/components/shop/home/near-map";

/** Close enough to see which part of the city it is. */
const CITY = 13;
/** Room for the pins, their names and the buttons on the map. */
const ROOM: L.FitBoundsOptions = { paddingTopLeft: [56, 128], paddingBottomRight: [64, 28] };

/** A small map of the branches that have the whole order. */
export function PickMap({
  branches,
  chosen,
  from,
  onPick,
}: {
  branches: Pinned[];
  chosen: string;
  from: From | null;
  onPick: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [made, setMade] = useState<ReturnType<typeof somaliaMap> | null>(null);
  const [zoom, setZoom] = useState(0);
  const [offline, setOffline] = useState(false);
  const all = useRef(L.latLngBounds(branches.map((b) => b.at)));
  const [lat, lng] = branches.find((b) => b.id === chosen)?.at ?? [];

  useEffect(() => {
    if (!box.current) return;
    const next = somaliaMap(box.current, setOffline, {
      // One finger scrolls the page on a phone. Two fingers move the map.
      dragging: !window.matchMedia("(pointer: coarse)").matches,
      zoomSnap: 0,
      minZoom: 4,
      maxBounds: LIMITS.pad(1),
    });
    next.map.fitBounds(all.current, { ...ROOM, maxZoom: CITY, animate: false });
    next.map.on("zoomend", () => setZoom(next.map.getZoom()));
    setMade(next);
    return () => {
      next.map.remove();
    };
  }, []);

  useEffect(() => {
    if (!made || removed(made.map)) return;
    const { map } = made;
    const layer = L.layerGroup().addTo(map);
    for (const members of group(map, branches)) {
      const [first] = members;
      const single = members.length === 1;
      const at = members.findIndex((b) => b.id === chosen);
      const name = single ? `${first.name}, ${first.city}` : `${members.length} branches`;
      const marker = L.marker(L.latLngBounds(members.map((b) => b.at)).getCenter(), {
        icon: icon(single ? first.name : first.city, members.length, at >= 0),
        zIndexOffset: at >= 0 ? 1000 : 0,
      }).addTo(layer);
      marker.getElement()?.setAttribute("aria-label", single ? name : `${name} in ${first.city}`);
      marker.on("click", () => {
        if (single) return onPick(first.id);
        // Branches in the same building never come apart, so each tap picks the next one.
        if (map.getZoom() >= 16) return onPick(members[(at + 1) % members.length].id);
        map.flyToBounds(L.latLngBounds(members.map((b) => b.at)), {
          ...ROOM,
          maxZoom: 16,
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
    const you = L.marker(from.at, {
      icon: L.divIcon({ className: "you", iconSize: [20, 20] }),
      interactive: false,
      keyboard: false,
    }).addTo(made.map);
    return () => {
      you.remove();
    };
  }, [made, from]);

  useEffect(() => {
    if (!made || removed(made.map) || lat === undefined || lng === undefined) return;
    made.map.flyToBounds(L.latLngBounds([from?.at ?? [lat, lng], [lat, lng]]), {
      ...ROOM,
      maxZoom: Math.max(CITY, made.map.getZoom()),
      animate: !calm(),
      duration: 0.8,
    });
  }, [made, lat, lng, from]);

  return (
    <div className="near-map">
      <div
        ref={box}
        className="canvas country-map"
        role="region"
        aria-label="Map of the branches that have your order"
      />
      {offline && (
        <p className="note" role="alert">
          The streets didn’t load. The pins still work.
        </p>
      )}
      <div className="tools" role="group" aria-label="Map controls">
        <div className="zoom">
          <button type="button" aria-label="Zoom in" onClick={() => made?.map.zoomIn()}>
            <Icon name="plus" size={20} />
          </button>
          <button type="button" aria-label="Zoom out" onClick={() => made?.map.zoomOut()}>
            <Icon name="minus" size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
