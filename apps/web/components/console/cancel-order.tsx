import { useState } from "react";
import { cancelReasons, type AdminOrderRow, type OrderCancel } from "@fonex/shared";
import { Overlay } from "@/components/fx/overlay";
import { total } from "@/lib/format";

export type Cancel = Partial<Pick<OrderCancel, "refund" | "refundReference">> & { reason: string };

/** Asks why, because the order can’t come back after this. */
export function CancelOrder({
  order,
  saving,
  onClose,
  onCancel,
}: {
  order: AdminOrderRow;
  saving: boolean;
  onClose: () => void;
  onCancel: (cancel: Cancel) => void;
}) {
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
  const paid = order.paidCents > 0;
  const [refund, setRefund] = useState<OrderCancel["refund"]>();
  const [refundMissing, setRefundMissing] = useState(false);
  const [reference, setReference] = useState("");
  return (
    <Overlay label="Cancel order" className="dlg" onClose={onClose}>
      <h2 className="h2">Cancel this order?</h2>
      <p className="mut" style={{ margin: "12px 0 16px" }}>
        {order.customerName}, {total(order.totalCents / 100)}. This can’t be undone. The order stays
        in your list.
      </p>
      <fieldset className="why" aria-describedby={missing ? "why-error" : undefined}>
        <legend className="b">Why?</legend>
        {cancelReasons.map((r) => (
          <label key={r}>
            <input
              type="radio"
              name="reason"
              checked={reason === r}
              onChange={() => {
                setReason(r);
                setMissing(false);
              }}
            />
            {r}
          </label>
        ))}
      </fieldset>
      {missing && (
        <p id="why-error" className="hint e" role="alert">
          Choose a reason.
        </p>
      )}
      {order.payState === "checking" && (
        <p className="heads-up" style={{ marginTop: 16 }}>
          The customer says they paid. Check the money first if you can.
        </p>
      )}
      {paid && (
        <fieldset
          className="why"
          style={{ marginTop: 18 }}
          aria-describedby={refundMissing ? "refund-error" : undefined}
        >
          <legend className="b">The customer paid {total(order.paidCents / 100)}</legend>
          {(["sent", "later"] as const).map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="refund"
                checked={refund === value}
                onChange={() => {
                  setRefund(value);
                  setRefundMissing(false);
                }}
              />
              {value === "sent" ? "I sent it back" : "We’ll send it back later"}
            </label>
          ))}
          {refund === "sent" && (
            <div className="fld" style={{ marginTop: 8 }}>
              <label htmlFor="refund-reference">Reference (optional)</label>
              <input
                id="refund-reference"
                className="in"
                autoComplete="off"
                maxLength={80}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </div>
          )}
          {refundMissing && (
            <p id="refund-error" className="hint e" role="alert">
              Say what happens with the money.
            </p>
          )}
        </fieldset>
      )}
      <div className="row wr" style={{ marginTop: 20 }}>
        <button
          type="button"
          className="btn sec2"
          style={{ color: "#B3261E" }}
          aria-disabled={saving}
          onClick={() => {
            setMissing(!reason);
            setRefundMissing(paid && !refund);
            if (!reason || (paid && !refund) || saving) return;
            onCancel(paid ? { reason, refund, refundReference: reference } : { reason });
          }}
        >
          {saving ? "Cancelling…" : "Cancel order"}
        </button>
        <button type="button" className="btn" onClick={onClose}>
          Keep it
        </button>
      </div>
    </Overlay>
  );
}
