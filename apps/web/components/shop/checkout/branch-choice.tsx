"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { ShopBranch } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import type { From, Pinned } from "@/components/shop/home/branch-map";
import { awayText, hoursText, kmBetween } from "@/lib/branches";
import { findMe } from "@/lib/find-me";
import { plural } from "@/lib/format";
import { Option } from "./option";

const FEW = 3;

const Loading = () => (
  <div className="near-map">
    <p className="note" role="status">
      Loading the map…
    </p>
  </div>
);
const PickMap = dynamic(() => import("./pick-map").then((m) => m.PickMap), {
  ssr: false,
  loading: Loading,
});

const problems = {
  refused: "Your browser didn’t share your location. Choose a branch below.",
  outside: "You seem to be outside Somalia. Choose a branch below.",
  unknown: "Your location wasn’t found. Choose a branch below.",
};

/** Only branches that have the whole order. */
export function BranchChoice({
  branches,
  chosen,
  onPick,
  error,
}: {
  branches: ShopBranch[];
  chosen: string;
  onPick: (id: string) => void;
  error?: string;
}) {
  const [all, setAll] = useState(false);
  const [from, setFrom] = useState<From | null>(null);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState("");

  const pinned = useMemo(
    () =>
      branches.flatMap((b): Pinned[] =>
        b.latitude !== null && b.longitude !== null
          ? [{ ...b, at: [b.latitude, b.longitude] }]
          : [],
      ),
    [branches],
  );
  const away = new Map(from ? pinned.map((b) => [b.id, kmBetween(from.at, b.at)]) : []);
  const sorted = from
    ? [...branches].sort((a, b) => (away.get(a.id) ?? Infinity) - (away.get(b.id) ?? Infinity))
    : branches;
  const shown = all ? sorted : sorted.filter((b, i) => i < FEW || b.id === chosen);
  const more = branches.length - shown.length;

  async function closest() {
    if (locating) return;
    setLocating(true);
    setMessage("");
    const at = await findMe();
    setLocating(false);
    if (typeof at === "string") return setMessage(problems[at]);
    const nearest = pinned.reduce((best, b) =>
      kmBetween(at, b.at) < kmBetween(at, best.at) ? b : best,
    );
    setFrom({ name: "", at });
    onPick(nearest.id);
    setMessage(`${nearest.name} is the closest to you.`);
  }

  return (
    <div className="stack" style={{ gap: 12 }}>
      <b id="branch-title">
        {branches.length === 1
          ? "This branch has everything in your order"
          : "These branches have everything in your order"}
      </b>
      {pinned.length > 0 && (
        <div className="near-stage pick-map">
          <PickMap branches={pinned} chosen={chosen} from={from} onPick={onPick} />
          {pinned.length > 1 && (
            <button type="button" className="closest" aria-disabled={locating} onClick={closest}>
              <Icon name="locate" size={18} />
              {locating ? "Finding you…" : "Closest to me"}
            </button>
          )}
        </div>
      )}
      <p role="status" className="sm b" hidden={!message}>
        {message}
      </p>
      <div
        className="stack"
        style={{ gap: 10 }}
        role="radiogroup"
        aria-labelledby="branch-title"
        aria-describedby={error ? "branchId-error" : undefined}
      >
        {shown.map((b, i) => (
          <Option
            key={b.id}
            id={i === 0 ? "branchId" : undefined}
            on={b.id === chosen}
            title={`${b.name}, ${b.city}`}
            note={[away.has(b.id) && awayText(away.get(b.id)!), b.address, hoursText(b)]
              .filter(Boolean)
              .join(". ")}
            onPick={() => onPick(b.id)}
          />
        ))}
      </div>
      {more > 0 && (
        <button
          type="button"
          className="link"
          style={{ minHeight: 44, alignSelf: "flex-start" }}
          onClick={() => setAll(true)}
        >
          Show {plural(more, "more branch", "more branches")}
        </button>
      )}
      {error && (
        <span id="branchId-error" className="hint e">
          {error}
        </span>
      )}
      <span className="hint">Wait for our call before you travel.</span>
    </div>
  );
}
