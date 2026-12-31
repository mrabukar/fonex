"use client";

import { useId, useState } from "react";
import { Icon } from "@/components/fx/icon";
import { findPlaces, type Place } from "@/lib/places";

/** Finds a region or district, however its name is spelled. */
export function PlaceSearch({
  label,
  onChoose,
}: {
  label: string;
  onChoose: (place: Place) => void;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const found = open ? findPlaces(text) : [];

  function choose(place: Place) {
    setText(place.name);
    setOpen(false);
    onChoose(place);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Enter") {
      // Enter would save the whole form.
      event.preventDefault();
      if (found[at]) choose(found[at]);
    } else if (event.key === "Escape") setOpen(false);
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return setOpen(true);
      const next = at + (event.key === "ArrowDown" ? 1 : -1);
      const index = (next + found.length) % (found.length || 1);
      setAt(index);
      document.getElementById(`${id}-${index}`)?.scrollIntoView({ block: "nearest" });
    }
  }

  return (
    <div className="find">
      <label className="srch">
        <Icon name="search" size={18} />
        <input
          type="search"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && found[at] ? `${id}-${at}` : undefined}
          placeholder={label}
          autoComplete="off"
          value={text}
          onFocus={(e) => {
            e.target.select();
            setOpen(true);
            setAt(0);
          }}
          onBlur={() => setOpen(false)}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
            setAt(0);
          }}
          onKeyDown={onKeyDown}
        />
      </label>
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label="Places">
          {found.map((place, i) => (
            <li
              key={place.key}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === at}
              // Keeps the field focused, so the list is still there for the click.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(place)}
            >
              {place.name}
              <span className="sm mut">{place.region || "Region"}</span>
            </li>
          ))}
          {!found.length && (
            <li role="option" aria-selected={false} aria-disabled="true">
              No place matches. Try another spelling.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
