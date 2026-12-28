"use client";

import { useState } from "react";
import { dueCents, methodName, type TrackedOrder } from "@fonex/shared";
import { Overlay } from "@/components/fx/overlay";
import { phoneError } from "@/components/shop/checkout/phone-error";
import { price } from "@/lib/format";
import { phoneText } from "@/lib/orders";
import { payProblem, sayPaid } from "@/lib/pay-order";
import type { Proof } from "@/lib/track-order";

/** The team finds the money by the number it came from, which can be a relative's. */
export function PaidDialog({
  order,
  proof,
  onDone,
  onClose,
}: {
  order: TrackedOrder;
  proof: Proof;
  onDone: (order: TrackedOrder) => void;
  onClose: () => void;
}) {
  const [from, setFrom] = useState("phone" in proof ? phoneText(proof.phone) : "");
  const [error, setError] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const amount = price(dueCents(order) / 100);
  const name = methodName(order.payMethod);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const wrong = from.trim() ? phoneError(from) : "Add the number you paid from.";
    setError(wrong);
    setProblem("");
    if (wrong) return document.getElementById("paid-from")?.focus();
    setBusy(true);
    try {
      onDone(await sayPaid(order.number, proof, from.trim()));
    } catch (err) {
      setProblem(payProblem(err));
      setBusy(false);
    }
  }

  return (
    <Overlay
      label="Which number did you pay from?"
      className="dlg"
      onClose={() => !busy && onClose()}
    >
      <form onSubmit={send} noValidate className="stack" style={{ gap: 16 }}>
        <h2 className="h2">Which number did you pay from?</h2>
        <p className="mut">We look for your {amount} under this number.</p>
        <div className="fld">
          <label htmlFor="paid-from">{name} number</label>
          <input
            id="paid-from"
            className={error ? "in err" : "in"}
            inputMode="tel"
            autoComplete="tel"
            maxLength={30}
            value={from}
            aria-invalid={Boolean(error)}
            aria-describedby="paid-from-hint"
            onChange={(e) => {
              setFrom(e.target.value);
              setError("");
            }}
          />
          <span id="paid-from-hint" className={error ? "hint e" : "hint"}>
            {error || "Paid from a relative’s phone? Put their number here."}
          </span>
        </div>
        {problem && (
          <p className="heads-up" role="alert">
            {problem}
          </p>
        )}
        <button type="submit" className="btn amb" aria-disabled={busy}>
          {busy ? "Sending…" : `Yes, I sent ${amount}`}
        </button>
        <button type="button" className="btn sec2" disabled={busy} onClick={onClose}>
          Not yet, go back
        </button>
      </form>
    </Overlay>
  );
}
