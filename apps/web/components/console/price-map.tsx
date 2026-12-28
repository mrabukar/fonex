"use client";

import { useEffect, useRef, useState } from "react";
import type { AdminDeliveryRegion } from "@fonex/shared";
import L from "leaflet";
import { Icon } from "@/components/fx/icon";
import { COUNTRY, fadeAround, somaliaMap } from "@/components/fx/somalia-map";
import { feeText } from "@/lib/catalogue";
import { feesOn, priceRange } from "@/lib/delivery-prices";
import { pointOf } from "@/lib/places";

type Point = [latitude: number, longitude: number];
/** One place on the map: a region, or a district of the open region. */
type Spot = { id: string; name: string; at: Point; price: string };
type Box = { x: number; y: number; w: number; h: number };

const TAG_HEIGHT = 24;
const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const pointsOf = (region: AdminDeliveryRegion) =>
  region.districts.map((d) => pointOf(d.name, region.name)).filter((at) => at !== null);

const middle = (points: Point[]): Point => [
  points.reduce((sum, [lat]) => sum + lat, 0) / points.length,
  points.reduce((sum, [, lng]) => sum + lng, 0) / points.length,
];

function spotsOf(regions: AdminDeliveryRegion[], open: AdminDeliveryRegion | undefined): Spot[] {
  if (!open)
    return regions.flatMap((r) => {
      const points = pointsOf(r);
      if (!points.length) return [];
      return [{ id: r.id, name: r.name, at: middle(points), price: priceRange(feesOn(r), "–") }];
    });
  return open.districts.flatMap((d) => {
    const at = pointOf(d.name, open.name);
    const fee = d.feeCents ?? open.feeCents;
    if (!at) return [];
    return [{ id: d.id, name: d.name, at, price: d.active && fee !== null ? feeText(fee) : "" }];
  });
}

