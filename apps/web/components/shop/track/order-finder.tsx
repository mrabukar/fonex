"use client";

import { useState } from "react";
import { toOrderNumber, type TrackedOrder } from "@fonex/shared";
import { phoneError } from "@/components/shop/checkout/phone-error";
import { trackOrder, trackProblem } from "@/lib/track-order";

export function OrderFinder({
  again,
  startNumber,
  startProblem,
  onFound,
}: {
  again: boolean;
  startNumber: string;
  startProblem: string;
  onFound: (order: TrackedOrder, phone: string) => void;
}) {
  const [number, setNumber] = useState(startNumber);
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState({ number: "", phone: "" });
  const [problem, setProblem] = useState(startProblem);
  const [busy, setBusy] = useState(false);

  async function find(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const wrong = {
      number: !number.trim()
        ? "Add your order number. It starts with FX."
        : !toOrderNumber(number)
          ? "Check this number. It should look like FX-7K3M9Q."
          : "",
      phone: phone.trim() ? phoneError(phone) : "Add the phone number you ordered with.",
    };
    setErrors(wrong);
    setProblem("");
    const first = wrong.number ? "track-number" : wrong.phone ? "track-phone" : "";
    if (first) return document.getElementById(first)?.focus();

    setBusy(true);
    try {
      const order = await trackOrder(number, { phone });
      setNumber("");
      setPhone("");
      onFound(order, phone);
    } catch (err) {
      setProblem(trackProblem(err));
    } finally {
      setBusy(false);
    }
  }

  const field = (key: "number" | "phone", label: string, input: React.ComponentProps<"input">) => (
    <div className="fld">
      <label htmlFor={`track-${key}`}>{label}</label>
      <input
        id={`track-${key}`}
        className="in"
        aria-invalid={Boolean(errors[key])}
        aria-describedby={errors[key] ? `track-${key}-error` : undefined}
        {...input}
      />
      {errors[key] && (
        <span id={`track-${key}-error`} className="hint e">
          {errors[key]}
        </span>
      )}
    </div>
  );

  return (
    <section className="track-find" aria-label="Find an order">
      {again && <h2 className="h3">Track another order</h2>}
      <form className="stack" onSubmit={find} noValidate>
        <div className="g2">
          {field("number", "Order number", {
            value: number,
            onChange: (e) => setNumber(e.target.value),
            placeholder: "FX-7K3M9Q",
            autoCapitalize: "characters",
            autoComplete: "off",
            spellCheck: false,
          })}
          {field("phone", "Phone number", {
            value: phone,
            onChange: (e) => setPhone(e.target.value),
            placeholder: "061 234 5678",
            type: "tel",
            autoComplete: "tel",
          })}
        </div>
        {problem && (
          <p className="hint e" role="alert">
            {problem}
          </p>
        )}
        <button type="submit" className={again ? "btn sec2" : "btn amb"} aria-disabled={busy}>
          {busy ? "Looking…" : "Find my order"}
        </button>
      </form>
    </section>
  );
}
