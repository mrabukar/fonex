"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { toOrderNumber, type TrackedOrder } from "@fonex/shared";
import { useHydrated } from "@/lib/mock/create-store";
import {
  isUnknownOrder,
  keepTracking,
  readTrackLink,
  trackingPhone,
  trackOrder,
  trackProblem,
} from "@/lib/track-order";
import { usePoll } from "@/lib/use-poll";
import { OrderFinder } from "./order-finder";
import { OrderProgress } from "./order-progress";

const EVERY = 60_000;

const onHash = (run: () => void) => {
  window.addEventListener("hashchange", run);
  return () => window.removeEventListener("hashchange", run);
};

export function TrackPage() {
  const asked = useSearchParams().get("order") ?? "";
  const link = readTrackLink(
    useSyncExternalStore(
      onHash,
      () => window.location.hash,
      () => "",
    ),
  );
  const number = asked ? (toOrderNumber(asked) ?? "") : (link?.number ?? "");
  const hydrated = useHydrated();
  const [found, setFound] = useState<TrackedOrder | null>(null);
  /** The phone number or key that opened nothing. Another one for the same order may still work. */
  const [refused, setRefused] = useState("");

  if (!hydrated) return <div style={{ minHeight: "80vh" }} />;
  const key = link?.number === number && !asked ? link.key : "";
  const phone = !key && number ? trackingPhone(number) : "";
  const proof = `${number} ${key || phone}`;
  const failed = refused === proof;
  const known = Boolean(key || phone) && !failed;

  function show(order: TrackedOrder, orderPhone: string) {
    keepTracking(order.number, orderPhone);
    setFound(order);
    // router.push would keep the part after #, and with it the key of another order.
    window.history.pushState(null, "", `/track?order=${order.number}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="wrap track-page">
      {known ? (
        <Tracker
          key={proof}
          number={number}
          phone={phone}
          secret={key}
          start={found?.number === number ? found : null}
          onUnknown={() => setRefused(proof)}
        />
      ) : (
        <header>
          <h1 className="h1">Where is my order?</h1>
          <p className="lead">
            {number && (key || !failed)
              ? "Add the phone number you ordered with to see it."
              : "No account needed. Use the number on your ticket and the phone you ordered with."}
          </p>
        </header>
      )}
      <OrderFinder
        key={known ? "again" : `find-${number}`}
        again={known}
        startNumber={known ? "" : asked || number}
        startProblem={
          !failed
            ? ""
            : key
              ? "This link doesn’t work. Add the phone number you ordered with instead."
              : "We can’t find this order any more. Check the number."
        }
        onFound={show}
      />
    </div>
  );
}

/** Keeps itself up to date while someone is looking at it. */
function Tracker({
  number,
  phone,
  secret,
  start,
  onUnknown,
}: {
  number: string;
  phone: string;
  /** The key from a private link, instead of the phone number. */
  secret: string;
  start: TrackedOrder | null;
  onUnknown: () => void;
}) {
  const [order, setOrder] = useState(start);
  const [problem, setProblem] = useState("");
  const lost = useRef(onUnknown);
  useEffect(() => {
    lost.current = onUnknown;
  }, [onUnknown]);

  const load = useCallback(async () => {
    try {
      setOrder(await trackOrder(number, secret ? { key: secret } : { phone }));
      setProblem("");
    } catch (err) {
      if (isUnknownOrder(err)) lost.current();
      else setProblem(trackProblem(err));
    }
  }, [number, phone, secret]);
  usePoll(load, EVERY);

  if (order) return <OrderProgress order={order} outdated={Boolean(problem)} />;
  if (problem)
    return (
      <div role="alert">
        <h1 className="h1">Order {number}</h1>
        <p className="lead">{problem}</p>
        <button type="button" className="btn pri" style={{ marginTop: 20 }} onClick={load}>
          Try again
        </button>
      </div>
    );
  return (
    <div className="track-hero loading" role="status">
      <p className="lead">Finding your order…</p>
    </div>
  );
}
