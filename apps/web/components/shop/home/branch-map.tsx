"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { SOMALIA, type ShopBranch } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { PlaceSearch } from "@/components/fx/place-search";
import { useShop } from "@/components/shop/shop-data";
import {
  clock,
  directionsLink,
  hoursText,
  inSomalia,
  kmBetween,
  openText,
  week,
  whatsAppLink,
} from "@/lib/branches";
import { FALLBACK_TILE } from "@/lib/cart";
import { firstColour, isAt } from "@/lib/catalogue";
import { plural } from "@/lib/format";
import { useNow } from "@/lib/use-now";

type Point = [latitude: number, longitude: number];
/** A branch that is on always has a place on the map. */
export type Pinned = ShopBranch & { at: Point };
/** Where the shopper is. It stays in the browser. The name is empty for "Use my location". */
export type From = { name: string; at: Point };

const Loading = () => (
  <div className="near-map">
    <p className="note" role="status">
      Loading the map…
    </p>
  </div>
);
const NearMap = dynamic(() => import("./near-map").then((m) => m.NearMap), {
  ssr: false,
  loading: Loading,
});

/** How many products the details show before "See all". */
const SHELF = 4;

/** A branch named after its city doesn't say it twice. */
const fullName = (b: ShopBranch, join: string) =>
  b.name === b.city ? b.name : `${b.name}${join}${b.city}`;

function awayText(km: number, from: From) {
  const where = from.name ? `from ${from.name}` : "from you";
  if (km < 1) return `Less than 1 km ${where}`;
  return `About ${km < 100 ? Math.round(km) : Math.round(km / 10) * 10} km ${where}`;
}

/** Tap a pin to see the branch, or search to find the closest one. */
export function BranchMap() {
  const { branches: all } = useShop();
  const branches = useMemo(
    () =>
      all.flatMap((b): Pinned[] =>
        b.latitude !== null && b.longitude !== null
          ? [{ ...b, at: [b.latitude, b.longitude] }]
          : [],
      ),
    [all],
  );
  const [picked, setPicked] = useState("");
  const [from, setFrom] = useState<From | null>(null);
  const [message, setMessage] = useState("");
  /** Only read aloud. Everyone else sees the details open. */
  const [found, setFound] = useState("");
  const [locating, setLocating] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const [close, setClose] = useState(false);
  const [full, setFull] = useState(false);
  const chosen = branches.find((b) => b.id === picked) ?? null;
  // The map is heavy, so it waits until the shopper scrolls near it.
  useEffect(() => {
    if (!stage.current) return;
    const watch = new IntersectionObserver(([entry]) => entry.isIntersecting && setClose(true), {
      rootMargin: "600px",
    });
    watch.observe(stage.current);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const changed = () => setFull(!!stage.current && document.fullscreenElement === stage.current);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);

  const pick = useCallback((id: string) => setPicked(id), []);

  if (!branches.length) return null;

  function clear() {
    setPicked("");
    setFrom(null);
    setMessage("");
    setFound("");
  }

  /** The search is open while it has the focus. */
  const fold = () => stage.current?.querySelector<HTMLElement>(".seek input")?.blur();

  function start(next: From) {
    setClose(true);
    const nearest = branches.reduce((best, b) =>
      kmBetween(next.at, b.at) < kmBetween(next.at, best.at) ? b : best,
    );
    setFrom(next);
    setPicked(nearest.id);
    setMessage("");
    setFound(
      `${fullName(nearest, " in ")} is the closest ${next.name ? `to ${next.name}` : "to you"}.`,
    );
  }

  function toggleFull() {
    if (full) void document.exitFullscreen();
    // Some browsers refuse it. The map still works in the page.
    else stage.current?.requestFullscreen().catch(() => {});
  }

  function locate() {
    setLocating(true);
    setMessage("");
    const failed = (text: string) => {
      setLocating(false);
      setMessage(text);
    };
    if (!navigator.geolocation) return failed("Search for your city instead.");
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude } }) => {
        setLocating(false);
        const inside =
          latitude > SOMALIA.south &&
          latitude < SOMALIA.north &&
          longitude > SOMALIA.west &&
          longitude < SOMALIA.east;
        if (inside) start({ name: "", at: [latitude, longitude] });
        else setMessage("You seem to be outside Somalia. Search for a city instead.");
      },
      (error) =>
        failed(
          error.code === error.PERMISSION_DENIED
            ? "Your browser didn’t share your location. Search for your city instead."
            : "Your location wasn’t found. Search for your city instead.",
        ),
      { timeout: 12_000, maximumAge: 300_000 },
    );
  }

  return (
    <section className="near" aria-labelledby="near-title">
      <div className="wrap">
        <h2 className="h2" id="near-title">
          Find Fonex near you
        </h2>
      </div>
      <div className="near-stage" ref={stage}>
        <div className="near-bar">
          <div
            className={from?.name ? "seek on" : "seek"}
            onFocus={() => setMessage("")}
            onKeyDown={(e) => e.key === "Escape" && fold()}
          >
            <PlaceSearch
              label="Your city or district"
              onChoose={({ name, points }) => {
                fold();
                start({
                  name,
                  at: [
                    points.reduce((sum, p) => sum + p[0], 0) / points.length,
                    points.reduce((sum, p) => sum + p[1], 0) / points.length,
                  ],
                });
              }}
            />
            <span className="tip" aria-hidden="true">
              Search your city
            </span>
          </div>
          <div className={from && !from.name ? "me on" : "me"}>
            <button
              type="button"
              aria-label="Use my location"
              aria-disabled={locating}
              onClick={() => !locating && locate()}
            >
              {locating && <Orbit />}
              <Icon name="locate" size={20} />
            </button>
            {!message && (
              <span className={locating ? "tip show" : "tip"} aria-hidden="true">
                {locating ? "Finding you…" : "Use my location"}
              </span>
            )}
            <p role="status" className="say">
              {message}
            </p>
          </div>
          <p role="status" className="sr">
            {locating ? "Finding you…" : found}
          </p>
        </div>
        {close ? (
          <NearMap
            branches={branches}
            chosen={chosen}
            from={from}
            full={full}
            onPick={pick}
            onFull={toggleFull}
          />
        ) : (
          <Loading />
        )}
        {chosen && (
          <Details
            // A new search shows the details again, even for the same branch.
            key={`${chosen.id} ${from?.name}`}
            branch={chosen}
            from={from}
            onClose={() => {
              clear();
              stage.current?.querySelector<HTMLElement>(".canvas")?.focus({ preventScroll: true });
            }}
          />
        )}
      </div>
    </section>
  );
}

