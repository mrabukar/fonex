"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import type { TrackedOrder } from "@fonex/shared";
import { Icon, type IconName } from "@/components/fx/icon";
import { mainItem, OrderRing } from "@/components/shop/checkout/order-ring";
import { OrderItems } from "@/components/shop/order-items";
import { WhatsAppLink } from "@/components/shop/whatsapp-link";
import { directionsLink, openText } from "@/lib/branches";
import { FALLBACK_TILE } from "@/lib/cart";
import { dateTime, total } from "@/lib/format";
import { supportPhone } from "@/lib/mock/settings";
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
  const due = total(order.totalCents / 100);
  switch (stage) {
    case "to_confirm":
      return missed
        ? {
            title: "We tried to call you",
            text: `We need to confirm your order before ${pickup ? "you come" : "we send it"}.`,
            reached: 0,
          }
        : {
            title: "We have your order",
            text: `We’ll call your number ending in ${order.phoneEnd} to confirm it.`,
            reached: 0,
          };
    case "ready":
      return pickup
        ? {
            title: branch ? `Ready for you at ${branch.name}` : "Ready for you",
            text: `Bring your order number and ${due}.`,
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
        text: `Have ${due} ready. You pay the driver when it arrives.`,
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
        text: "You paid nothing. Call us if you didn’t expect this.",
        reached: 0,
      };
  }
}

function stepsOf(
  order: TrackedOrder,
): { name: string; icon: IconName; at: Date | string | null }[] {
  const ordered = { name: "Ordered", icon: "file", at: order.createdAt } as const;
  return order.deliveryType === "collect"
    ? [
        ordered,
        { name: "Ready for pickup", icon: "store", at: order.confirmedAt },
        { name: "Picked up", icon: "bag", at: order.deliveredAt },
      ]
    : [
        ordered,
        { name: "Confirmed", icon: "call", at: order.confirmedAt },
        { name: "Out for delivery", icon: "truck", at: order.withDriverAt },
        { name: "Delivered", icon: "home", at: order.deliveredAt },
      ];
}

export function OrderProgress({ order, outdated }: { order: TrackedOrder; outdated: boolean }) {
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
  const at = { to_confirm: 0, ready: 1, with_driver: 2, delivered: steps.length, cancelled: 0 }[
    stage
  ];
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
  const actions = missed ? (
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
                  {i > at ? "Waiting" : s.at ? dateTime(String(s.at)) : "Done"}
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
        <div className="kv">
          <span className="mut">
            {done
              ? "Paid"
              : stage === "cancelled"
                ? "Total"
                : pickup
                  ? "Pay at pickup"
                  : "Pay on delivery"}
          </span>
          <b className="disp">{total(order.totalCents / 100)}</b>
        </div>
      </section>
    </>
  );
}
