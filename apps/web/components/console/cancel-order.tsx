import { useState } from "react";
import { cancelReasons, type AdminOrderRow } from "@fonex/shared";
import { Overlay } from "@/components/fx/overlay";
import { total } from "@/lib/format";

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
  onCancel: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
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
      <div className="row wr" style={{ marginTop: 20 }}>
        <button
          type="button"
          className="btn sec2"
          style={{ color: "#B3261E" }}
          aria-disabled={saving}
          onClick={() => {
            if (!reason) setMissing(true);
            else if (!saving) onCancel(reason);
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
