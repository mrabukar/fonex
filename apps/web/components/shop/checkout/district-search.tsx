"use client";

import { useState } from "react";
import type { DeliveryRegion } from "@fonex/shared";
import { placeMatch } from "@/lib/places";

type Found = { id: string; name: string; region: string; feeCents: number };

const LIST = "district-list";

/** The best matches first. A region's name gives all its districts, and nothing typed gives them all. */
function find(regions: DeliveryRegion[], text: string): Found[] {
  const all = regions.flatMap((r) => r.districts.map((d) => ({ ...d, region: r.name })));
  if (!text.trim()) return all;
  return all
    .map((d) => ({
      district: d,
      score: placeMatch(d.name, text) * 2 || Number(placeMatch(d.region, text) > 0),
    }))
    .filter((d) => d.score)
    .sort((a, b) => b.score - a.score)
    .map((d) => d.district);
}

/** One field instead of a region and then a district. Each district shows what delivery costs. */
export function DistrictSearch({
  regions,
  chosen,
  onPick,
  feeText,
  problem,
}: {
  regions: DeliveryRegion[];
  chosen: string;
  /** Empty while something else is being typed. */
  onPick: (id: string) => void;
  feeText: (cents: number) => string;
  /** The ID of the message about this field. */
  problem?: string;
}) {
  const [text, setText] = useState(() => {
    const now = find(regions, "").find((d) => d.id === chosen);
    return now ? `${now.name}, ${now.region}` : "";
  });
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const found = open ? find(regions, chosen ? "" : text) : [];

  function choose(district: Found) {
    setText(`${district.name}, ${district.region}`);
    setOpen(false);
    onPick(district.id);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Enter" && open && found[at]) {
      event.preventDefault();
      choose(found[at]);
    } else if (event.key === "Escape") setOpen(false);
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return setOpen(true);
      const next = at + (event.key === "ArrowDown" ? 1 : -1);
      const index = (next + found.length) % (found.length || 1);
      setAt(index);
      document.getElementById(`${LIST}-${index}`)?.scrollIntoView({ block: "nearest" });
    }
  }

  function leave() {
    setOpen(false);
    if (chosen || !text.trim()) return;
    // The whole name was typed, so there is nothing left to choose.
    const exact = find(regions, text).filter((d) => placeMatch(d.name, text) === 3);
    if (exact.length === 1) choose(exact[0]);
  }

  return (
    <div className="find district">
      <input
        id="districtId"
        className={problem ? "in err" : "in"}
        role="combobox"
        aria-expanded={open}
        aria-controls={LIST}
        aria-autocomplete="list"
        aria-activedescendant={open && found[at] ? `${LIST}-${at}` : undefined}
        aria-invalid={Boolean(problem)}
        aria-describedby={problem}
        placeholder={`Type your district, like ${regions[0].districts[0].name}`}
        autoComplete="off"
        value={text}
        onFocus={(e) => {
          e.target.select();
          // On a phone the list needs the room above the keyboard. The browser scrolls first.
          const field = e.target.parentElement;
          if (window.matchMedia("(max-width: 640px)").matches)
            requestAnimationFrame(() => field?.scrollIntoView({ block: "start" }));
          setOpen(true);
          setAt(0);
        }}
        onBlur={leave}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setAt(0);
          onPick("");
        }}
        onKeyDown={onKeyDown}
      />
      {open && (
        <ul id={LIST} role="listbox" aria-label="Districts we deliver to">
          {found.map((d, i) => (
            <li
              key={d.id}
              id={`${LIST}-${i}`}
              role="option"
              aria-selected={i === at}
              // Keeps the field focused, so the list is still there for the click.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(d)}
            >
              <span>
                {d.name} <span className="sm mut">{d.region}</span>
              </span>
              <b>{feeText(d.feeCents)}</b>
            </li>
          ))}
          {!found.length && (
            <li role="option" aria-selected={false} aria-disabled="true">
              We don’t deliver to “{text.trim()}” yet. Check the spelling.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