/** Every region with its price. Opening one moves closer and shows its districts. */
export function PriceMap({
  regions,
  open,
  pointed,
  onRegion,
  onDistrict,
  onAll,
}: {
  regions: AdminDeliveryRegion[];
  /** The open region’s ID, or nothing for the whole country. */
  open: string;
  /** The place under the mouse in the list. */
  pointed: string;
  onRegion: (id: string) => void;
  onDistrict: (id: string) => void;
  onAll: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const tiles = useRef<L.TileLayer | null>(null);
  const markers = useRef(new Map<string, HTMLElement>());
  /** The prices wait until the map has stopped moving. */
  const flying = useRef(false);
  const draw = useRef(() => {});
  const [offline, setOffline] = useState(false);
  const region = regions.find((r) => r.id === open);

  useEffect(() => {
    if (!box.current) return;
    const { map: view, tiles: layer } = somaliaMap(box.current, setOffline, {
      zoomSnap: 0.25,
      minZoom: 4.5,
      // One finger scrolls the page past the map. Two fingers still zoom it.
      dragging: !window.matchMedia("(pointer: coarse)").matches,
    });
    fadeAround(view);
    view.on("zoomend", () => {
      if (!flying.current) draw.current();
    });
    view.on("moveend", () => {
      if (!flying.current) return;
      flying.current = false;
      draw.current();
    });
    map.current = view;
    tiles.current = layer;
    return () => {
      view.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const view = map.current;
    if (!view) return;
    const layer = L.layerGroup().addTo(view);
    const found = markers.current;
    draw.current = () => {
      layer.clearLayers();
      found.clear();
      place(view, spotsOf(regions, region)).forEach(({ spot, tag }) => {
        const marker = L.marker(spot.at, {
          icon: L.divIcon({ className: "price-pin", iconSize: [0, 0], html: pin(spot, tag) }),
          title: tag?.named ? "" : `${spot.name}${spot.price && `, ${spot.price}`}`,
          zIndexOffset: spot.price ? 1000 : 0,
        });
        marker.on("click", () => (region ? onDistrict : onRegion)(spot.id));
        marker.addTo(layer);
        const element = marker.getElement();
        if (!element) return;
        element.setAttribute("aria-label", `${spot.name}, ${spot.price || "not delivering"}`);
        found.set(spot.id, element);
      });
    };
    if (!flying.current) draw.current();
    return () => {
      layer.remove();
    };
  }, [regions, region, onRegion, onDistrict]);

  // Only moves when another region is opened, not on every price change.
  const latest = useRef(region);
  useEffect(() => {
    latest.current = region;
  }, [region]);
  const first = useRef(true);
  useEffect(() => {
    const view = map.current;
    if (!view) return;
    if (first.current && !open) {
      first.current = false;
      return;
    }
    first.current = false;
    const points = latest.current ? pointsOf(latest.current) : [];
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    markers.current.forEach((element) => element.remove());
    flying.current = true;
    view.flyToBounds(points.length ? L.latLngBounds(points) : COUNTRY, {
      padding: points.length ? [56, 56] : [0, 0],
      maxZoom: 13,
      animate: !calm,
      duration: 0.8,
    });
  }, [open]);

  useEffect(() => {
    const element = markers.current.get(pointed);
    element?.classList.add("near");
    return () => element?.classList.remove("near");
  }, [pointed]);

  return (
    <div className="pin-map price-map">
      <div
        ref={box}
        className="canvas country-map"
        role="region"
        aria-label={region ? `Map of prices in ${region.name}` : "Map of delivery prices"}
      />
      {offline && (
        <div className="note" role="alert">
          <p className="hint e">The map didn’t load. The list still works.</p>
          <button type="button" className="btn sec2 s" onClick={() => tiles.current?.redraw()}>
            Try again
          </button>
        </div>
      )}
      {region && (
        <button type="button" className="btn sec2 s whole" onClick={onAll}>
          <Icon name="back" size={17} />
          All of Somalia
        </button>
      )}
      <div className="tools">
        <button type="button" aria-label="Zoom in" onClick={() => map.current?.zoomIn()}>
          <Icon name="plus" size={20} />
        </button>
        <button type="button" aria-label="Zoom out" onClick={() => map.current?.zoomOut()}>
          <Icon name="minus" size={20} />
        </button>
      </div>
    </div>
  );
}

type Tag = { x: number; y: number; w: number; named: boolean };

/** Finds room for each price beside its dot: with the name, without it, then over places that have no price. */
function place(map: L.Map, spots: Spot[]): { spot: Spot; tag: Tag | null }[] {
  const pen = document.createElement("canvas").getContext("2d");
  if (pen) pen.font = `700 13px ${getComputedStyle(map.getContainer()).fontFamily}`;
  const width = (text: string) => Math.ceil(pen?.measureText(text).width ?? text.length * 8);
  const size = map.getSize();
  const dots = spots.map((spot) => ({ spot, at: map.latLngToContainerPoint(spot.at) }));
  const boxes = (all: typeof dots) =>
    all.map(({ at }): Box => ({ x: at.x - 6, y: at.y - 6, w: 12, h: 12 }));
  const taken = boxes(dots.filter(({ spot }) => spot.price));
  const empty = boxes(dots.filter(({ spot }) => !spot.price));

  return dots.map(({ spot, at }) => {
    if (!spot.price) return { spot, tag: null };
    const outside = at.x < 0 || at.y < 0 || at.x > size.x || at.y > size.y;
    for (const { named, clear } of [
      { named: true, clear: true },
      { named: false, clear: true },
      { named: false, clear: false },
    ]) {
      const blocked = clear ? [...taken, ...empty] : taken;
      const w = width(spot.price) + 18 + (named ? width(spot.name) + 6 : 0);
      for (const [x, y] of [
        [-w / 2, -TAG_HEIGHT - 9],
        [-w / 2, 9],
        [10, -TAG_HEIGHT / 2],
        [-w - 10, -TAG_HEIGHT / 2],
      ]) {
        const tag = { x: at.x + x, y: at.y + y, w, h: TAG_HEIGHT };
        const inside =
          tag.x > 2 && tag.y > 2 && tag.x + w < size.x - 2 && tag.y + TAG_HEIGHT < size.y - 2;
        if ((!inside && !outside) || blocked.some((other) => overlap(tag, other))) continue;
        taken.push(tag);
        return { spot, tag: { x, y, w, named } };
      }
    }
    return { spot, tag: null };
  });
}

/** Built as elements, because the names are typed by staff. */
function pin(spot: Spot, tag: Tag | null) {
  const html = document.createElement("div");
  html.className = spot.price ? "spot on" : "spot";
  if (!tag) return html;
  const label = document.createElement("span");
  label.style.cssText = `left:${tag.x}px;top:${tag.y}px;width:${tag.w}px`;
  if (tag.named) label.append(spot.name, " ");
  const price = document.createElement("b");
  price.textContent = spot.price;
  label.append(price);
  html.append(label);
  return html;
}
