"use client";

import { useState } from "react";
import { dueCents, methodName, payHolds, type AdminOrder } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { WalletMark } from "@/components/fx/wallet-mark";
import { total } from "@/lib/format";
import { agoText, orderChat, phoneText } from "@/lib/orders";

const money = (cents: number) => total(cents / 100);

/** Asks for one payment action, and returns if it was saved. */
type Send = (action: string, body?: object) => Promise<boolean>;

/** True when the payment comes before everything else on the page. */
export const paymentFirst = (order: AdminOrder) =>
  order.payState === "refund_due" ||
  order.payState === "checking" ||
  (order.stage !== "cancelled" && payHolds(order));

/** What to do about the money of an order: find it, or send it back. */
export function PaymentStep({
  order,
  now,
  saving,
  send,
}: {
  order: AdminOrder;
  now: Date | null;
  saving: string;
  send: Send;
}) {
  const [asking, setAsking] = useState<"received" | "not-found" | "refunded" | null>(null);
  const name = methodName(order.payMethod);
  const first = order.customerName.split(/\s+/)[0];
  const due = money(dueCents(order));
  const refund = order.payState === "refund_due";
  const checking = order.payState === "checking";
  const back = order.payFrom ?? order.customerPhone;
  const card = order.payMethod === "card";
  const stripe = `https://dashboard.stripe.com/${order.payTest ? "test/" : ""}payments`;

  const { title, text } = card
    ? refund
      ? {
          title: `Refund ${money(order.paidCents)} in Stripe`,
          text: "The order is cancelled, but the customer paid by card. Refund it in your Stripe account, then save it here.",
        }
      : {
          title: `Waiting for ${first} to pay by card`,
          text: `${due} on Stripe’s page. Stripe tells us by itself when it goes through, so there is nothing to check by hand.`,
        }
    : refund
      ? {
          title: `Send ${money(order.paidCents)} back to ${first}`,
          text: "The order is cancelled, but the customer paid. Send it yourself, then save it here.",
        }
      : checking
        ? {
            title: `Check the shop’s ${name}`,
            text: `Open the ${name} account and look for this payment. A screenshot or a message from the customer isn’t proof.`,
          }
        : order.payState === "not_found"
          ? {
              title: `Call ${first} about the payment`,
              text: `We couldn’t find ${due}, and the customer can see that. Ask what their phone says.`,
            }
          : {
              title: `Waiting for ${first} to pay`,
              text: `${due} with ${name}. You get an email when the customer says it’s sent.`,
            };

  const facts = card
    ? []
    : refund
      ? [
          ["Amount", money(order.paidCents)],
          ["Send to", phoneText(back)],
          ["With", name],
        ]
      : checking
        ? [
            ["Amount", due],
            ["From", order.payFrom ? phoneText(order.payFrom) : "Not known"],
            ["To", order.payTo ? phoneText(order.payTo) : "The shop’s number"],
            ["Sent", order.paySentAt ? agoText(order.paySentAt, now) : "Not known"],
          ]
        : [];

  return (
    <>
      <div className="next no-print pay-next">
        <div>
          <h2 className="h2">{title}</h2>
          <p style={{ color: "#C9CDEB", margin: "8px 0 18px", maxWidth: 600 }}>{text}</p>
          {facts.length > 0 && (
            <dl className="pay-facts">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="row wr">
            {refund ? (
              <>
                {card && (
                  <a href={stripe} target="_blank" rel="noopener noreferrer" className="btn inv">
                    <Icon name="ext" size={18} />
                    Open Stripe
                  </a>
                )}
                <button type="button" className="btn amb" onClick={() => setAsking("refunded")}>
                  Refund sent
                </button>
              </>
            ) : card ? (
              <>
                <a href={`tel:${order.customerPhone}`} className="btn amb">
                  <Icon name="call" size={18} />
                  {phoneText(order.customerPhone)}
                </a>
                <button
                  type="button"
                  className="btn inv"
                  aria-disabled={Boolean(saving)}
                  onClick={() => void send("card-check")}
                >
                  {saving === "card-check" ? "Asking Stripe…" : "Check with Stripe"}
                </button>
              </>
            ) : (
              <>
                {!checking && (
                  <a href={`tel:${order.customerPhone}`} className="btn amb">
                    <Icon name="call" size={18} />
                    {phoneText(order.customerPhone)}
                  </a>
                )}
                <button
                  type="button"
                  className={checking ? "btn amb" : "btn inv"}
                  onClick={() => setAsking("received")}
                >
                  <Icon name="check" size={18} />
                  Payment received
                </button>
                {checking && (
                  <button type="button" className="btn inv" onClick={() => setAsking("not-found")}>
                    Not found
                  </button>
                )}
              </>
            )}
            <a
              href={orderChat(order)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn inv"
            >
              <Icon name="chat" size={18} />
              WhatsApp
            </a>
            {!refund && order.stage !== "cancelled" && (
              <button
                type="button"
                className="btn inv"
                aria-disabled={Boolean(saving)}
                onClick={() => void send("on-delivery")}
              >
                {saving === "on-delivery"
                  ? "Saving…"
                  : order.deliveryType === "collect"
                    ? "Change to pay at pickup"
                    : "Change to pay on delivery"}
              </button>
            )}
          </div>
        </div>
      </div>
      {asking === "received" && (
        <ReceivedDialog
          order={order}
          saving={Boolean(saving)}
          send={send}
          onClose={() => setAsking(null)}
        />
      )}
      {asking === "not-found" && (
        <Overlay label="Not found" className="dlg" onClose={() => setAsking(null)}>
          <h2 className="h2">Not found?</h2>
          <p className="mut" style={{ margin: "12px 0 20px" }}>
            The customer will see that we couldn’t find {due}
            {order.payFrom && ` from ${phoneText(order.payFrom)}`}. The order stays open, and you
            can still save the payment later.
          </p>
          <div className="row wr">
            <button
              type="button"
              className="btn pri"
              aria-disabled={Boolean(saving)}
              onClick={async () => {
                await send("not-found");
                setAsking(null);
              }}
            >
              {saving ? "Saving…" : "Tell the customer"}
            </button>
            <button type="button" className="btn" onClick={() => setAsking(null)}>
              Keep looking
            </button>
          </div>
        </Overlay>
      )}
      {asking === "refunded" && (
        <Overlay label="Refund sent" className="dlg" onClose={() => setAsking(null)}>
          <ReferenceForm
            title={`${money(order.paidCents)} is sent back?`}
            text={`Send it to ${phoneText(back)} first. This only saves that it’s done.`}
            button="Yes, it’s sent"
            saving={Boolean(saving)}
            onSave={async (reference) => {
              await send("refunded", { reference });
              setAsking(null);
            }}
          />
        </Overlay>
      )}
    </>
  );
}

/** Dollars as people type them. Null when it isn't an amount. */
function toCents(text: string) {
  const typed = text.replace(/[$,\s]/g, "");
  return /^\d{1,6}(\.\d{1,2})?$/.test(typed) ? Math.round(Number(typed) * 100) : null;
}

function ReceivedDialog({
  order,
  saving,
  send,
  onClose,
}: {
  order: AdminOrder;
  saving: boolean;
  send: Send;
  onClose: () => void;
}) {
  const due = dueCents(order);
  const [amount, setAmount] = useState((due / 100).toFixed(2));
  const [error, setError] = useState("");
  const cents = toCents(amount);
  const note =
    cents === null || cents === due
      ? "Exactly as it shows in the account."
      : cents < due
        ? `${money(due - cents)} is still missing. The customer will be asked for the rest.`
        : `That’s ${money(cents - due)} more than the order. Agree with the customer what to do with it.`;
  return (
    <Overlay label="Payment received" className="dlg" onClose={onClose}>
      <ReferenceForm
        title="Payment received"
        text="Only save this when you see the money in the shop’s account."
        button="Save payment"
        saving={saving}
        onSave={async (reference) => {
          if (!cents) {
            setError("Add how much arrived, like 192 or 45.50.");
            return document.getElementById("pay-amount")?.focus();
          }
          await send("received", { paidCents: order.paidCents, amountCents: cents, reference });
          onClose();
        }}
      >
        <div className="fld">
          <label htmlFor="pay-amount">How much arrived, in dollars?</label>
          <input
            id="pay-amount"
            className={error ? "in err" : "in"}
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            aria-invalid={Boolean(error)}
            aria-describedby="pay-amount-hint"
            onChange={(e) => {
              setAmount(e.target.value);
              setError("");
            }}
          />
          <span id="pay-amount-hint" className={error ? "hint e" : "hint"}>
            {error || note}
          </span>
        </div>
      </ReferenceForm>
    </Overlay>
  );
}

function ReferenceForm({
  title,
  text,
  button,
  saving,
  onSave,
  children,
}: {
  title: string;
  text: string;
  button: string;
  saving: boolean;
  onSave: (reference: string) => void;
  children?: React.ReactNode;
}) {
  const [reference, setReference] = useState("");
  return (
    <form
      className="stack"
      style={{ gap: 16 }}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!saving) onSave(reference);
      }}
    >
      <h2 className="h2">{title}</h2>
      <p className="mut">{text}</p>
      {children}
      <div className="fld">
        <label htmlFor="pay-reference">Reference (optional)</label>
        <input
          id="pay-reference"
          className="in"
          autoComplete="off"
          maxLength={80}
          value={reference}
          onChange={(e) => setReference(e.target.value)}
        />
        <span className="hint">The number in the message from the wallet.</span>
      </div>
      <button type="submit" className="btn pri" aria-disabled={saving}>
        {saving ? "Saving…" : button}
      </button>
    </form>
  );
}

