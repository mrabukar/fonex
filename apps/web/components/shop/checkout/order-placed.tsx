"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Icon } from "@/components/fx/icon";
import { Logo } from "@/components/fx/logo";
import { OrderItems } from "@/components/shop/order-items";
import { WhatsAppLink } from "@/components/shop/whatsapp-link";
import { FALLBACK_TILE } from "@/lib/cart";
import { date, total } from "@/lib/format";
import { keepTracking } from "@/lib/track-order";
import type { Placed } from "./last-order";
import { mainItem, OrderRing } from "./order-ring";
import { ticketPicture } from "./ticket-picture";

export function OrderPlaced({ placed }: { placed: Placed }) {
  const { order, place, directions } = placed;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  const due = total(order.totalCents / 100);
  const main = mainItem(order.items);
  const collect = order.deliveryType === "collect";
  const message = [
    `My Fonex order ${order.number}`,
    ...order.items.map(
      (i) => `${i.quantity} x ${[i.name, i.colour, i.size].filter(Boolean).join(", ")}`,
    ),
    `${collect ? "Pick up from" : "Deliver to"}: ${place}`,
    `To pay: ${due}`,
  ].join("\n");

  async function copy() {
    try {
      await navigator.clipboard.writeText(order.number);
      toast.success("Order number copied");
    } catch {
      toast("Press and hold the number to copy it.");
    }
  }

  async function save() {
    const picture = await ticketPicture(placed).catch(() => null);
    if (!picture) return void toast.error("The picture wasn’t made. Take a screenshot instead.");
    const url = URL.createObjectURL(picture);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Fonex ${order.number}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  return (
    <main className="placed">
      <div className="wrap">
        <div className="thanks">
          <OrderRing image={main.imageUrl} tile={main.tile ?? FALLBACK_TILE} reached={3} closed />
          <h1 className="h1" ref={heading} tabIndex={-1} style={{ outline: 0 }}>
            <span>Thank you, {order.customerName.split(/\s+/)[0]}.</span> Your order is in.
          </h1>
          <p>
            We call <b>{order.customerPhone}</b> to confirm.{" "}
            {collect
              ? "Wait for our call before you travel."
              : `Then we bring it to ${order.district}.`}
          </p>
          <p>
            Something wrong?{" "}
            <WhatsAppLink
              className="ask"
              message={`Hi Fonex, I have a question about my order ${order.number}.`}
            >
              WhatsApp us
            </WhatsAppLink>
          </p>
        </div>
        <div className="stack" style={{ gap: 16, minWidth: 0 }}>
          <section className="ticket" aria-label="Your order ticket">
            <div className="row between">
              <Logo />
              <span className="stamp">Ordered</span>
            </div>
            <div>
              <p className="sm mut row between">
                <span>Order number</span>
                <span>{date(String(order.createdAt))}</span>
              </p>
              <div className="row between wr" style={{ columnGap: 16 }}>
                <strong className="disp order-no">{order.number}</strong>
                <button type="button" className="link" style={{ minHeight: 44 }} onClick={copy}>
                  Copy<span className="sr"> order number</span>
                </button>
              </div>
            </div>
            <OrderItems
              items={order.items.map((item) => ({
                ...item,
                unitPrice: item.unitCents / 100,
                image: item.imageUrl,
                tile: item.tile ?? FALLBACK_TILE,
              }))}
            />
            {!collect && (
              <div className="kv">
                <span>Delivery</span>
                <b>{order.deliveryCents ? total(order.deliveryCents / 100) : "Free"}</b>
              </div>
            )}
            <div className="tear" />
            <div className="row between end">
              <div style={{ minWidth: 0 }}>
                <p className="sm mut">{collect ? "Pick up from" : "Deliver to"}</p>
                <b>{place}</b>
              </div>
              <div className="pay">
                <p className="sm mut">{collect ? "Pay at pickup" : "Pay on delivery"}</p>
                <strong className="disp">{due}</strong>
              </div>
            </div>
          </section>
          <div className="ticket-acts">
            <Link
              href={`/track?order=${order.number}`}
              className="btn inv"
              onClick={() => keepTracking(order.number, order.customerPhone)}
            >
              <Icon name="truck" />
              Track this order
            </Link>
            <button type="button" className="btn inv" onClick={save}>
              <Icon name="image" />
              Save as picture
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn inv"
            >
              <Icon name="chat" />
              Share on WhatsApp
            </a>
            {directions && (
              <a href={directions} target="_blank" rel="noreferrer" className="btn inv">
                <Icon name="pin" />
                Directions
              </a>
            )}
            <Link href="/products" className="btn amb">
              Keep shopping
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
