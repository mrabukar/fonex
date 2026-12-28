"use client";

import { useRef, useState } from "react";
import type { AdminBranch } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { useDismiss } from "@/components/fx/use-dismiss";

const ways = [
  { value: "", label: "All orders", icon: null },
  { value: "deliver", label: "Delivery", icon: "truck" },
  { value: "collect", label: "In-store pickup", icon: "store" },
] as const;

/**
 * How the customer gets the order, and for pickup also at which branch.
 * `place` is empty, "deliver", "collect" for every branch, or the id of one branch.
 */
export function OrderFilter({
  place,
  branches,
  onChange,
}: {
  place: string;
  branches: AdminBranch[];
  onChange: (place: string) => void;
}) {
  const way = place && place !== "deliver" ? "collect" : place;
  return (
    <div className="row wr order-way">
      <div className="seg2" role="group" aria-label="Delivery or pickup">
        {ways.map(({ value, label, icon }) => (
          <button
            key={value}
            type="button"
            className={value === way ? "on" : undefined}
            aria-pressed={value === way}
            onClick={() => value !== way && onChange(value)}
          >
            {icon && <Icon name={icon} size={18} />}
            {label}
          </button>
        ))}
      </div>
      {way === "collect" && branches.length > 0 && (
        <BranchMenu place={place} branches={branches} onChange={onChange} />
      )}
    </div>
  );
}

function BranchMenu({
  place,
  branches,
  onChange,
}: {
  place: string;
  branches: AdminBranch[];
  onChange: (place: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  const button = useRef<HTMLButtonElement>(null);
  const chosen = branches.find((b) => b.id === place);

  const choice = (value: string, name: string, city?: string) => (
    <button
      key={value}
      type="button"
      aria-pressed={value === place}
      onClick={() => {
        setOpen(false);
        button.current?.focus();
        if (value !== place) onChange(value);
      }}
    >
      <span>
        {name}
        {city && <span className="sm mut">{city}</span>}
      </span>
      {value === place && <Icon name="check" size={18} />}
    </button>
  );

  return (
    <div className="branch-menu" ref={ref}>
      <button
        ref={button}
        type="button"
        className={chosen ? "btn sec2 on" : "btn sec2"}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name="pin" size={18} />
        <span className="sr">Branch: </span>
        <span>{chosen?.name ?? "All branches"}</span>
        <Icon name="down" size={16} />
      </button>
      {open && (
        <div className="pop" role="group" aria-label="Branch">
          {choice("collect", "All branches")}
          {branches.map((b) => choice(b.id, b.name, b.city))}
        </div>
      )}
    </div>
  );
}