/** The payment in short, next to the order. */
export function PaymentBox({
  order,
  saving,
  send,
}: {
  order: AdminOrder;
  saving: boolean;
  send: Send;
}) {
  const [asking, setAsking] = useState<"undo" | "received" | null>(null);
  const { payState, payMethod, paidCents, stage } = order;
  const refunded = payState === "refunded";
  const tag =
    payState === "refund_due"
      ? "Refund to send"
      : refunded
        ? "Refunded"
        : order.paidAt
          ? "Paid"
          : payState === "part"
            ? "Part paid"
            : payState === "checking"
              ? "Check it"
              : "Not paid";
  // Stripe confirmed a card payment, so only a refund in Stripe takes it back.
  const canUndo =
    payMethod !== "card" &&
    (payState === "paid" || payState === "part") &&
    stage !== "delivered" &&
    stage !== "cancelled";
  return (
    <section className="abox">
      <div className="row between">
        <h2 className="h3">Payment</h2>
        <span className="row" style={{ gap: 6 }}>
          {order.payTest && <span className="tag w">Test</span>}
          <span className={order.paidAt ? "tag g" : refunded ? "tag m" : "tag w"}>{tag}</span>
        </span>
      </div>
      <p className="row" style={{ gap: 10, marginTop: 12 }}>
        <WalletMark method={payMethod} size={30} />
        {payMethod === "on_delivery" && order.deliveryType === "collect"
          ? "Pay at pickup"
          : methodName(payMethod)}
      </p>
      {paidCents > 0 && (
        <p style={{ marginTop: 10 }}>
          {refunded ? "Sent back" : "Received"} <b>{money(paidCents)}</b>
          {payState === "part" && stage !== "delivered" && (
            <>
              , still to pay <b>{money(dueCents(order))}</b>
            </>
          )}
          {paidCents > order.totalCents && !refunded && (
            <>
              , which is <b>{money(paidCents - order.totalCents)}</b> too much
            </>
          )}
        </p>
      )}
      {canUndo && payState === "part" && (
        <button
          type="button"
          className="link sm no-print"
          style={{ minHeight: 44, marginRight: 20 }}
          onClick={() => setAsking("received")}
        >
          The rest arrived
        </button>
      )}
      {asking === "received" && (
        <ReceivedDialog order={order} saving={saving} send={send} onClose={() => setAsking(null)} />
      )}
      {canUndo && (
        <button
          type="button"
          className="link sm no-print"
          style={{ minHeight: 44 }}
          onClick={() => setAsking("undo")}
        >
          Undo this payment
        </button>
      )}
      {asking === "undo" && (
        <Overlay label="Undo this payment" className="dlg" onClose={() => setAsking(null)}>
          <h2 className="h2">Undo this payment?</h2>
          <p className="mut" style={{ margin: "12px 0 20px" }}>
            Use this when {money(paidCents)} was saved on the wrong order. The payment has to be
            checked again.
          </p>
          <div className="row wr">
            <button
              type="button"
              className="btn pri"
              aria-disabled={saving}
              onClick={() => {
                setAsking(null);
                void send("undo");
              }}
            >
              Undo payment
            </button>
            <button type="button" className="btn" onClick={() => setAsking(null)}>
              Keep it
            </button>
          </div>
        </Overlay>
      )}
    </section>
  );
}
