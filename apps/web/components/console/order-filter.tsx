"use client";

import { useRef, useState } from "react";
import {
  methodName,
  paymentMethodValues,
  type AdminBranch,
  type OrderPayFilter,
} from "@fonex/shared";
import { Icon, type IconName } from "@/components/fx/icon";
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
  pay,
  onChange,
  onPay,
}: {
  place: string;
  branches: AdminBranch[];
  pay: OrderPayFilter | "";
  onChange: (place: string) => void;
  onPay: (pay: OrderPayFilter | "") => void;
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
        <FilterMenu
          label="Branch"
          icon="pin"
          value={place}
          first={{ value: "collect", name: "All branches" }}
          choices={branches.map((b) => ({ value: b.id, name: b.name, more: b.city }))}
          onChange={onChange}
        />
      )}
      <FilterMenu
        label="Payment"
        icon="card"
        value={pay}
        first={{ value: "", name: "All payments" }}
        choices={payChoices}
        onChange={onPay}
      />
    </div>
  );
}

const payChoices: Choice<OrderPayFilter | "">[] = [
  { value: "checking", name: "To check" },
  { value: "refund_due", name: "Refund to send" },
  ...paymentMethodValues.map((value) => ({
    value,
    name: value === "on_delivery" ? "Pay on delivery or pickup" : methodName(value),
  })),
];

type Choice<T extends string> = { value: T; name: string; more?: string };

function FilterMenu<T extends string>({
  label,
  icon,
  value,
  first,
  choices,
  onChange,
}: {
  label: string;
  icon: IconName;
  value: T;
  /** Shows everything. */
  first: Choice<T>;
  choices: Choice<T>[];
  onChange: (value: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  const button = useRef<HTMLButtonElement>(null);
  const chosen = choices.find((c) => c.value === value);

  return (
    <div className="branch-menu" ref={ref}>
      <button
        ref={button}
        type="button"
        className={chosen ? "btn sec2 on" : "btn sec2"}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name={icon} size={18} />
        <span className="sr">{label}: </span>
        <span>{(chosen ?? first).name}</span>
        <Icon name="down" size={16} />
      </button>
      {open && (
        <div className="pop" role="group" aria-label={label}>
          {[first, ...choices].map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={c.value === value}
              onClick={() => {
                setOpen(false);
                button.current?.focus();
                if (c.value !== value) onChange(c.value);
              }}
            >
              <span>
                {c.name}
                {c.more && <span className="sm mut">{c.more}</span>}
              </span>
              {c.value === value && <Icon name="check" size={18} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
