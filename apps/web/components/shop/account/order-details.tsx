"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { addWithNotice } from "@/components/shop/add-to-cart";
import { itemDetails } from "@/components/shop/order-items";
import { WhatsAppLink } from "@/components/shop/whatsapp-link";
import { dateTime, total } from "@/lib/format";
import { useHydrated } from "@/lib/mock/create-store";
import { deliveryOptions, paymentLabel } from "@/lib/mock/settings";
import { orderTotal, useOrders } from "@/lib/mock/stores";

export function OrderDetails({ id }: { id: string }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const order = useOrders().find((o) => o.id === id && o.mine);

  if (!order) {
    if (!hydrated) return null;
    return (
      <div className="empty">
        <h2 className="h3">We can’t find that order</h2>
        <Link href="/account/orders" className="btn pri">
          See your orders
        </Link>
      </div>
    );
  }

  return (
    <>
      <Link
        href="/account/orders"
        className="row b"
        style={{ minHeight: 44, gap: 8, marginBottom: 8, width: "fit-content" }}
      >
        <Icon name="back" size={18} />
        All orders
      </Link>
      <div className="row between wr" style={{ marginBottom: 24 }}>
        <div>
          <h2 className="h2">Order {order.id}</h2>
          <p className="mut" style={{ marginTop: 6 }}>
            Placed {dateTime(order.placedAt)}
          </p>
        </div>
        <Link href={`/track?order=${order.id}`} className="btn pri s">
          Track order
        </Link>
      </div>
      <ul style={{ borderTop: "1px solid #DDE2EE" }}>
        {order.items.map((item) => (
          <li
            className="row"
            style={{ gap: 18, padding: "18px 0", borderBottom: "1px solid #DDE2EE" }}
            key={item.productId + item.colour + item.size}
          >
            <span className="thumb" style={{ background: item.tile }}>
              <Pic src={item.image} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <h3 className="h4">{item.name}</h3>
              <p className="sm mut">{itemDetails(item)}</p>
            </div>
            <strong className="disp">{total(item.unitPrice * item.quantity)}</strong>
          </li>
        ))}
      </ul>
      <div className="g2" style={{ marginTop: 28 }}>
        <div className="panel stack">
          <h3 className="h4">{order.delivery.type === "collect" ? "Collection" : "Delivery"}</h3>
          <p className="mut">
            {order.customer.name}
            <br />
            {order.delivery.type === "collect"
              ? deliveryOptions.collect.name
              : `${order.delivery.district}, ${order.delivery.city}. ${order.delivery.landmark}`}
            <br />
            {order.customer.phone}
          </p>
        </div>
        <div className="panel stack">
          <h3 className="h4">Payment</h3>
          <div className="kv">
            <span className="mut">Method</span>
            <span>{paymentLabel(order.payment.method, order.delivery.type).name}</span>
          </div>
          <div className="kv">
            <span className="mut">Delivery fee</span>
            <span>{order.delivery.fee ? total(order.delivery.fee) : "Free"}</span>
          </div>
          <div className="kv b">
            <span>Total</span>
            <span>{total(orderTotal(order))}</span>
          </div>
        </div>
      </div>
      <div className="row wr no-print" style={{ marginTop: 24 }}>
        <button
          type="button"
          className="btn sec2 s"
          onClick={() => {
            order.items.forEach(({ productId, colour, size, quantity }) =>
              addWithNotice({ productId, colour, size, quantity }),
            );
            router.push("/cart");
          }}
        >
          Buy these again
        </button>
        <button type="button" className="btn sec2 s" onClick={() => window.print()}>
          Print receipt
        </button>
        <WhatsAppLink
          className="btn sec2 s"
          message={`Hi Fonex, I have a question about my order ${order.id}.`}
        >
          Ask about it on WhatsApp
        </WhatsAppLink>
      </div>
    </>
  );
}
