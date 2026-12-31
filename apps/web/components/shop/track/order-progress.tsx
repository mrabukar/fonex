"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  dueCents,
  methodName,
  paidWith,
  payHolds,
  payWith,
  type TrackedOrder,
} from "@fonex/shared";
import { Icon, type IconName } from "@/components/fx/icon";
import { mainItem, OrderRing } from "@/components/shop/checkout/order-ring";
import { PaidDialog } from "@/components/shop/pay/paid-dialog";
import { OrderItems } from "@/components/shop/order-items";
import { WhatsAppLink } from "@/components/shop/whatsapp-link";
import { directionsLink, openText } from "@/lib/branches";
import { FALLBACK_TILE } from "@/lib/cart";
import { dateTime, total } from "@/lib/format";
import { supportPhone } from "@/lib/mock/settings";
import type { Proof } from "@/lib/track-order";
import { useNow } from "@/lib/use-now";

type Moment = {
  title: string;
  text: string;
  /** How many of the ring's three arcs are gold. */
  reached: number;
};

function moment(order: TrackedOrder): Moment {
  const { stage, branch, missed } = order;
  const pickup = order.deliveryType === "collect";
  const cents = dueCents(order);
  const due = total(cents / 100);
  const paid = order.payState === "paid";
  if (stage !== "cancelled" && order.payState === "checking")
    return {
      title: "We’re checking your payment",
      text: `${due} with ${methodName(order.payMethod)}${order.payFromEnd ? `, from the number ending in ${order.payFromEnd}` : ""}. We’ll call you when it’s confirmed. Please don’t pay again.`,
      reached: 1,
    };
  if (stage !== "cancelled" && order.payState === "not_found")
    return {
      title: "We can’t find your payment yet",
      text: `We looked for ${due}${order.payFromEnd ? ` from the number ending in ${order.payFromEnd}` : ""}. Check the message on your phone. If the money left your account, don’t send it again.`,
      reached: 1,
    };
  switch (stage) {
    case "to_confirm":
      return missed
        ? {
            title: "We tried to call you",
            text: `We need to confirm your order before ${pickup ? "you come" : "we send it"}.`,
            reached: 0,
          }
        : {
            title: paid ? "Your payment arrived. Thank you" : "We have your order",
            text: `We’ll call your number ending in ${order.phoneEnd} to confirm it.`,
            reached: paid ? 1 : 0,
          };
    case "ready":
      return pickup
        ? {
            title: branch ? `Ready for you at ${branch.name}` : "Ready for you",
            text: paid
              ? "It’s paid. Just bring your order number."
              : `Bring your order number and ${due}.`,
            reached: 2,
          }
        : {
            title: "Confirmed. We’re packing it",
            text: "Next, it goes to the driver.",
            reached: 1,
          };
    case "with_driver":
      return {
        title: `On its way to ${order.district}`,
        text: paid
          ? "It’s paid. You have nothing to pay the driver."
          : `Have ${due} ready. You pay the driver when it arrives.`,
        reached: 2,
      };
    case "delivered":
      return {
        title: `${pickup ? "Picked up" : "Delivered"}. Enjoy it, ${order.firstName}`,
        text: "Thank you for choosing Fonex.",
        reached: 3,
      };
    case "cancelled":
      return {
        title: "This order was cancelled",
        text:
          {
            refund_due: `We’re sending your ${total(order.paidCents / 100)} back. Call us if it takes more than a day.`,
            refunded: `We sent your ${total(order.paidCents / 100)} back.`,
            checking:
              "You told us you paid, so we’re still looking for the money. Call us about it.",
          }[order.payState as string] ?? "You paid nothing. Call us if you didn’t expect this.",
        reached: 0,
      };
  }
}

/** A wallet is paid before the order goes on. */
const hasPayStep = ({ payMethod }: TrackedOrder) => payMethod !== "on_delivery";

function stepsOf(
  order: TrackedOrder,
): { name: string; icon: IconName; at: Date | string | null; note?: string }[] {
  const start: ReturnType<typeof stepsOf> = [
    { name: "Ordered", icon: "file", at: order.createdAt },
  ];
  if (hasPayStep(order))
    start.push({
      name: "Payment",
      icon: "phone",
      at: null,
      note:
        {
          waiting: "Waiting for you",
          checking: "Checking",
          not_found: "Not found yet",
          part: `${total(order.paidCents / 100)} received`,
        }[order.payState as string] ?? "Received",
    });
  return order.deliveryType === "collect"
    ? [
        ...start,
        { name: "Ready for pickup", icon: "store", at: order.confirmedAt },
        { name: "Picked up", icon: "bag", at: order.deliveredAt },
      ]
    : [
        ...start,
        { name: "Confirmed", icon: "call", at: order.confirmedAt },
        { name: "Out for delivery", icon: "truck", at: order.withDriverAt },
        { name: "Delivered", icon: "home", at: order.deliveredAt },
      ];
}

