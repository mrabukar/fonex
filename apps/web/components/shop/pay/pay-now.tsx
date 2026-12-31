"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  dialCode,
  dueCents,
  methodName,
  walletNumber,
  wallets,
  type PaymentMethod,
  type TrackedOrder,
  type Wallet,
} from "@fonex/shared";
import { toast } from "sonner";
import { Icon } from "@/components/fx/icon";
import { WalletMark } from "@/components/fx/wallet-mark";
import { mainItem, OrderRing } from "@/components/shop/checkout/order-ring";
import { WhatsAppLink } from "@/components/shop/whatsapp-link";
import { FALLBACK_TILE } from "@/lib/cart";
import { price } from "@/lib/format";
import { supportPhone } from "@/lib/mock/settings";
import { changeMethod, checkCard, payProblem, startCard } from "@/lib/pay-order";
import type { Proof } from "@/lib/track-order";
import { PaidDialog } from "./paid-dialog";

/** Copies text, or says how to do it by hand. */
async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast(`Press and hold the ${what.toLowerCase()} to copy it.`);
  }
}

/** Shows exactly what to send, where, and which name to expect. */
export function PayNow({
  order,
  proof,
  onChange,
}: {
  order: TrackedOrder;
  proof: Proof;
  onChange: (order: TrackedOrder) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState<PaymentMethod | null>(null);
  const [problem, setProblem] = useState("");
  const main = mainItem(order.items);
  const cents = dueCents(order);
  const amount = price(cents / 100);
  const part = order.paidCents > 0;

  async function change(method: PaymentMethod) {
    if (busy) return;
    setBusy(method);
    setProblem("");
    try {
      onChange(await changeMethod(order.number, proof, method));
    } catch (err) {
      setProblem(payProblem(err));
    }
    setBusy(null);
  }

  // Paid first, so never switched to paying at the door or the branch here.
  const others: PaymentMethod[] = order.otherWallets;

  return (
    <>
      <section className="track-hero pay-now" aria-label="Payment">
        <div className="pay-side">
          <OrderRing image={main.imageUrl} tile={main.tile ?? FALLBACK_TILE} reached={1} />
          <h1 className="h1" ref={heading} tabIndex={-1} style={{ outline: 0 }}>
            {part ? (
              <>
                <span>{price(order.paidCents / 100)} arrived.</span> {amount} is still missing.
              </>
            ) : (
              <>
                <span>Your order is in.</span> Now pay {amount}.
              </>
            )}
          </h1>
          <p>
            Order <b>{order.number}</b>. We start preparing it when your payment arrives.
          </p>
        </div>

        <div className="pay-ticket">
          <div className="ticket">
            {order.payMethod === "card" ? (
              <CardTicket order={order} proof={proof} cents={cents} onChange={onChange} />
            ) : order.payTo ? (
              <Ticket
                wallet={order.payMethod as Wallet}
                payTo={order.payTo}
                cents={cents}
                onSent={() => setAsking(true)}
              />
            ) : (
              <div>
                <h2 className="h3">{methodName(order.payMethod)} is off at the moment</h2>
                <p className="mut" style={{ marginTop: 8 }}>
                  {others.length
                    ? "Choose another way to pay below."
                    : "Call us, and we’ll help you."}{" "}
                  If you already paid, press the button.
                </p>
                <button
                  type="button"
                  className="btn sec2"
                  style={{ marginTop: 16 }}
                  onClick={() => setAsking(true)}
                >
                  I’ve sent the payment
                </button>
              </div>
            )}
          </div>
          {problem && (
            <p className="heads-up" role="alert">
              {problem}
            </p>
          )}
          <div className="pay-other">
            {others.map((method) => (
              <button
                key={method}
                type="button"
                aria-disabled={busy !== null}
                onClick={() => void change(method)}
              >
                {busy === method
                  ? "Changing…"
                  : method === "card"
                    ? "Pay by card instead"
                    : `Use ${methodName(method)}`}
              </button>
            ))}
            <WhatsAppLink
              className="ask"
              message={`Hi Fonex, I need help paying for my order ${order.number}.`}
            >
              WhatsApp us
            </WhatsAppLink>
          </div>
        </div>
      </section>
      {asking && (
        <PaidDialog
          order={order}
          proof={proof}
          onDone={(next) => {
            setAsking(false);
            onChange(next);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}

function Ticket({
  wallet,
  payTo,
  cents,
  onSent,
}: {
  wallet: Wallet;
  payTo: { receiver: string; holderName: string };
  cents: number;
  onSent: () => void;
}) {
  const { name, dial } = wallets[wallet];
  const code = dialCode(wallet, payTo.receiver, cents);
  const number = walletNumber(payTo.receiver);
  const amount = price(cents / 100);
  /** As it is typed: 45.50, without the dollar sign or commas. */
  const typed = cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100);
  // iPhones refuse to dial codes from a web page.
  const canDial = code && /Android/.test(navigator.userAgent);
  const send = (
    <>
      Send to <b className="whole">{number}</b>
    </>
  );
  const enter = (
    <>
      Enter <b className="whole">{typed}</b>
    </>
  );
  const steps =
    wallet === "evc_plus"
      ? [
          <>
            Dial <b>*770#</b> and enter your PIN
          </>,
          <>
            Choose <b>4</b>, send money
          </>,
          send,
          enter,
        ]
      : [`Open ${name} on your phone`, send, enter];

  return (
    <>
      <div>
        <h2 className="pay-with">
          <WalletMark method={wallet} size={52} />
          {code ? `Dial this on your ${name} phone` : `Pay with ${name}`}
        </h2>
        {code ? (
          <div className="dial">
            <span>
              <b>{dial}</b>
              <small>{name}</small>
            </span>
            <span className="to">
              <b>{number}</b>
              <small>Fonex’s number</small>
            </span>
            <span className="due">
              <b>{code.slice(dial!.length + number.length)}</b>
              <small>Your total</small>
            </span>
          </div>
        ) : (
          <ol className="pay-steps">
            {steps.map((step, i) => (
              <li key={i}>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        )}
        <div className="row wr" style={{ gap: 10, marginTop: 20 }}>
          {canDial && (
            <a href={`tel:${code.replace("#", "%23")}`} className="btn pri s">
              <Icon name="call" size={18} />
              Open my dialler
            </a>
          )}
          {code && (
            <button type="button" className="btn sec2 s" onClick={() => void copy(code, "Code")}>
              Copy code
            </button>
          )}
          <button type="button" className="btn sec2 s" onClick={() => void copy(number, "Number")}>
            Copy number
          </button>
          {!code && (
            <button type="button" className="btn sec2 s" onClick={() => void copy(typed, "Amount")}>
              Copy amount
            </button>
          )}
        </div>
      </div>
      <div className="tear" />
      <div>
        <h3 className="b">Before your PIN, check that your phone shows this</h3>
        <dl className="pay-check">
          <div>
            <dt>Name</dt>
            <dd>{payTo.holderName}</dd>
          </div>
          <div>
            <dt>Amount</dt>
            <dd>{amount}</dd>
          </div>
        </dl>
        <p className="sm mut">
          If anything is different, stop and call{" "}
          <a href={supportPhone.href} className="link">
            {supportPhone.label}
          </a>
          .
        </p>
      </div>
      <button type="button" className="btn amb full" onClick={onSent}>
        I’ve sent the payment
      </button>
    </>
  );
}

/** Card payments happen on Stripe's page. Only Stripe's answer marks the order paid. */
function CardTicket({
  order,
  proof,
  cents,
  onChange,
}: {
  order: TrackedOrder;
  proof: Proof;
  cents: number;
  onChange: (order: TrackedOrder) => void;
}) {
  // Stripe sends the customer back with ?card=back or ?card=cancelled. Read once.
  const [back] = useState(useSearchParams().get("card"));
  const [state, setState] = useState<"idle" | "going" | "checking" | "slow">(
    back === "back" ? "checking" : "idle",
  );
  const [problem, setProblem] = useState("");
  // The order page makes a new one on each render, and that mustn't restart the checks.
  const changed = useRef(onChange);
  useEffect(() => {
    changed.current = onChange;
  }, [onChange]);

  useEffect(() => {
    // So a reload doesn't say "back from Stripe" again.
    if (back) window.history.replaceState(null, "", `/track?order=${order.number}${location.hash}`);
  }, [back, order.number]);

  useEffect(() => {
    if (state !== "checking") return;
    let tries = 0;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const ask = async () => {
      try {
        const next = await checkCard(order.number, proof);
        if (stopped) return;
        if (next.payState !== order.payState || next.paidCents !== order.paidCents)
          return changed.current(next);
      } catch {
        // Asked again below.
      }
      if (stopped) return;
      if (++tries >= 6) setState("slow");
      else timer = setTimeout(ask, 2500);
    };
    timer = setTimeout(ask, 0);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [state, order.number, order.payState, order.paidCents, proof]);

  async function pay() {
    if (state === "going") return;
    setState("going");
    setProblem("");
    try {
      const { url } = await startCard(order.number, proof);
      if (url) return window.location.assign(url);
      onChange(await checkCard(order.number, proof));
    } catch (err) {
      setProblem(payProblem(err));
    }
    setState("idle");
  }

  const amount = price(cents / 100);
  const waiting = state === "checking" || state === "slow";
  return (
    <>
      <div>
        <h2 className="pay-with">
          <WalletMark method="card" size={52} />
          {waiting ? "Checking your card payment" : `Pay ${amount} by card`}
        </h2>
        {state === "checking" ? (
          <p className="mut" role="status">
            This takes a few seconds. Please don’t pay again.
          </p>
        ) : state === "slow" ? (
          <p className="mut" role="status">
            The card company hasn’t confirmed it yet. If your card was charged, this page shows it
            soon. Please don’t pay again, or call{" "}
            <a href={supportPhone.href} className="link">
              {supportPhone.label}
            </a>
            .
          </p>
        ) : (
          <>
            {back === "cancelled" && (
              <p className="heads-up" role="status" style={{ marginTop: 0 }}>
                Your card wasn’t charged. Try again, or choose another way to pay.
              </p>
            )}
            <p className="mut">
              Visa or Mastercard, on Stripe’s secure page. Fonex never sees your card number.
            </p>
          </>
        )}
        {problem && (
          <p className="heads-up" role="alert">
            {problem}
          </p>
        )}
      </div>
      {state === "slow" ? (
        <button type="button" className="btn sec2 full" onClick={() => setState("checking")}>
          Check again
        </button>
      ) : (
        !waiting && (
          <button
            type="button"
            className="btn amb full"
            aria-disabled={state === "going"}
            onClick={() => void pay()}
          >
            {state === "going" ? "Opening the card page…" : `Pay ${amount} by card`}
          </button>
        )
      )}
    </>
  );
}
