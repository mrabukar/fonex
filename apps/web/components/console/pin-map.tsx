"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Icon } from "@/components/fx/icon";
import { PlaceSearch } from "@/components/fx/place-search";
import { fadeAround, LIMITS, somaliaMap } from "@/components/fx/somalia-map";
import { placeNamed, type Place } from "@/lib/places";

/** Close enough to tell one building from the next. */
const CLOSE = 17;

const pinIcon = L.divIcon({
  className: "shop-pin",
  iconSize: [40, 48],
  iconAnchor: [20, 46],
  html: '<svg viewBox="0 0 40 48" width="40" height="48" aria-hidden="true"><path d="M20 46S4 31.500 4 19a16 16 0 0 1 32 0c0 12.500-16 27-16 27Z" fill="currentColor" stroke="#fff" stroke-width="2.500"/><circle cx="20" cy="19" r="6" fill="#F5A623"/></svg>',
});

const inSomalia = (at: L.LatLng) => LIMITS.contains(at);
const round = (degrees: number) => Number(degrees.toFixed(5));

/** Tap, drag or search to place the shop. The numbers field on the page does the same job. */
export function PinMap({
  latitude,
  longitude,
  city,
  onPin,
}: {
  latitude: number | null;
  longitude: number | null;
  city: string;
  onPin: (latitude: number, longitude: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.Marker | null>(null);
  const tiles = useRef<L.TileLayer | null>(null);
  /** Set by hand on the map, so the view doesn't jump when the numbers come back. */
  const placed = useRef("");
  const report = useRef(onPin);
  const [message, setMessage] = useState("");
  const [offline, setOffline] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    report.current = onPin;
  }, [onPin]);

  function pin(at: L.LatLng, note = "") {
    if (!inSomalia(at)) return setMessage("That place isn’t in Somalia, so the pin wasn’t moved.");
    const [lat, lng] = [round(at.lat), round(at.lng)];
    placed.current = `${lat},${lng}`;
    setMessage(note);
    report.current(lat, lng);
  }

  useEffect(() => {
    if (!box.current) return;
    const { map: view, tiles: layer } = somaliaMap(box.current, setOffline);
    fadeAround(view);
    view.on("click", (e) => {
      pin(e.latlng);
      // A tap on the whole country is far from exact, so move closer for the next one.
      if (view.getZoom() < CLOSE - 1)
        view.setView(e.latlng, Math.min(view.getZoom() + 4, CLOSE - 1));
    });
    map.current = view;
    tiles.current = layer;
    return () => {
      view.remove();
      map.current = null;
      marker.current = null;
    };
  }, []);

  useEffect(() => {
    const view = map.current;
    if (!view) return;
    const at = latitude !== null && longitude !== null ? L.latLng(latitude, longitude) : null;
    if (!at || !inSomalia(at)) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    if (marker.current) marker.current.setLatLng(at);
    else {
      const created = L.marker(at, {
        icon: pinIcon,
        draggable: true,
        autoPan: true,
        title: "Drag to move",
        alt: "The shop",
      }).addTo(view);
      created.on("dragend", () => {
        const dropped = created.getLatLng();
        if (!inSomalia(dropped)) created.setLatLng(at);
        pin(dropped);
      });
      marker.current = created;
    }
    if (placed.current !== `${latitude},${longitude}`) view.setView(at, CLOSE);
    placed.current = "";
  }, [latitude, longitude]);

  // Until there is a pin, the map follows the city typed above it.
  const hasPin = latitude !== null && longitude !== null;
  const typed = hasPin ? null : placeNamed(city);
  useEffect(() => {
    if (map.current && typed) show(map.current, typed);
  }, [typed]);

  function locate() {
    setLocating(true);
    setMessage("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const at = L.latLng(coords.latitude, coords.longitude);
        const off = Math.round(coords.accuracy);
        pin(
          at,
          off > 30 ? `This can be about ${off} metres off. Drag the pin to the exact door.` : "",
        );
        if (inSomalia(at)) map.current?.setView(at, CLOSE);
      },
      (error) => {
        setLocating(false);
        setMessage(
          error.code === error.PERMISSION_DENIED
            ? "Your browser didn’t share your location. Allow it for this site, or tap the shop on the map."
            : "Your location wasn’t found. Tap the shop on the map instead.",
        );
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  }

  return (
    <div>
      <div className="pin-map">
        <div ref={box} className="canvas country-map" role="region" aria-label="Map of Somalia" />
        {offline && (
          <div className="note" role="alert">
            <p className="hint e">
              The map didn’t load. Check your internet, or enter the numbers below.
            </p>
            <button type="button" className="btn sec2 s" onClick={() => tiles.current?.redraw()}>
              Try again
            </button>
          </div>
        )}
        <PlaceSearch
          label="Search a region or district"
          onChoose={(place) => {
            if (map.current) show(map.current, place);
            setMessage(
              place.unmapped
                ? `${place.name} isn’t marked on this map, so this is all of ${place.region}.`
                : "",
            );
          }}
        />
        <div className="tools">
          <button type="button" aria-label="Zoom in" onClick={() => map.current?.zoomIn()}>
            <Icon name="plus" size={20} />
          </button>
          <button type="button" aria-label="Zoom out" onClick={() => map.current?.zoomOut()}>
            <Icon name="minus" size={20} />
          </button>
          <button type="button" className="here" disabled={locating} onClick={locate}>
            <Icon name="pin" size={19} />
            {locating ? "Finding you…" : "Use my location"}
          </button>
        </div>
      </div>
      <p className="hint" role="status" style={{ marginTop: 10 }}>
        {message ||
          (hasPin
            ? "Zoom in and drag the pin to the exact door."
            : "Search for the region or district, then tap the shop to drop the pin.")}
      </p>
    </div>
  );
}

function show(map: L.Map, { points, region }: Place) {
  if (points.length === 1) map.setView(points[0], region.startsWith("Banaadir") ? 15 : 14);
  else map.fitBounds(L.latLngBounds(points), { padding: [40, 40] });
}