export function OrderProgress({
  order,
  proof,
  outdated,
  pay,
  onChange,
  onPayAgain,
}: {
  order: TrackedOrder;
  proof: Proof;
  outdated: boolean;
  /** Takes the place of the news while there is something to pay. */
  pay: React.ReactNode;
  onChange: (order: TrackedOrder) => void;
  onPayAgain: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const now = useNow();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const { stage, branch, missed } = order;
  const pickup = order.deliveryType === "collect";
  const done = stage === "delivered";
  const { title, text, reached } = moment(order);
  const main = mainItem(order.items);
  const steps = stepsOf(order);
  // The stage decides where the order is. A time can be missing.
  const paySteps = hasPayStep(order) ? 1 : 0;
  const at = {
    to_confirm: paySteps,
    ready: 1 + paySteps,
    with_driver: 2 + paySteps,
    delivered: steps.length,
    cancelled: 0,
  }[stage];
  const lost = stage !== "cancelled" && order.payState === "not_found";
  const hours = pickup && stage === "ready" && branch && now ? openText(branch, now) : null;
  const directions =
    branch && branch.latitude !== null && branch.longitude !== null
      ? directionsLink(branch.latitude, branch.longitude)
      : null;

  const call = (className: string, to = supportPhone.href, label = "Call Fonex") => (
    <a href={to} className={className}>
      <Icon name="call" />
      {label}
    </a>
  );
  const chat = (className: string, label = "WhatsApp us") => (
    <WhatsAppLink
      className={className}
      message={`Hi Fonex, I have a question about my order ${order.number}.`}
    >
      {label}
    </WhatsAppLink>
  );
  const actions = lost ? (
    <>
      <WhatsAppLink
        className="btn amb"
        message={`Hi Fonex, this is about the payment for my order ${order.number}. Here is the message I got:`}
      >
        Send us the message
      </WhatsAppLink>
      <button type="button" className="btn inv" onClick={() => setAsking(true)}>
        I paid from another number
      </button>
      <button type="button" className="btn inv" onClick={onPayAgain}>
        I haven’t paid yet
      </button>
    </>
  ) : missed && !payHolds(order) ? (
    <>
      {call("btn amb")}
      {chat("btn inv")}
    </>
  ) : done ? (
    <>
      <Link href="/products" className="btn amb">
        Shop again
      </Link>
      {chat("btn inv", "Something wrong?")}
    </>
  ) : pickup && stage === "ready" && directions ? (
    <>
      <a href={directions} target="_blank" rel="noreferrer" className="btn amb">
        <Icon name="pin" />
        Take me there
      </a>
      {branch?.phone ? call("btn inv", `tel:${branch.phone}`, "Call the branch") : chat("btn inv")}
    </>
  ) : (
    <>
      {chat("btn amb")}
      {call("btn inv")}
    </>
  );

  return (
    <>
      {pay ?? (
        <section className="track-hero">
          <OrderRing
            image={main.imageUrl}
            tile={main.tile ?? FALLBACK_TILE}
            reached={reached}
            closed={done}
          />
          <div>
            <p>Order {order.number}</p>
            <div role="status">
              <h1 className="h1" ref={heading} tabIndex={-1} style={{ outline: 0 }}>
                {title}
              </h1>
              <p className="lead">{text}</p>
              {hours && (
                <p>
                  {branch?.address && `${branch.address}. `}
                  {hours.text}
                </p>
              )}
            </div>
            <div className="row wr">{actions}</div>
          </div>
        </section>
      )}
      {asking && (
        <PaidDialog
          order={order}
          proof={proof}
          onDone={(next) => {
            setAsking(false);
            onChange(next);
          }}
          onClose={() => setAsking(false)}
        />
      )}

      {missed && (
        <p className="heads-up">
          We called {["once", "twice"][missed.count - 1] ?? `${missed.count} times`}
          {missed.count === 1 ? ", on " : ", last on "}
          {dateTime(String(missed.lastAt))}, and couldn’t reach you. Call us back and we’ll confirm
          it right away.
        </p>
      )}
      {outdated && (
        <p className="hint" role="status">
          We couldn’t check for news just now. We’ll keep trying.
        </p>
      )}

      {stage !== "cancelled" && (
        <ol className="track-steps">
          {steps.map((s, i) => (
            <li
              key={s.name}
              className={i < at ? "dn" : i === at ? "now" : undefined}
              aria-current={i === at ? "step" : undefined}
            >
              <span className="dot">
                <Icon name={i < at ? "check" : s.icon} />
              </span>
              <div>
                <b>{s.name}</b>
                <p className="sm mut">
                  {i > at ? "Waiting" : s.note ? s.note : s.at ? dateTime(String(s.at)) : "Done"}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}

      <section className="track-order" aria-labelledby="in-order">
        <h2 className="h3" id="in-order">
          In this order
        </h2>
        <OrderItems
          items={order.items.map((item) => ({
            ...item,
            unitPrice: item.unitCents / 100,
            image: item.imageUrl,
            tile: item.tile ?? FALLBACK_TILE,
          }))}
        />
        <div className="kv">
          <span className="mut">{pickup ? "Pick up from" : "Deliver to"}</span>
          <b>
            {pickup
              ? branch && `${branch.name}, ${branch.city}`
              : `${order.district}, ${order.region}`}
          </b>
        </div>
        {!pickup && (
          <div className="kv">
            <span className="mut">Delivery</span>
            <b>{order.deliveryCents ? total(order.deliveryCents / 100) : "Free"}</b>
          </div>
        )}
        {order.payState === "part" && !done && (
          <div className="kv">
            <span className="mut">{paidWith(order.payMethod)}</span>
            <b>{total(order.paidCents / 100)}</b>
          </div>
        )}
        <div className="kv">
          <span className="mut">
            {done
              ? "Paid"
              : stage === "cancelled"
                ? "Total"
                : order.payState === "paid"
                  ? paidWith(order.payMethod)
                  : order.payState === "part"
                    ? "Still to pay"
                    : payHolds(order)
                      ? payWith(order.payMethod)
                      : pickup
                        ? "Pay at pickup"
                        : "Pay on delivery"}
          </span>
          <b className="disp">
            {total((order.payState === "part" && !done ? dueCents(order) : order.totalCents) / 100)}
          </b>
        </div>
      </section>
    </>
  );
}