function Details({
  branch: b,
  from,
  onClose,
}: {
  branch: Pinned;
  from: From | null;
  onClose: () => void;
}) {
  const { products } = useShop();
  const now = useNow();
  const state = now && openText(b, now);
  const here = products.filter((p) => isAt(p, b.id));
  const hours = hoursText(b);
  const panel = useRef<HTMLDivElement>(null);

  // On a phone the details open below the pin, so bring them into view.
  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
    if (window.matchMedia("(max-width: 860px)").matches)
      panel.current?.scrollIntoView({ block: "nearest" });
  }, []);

  return (
    <div
      ref={panel}
      className="near-panel"
      role="group"
      aria-labelledby="near-branch"
      tabIndex={-1}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <button type="button" className="shut" aria-label="Close" onClick={onClose}>
        <Icon name="x" size={20} />
      </button>
      <div className="front">
        {b.imageUrl ? <Pic src={b.imageUrl} alt={`${b.name} from the outside`} eager /> : <Orbit />}
        {state && <p className={state.open ? "state open" : "state"}>{state.text}</p>}
        <div className="who">
          <h3 id="near-branch">{b.name}</h3>
          <p>{b.name === b.city ? b.address : `${b.address}, ${b.city}`}</p>
        </div>
      </div>
      <div className="body">
        {from && (
          <p className="far">
            <Icon name="locate" size={18} />
            {awayText(kmBetween(from.at, b.at), from)}
          </p>
        )}
        {hours && (
          <div>
            <h4>
              Opening hours
              <span aria-hidden="true">
                {clock(b.opensAt!)} to {clock(b.closesAt!)}
              </span>
            </h4>
            <p className="sr">{hours}</p>
            <ul className="days" aria-hidden="true">
              {week.map(({ day, short }) => (
                <li
                  key={day}
                  className={`${b.openDays.includes(day) ? "" : "off"}${now && inSomalia(now).getUTCDay() === day ? " today" : ""}`}
                >
                  {short}
                </li>
              ))}
            </ul>
          </div>
        )}
        {here.length > 0 && (
          <div>
            <h4>In this branch</h4>
            <ul className="picks">
              {here.slice(0, SHELF).map((p) => {
                const colour = firstColour(p);
                return (
                  <li key={p.id}>
                    <Link
                      href={`/products/${p.slug}`}
                      title={p.name}
                      style={{ background: colour.tile ?? FALLBACK_TILE }}
                    >
                      <Pic src={colour.images[0]} alt={p.name} />
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Link href={`/products?branch=${b.id}`} className="btn amb full">
              {here.length > SHELF ? "See all" : "See"} {plural(here.length, "product")}
            </Link>
          </div>
        )}
        <div className="acts">
          <a href={directionsLink(...b.at)} target="_blank" rel="noreferrer">
            <Icon name="pin" size={22} />
            Take me there<span className="sr">, directions to {b.name}</span>
          </a>
          {b.whatsapp && (
            <a
              href={whatsAppLink(b.whatsapp, `Hi Fonex ${b.name}, I have a question.`)}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="chat" size={22} />
              WhatsApp<span className="sr"> {b.name}</span>
            </a>
          )}
          {b.phone && (
            <a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`}>
              <Icon name="call" size={22} />
              Call<span className="sr"> {b.name}</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
