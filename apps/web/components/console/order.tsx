"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/fx/icon";
import { StageMark } from "@/components/fx/orbit";
import { Overlay } from "@/components/fx/overlay";
import { Pic } from "@/components/fx/pic";
import { dateTime, plural, price, total } from "@/lib/format";
import { useHydrated } from "@/lib/mock/create-store";
import { paymentLabel } from "@/lib/mock/settings";
import {
  advanceOrder,
  cancelOrder,
  itemsTotal,
  nextStep,
  orderTotal,
  unitCount,
  updateOrder,
  useOrders,
} from "@/lib/mock/stores";
import type { OrderStage } from "@/lib/mock/types";
import { stageMarks } from "./orders";

const guide: Record<OrderStage, { title: string; text: string }> = {
  to_confirm: {
    title: "Call to confirm this order",
    text: "Check the items, the address and the payment, then mark it confirmed. The customer’s tracking page updates by itself.",
  },
  ready: { title: "Pack it and hand it over", text: "Mark it once the driver has the package." },
  with_driver: {
    title: "With the driver",
    text: "The customer sees “On its way to you”. Mark it when it arrives.",
  },
  delivered: { title: "Delivered", text: "Nothing left to do on this order." },
  cancelled: { title: "Cancelled", text: "Nothing left to do on this order." },
};

const previousStage: Partial<Record<OrderStage, OrderStage>> = {
  ready: "to_confirm",
  with_driver: "ready",
  delivered: "with_driver",
};

export function OrderPage({ id }: { id: string }) {
  const hydrated = useHydrated();
  const order = useOrders().find((o) => o.id === id);
  const [cancelling, setCancelling] = useState(false);

  if (!order) {
    if (!hydrated) return null;
    return (
      <div className="empty">
        <h1 className="h2">We can’t find that order</h1>
        <Link href="/admin/orders" className="btn pri">
          All orders
        </Link>
      </div>
    );
  }

  const next = nextStep(order.stage);
  const previous = previousStage[order.stage];
  const calling = order.stage === "to_confirm";
  const phone = `tel:${order.customer.phone.replace(/[^\d+]/g, "")}`;

  return (
    <>
      <Link
        href="/admin/orders"
        className="row sm b mut"
        style={{ gap: 8, minHeight: 44, width: "fit-content" }}
      >
        <Icon name="back" size={18} />
        Orders
      </Link>
      <div className="ahd">
        <div>
          <h1 className="h1">Order {order.id}</h1>
          <p className="mut" style={{ marginTop: 6 }}>
            Placed {dateTime(order.placedAt)}
          </p>
        </div>
        <div className="row no-print">
          <button type="button" className="btn sec2" onClick={() => window.print()}>
            <Icon name="file" size={18} />
            Print
          </button>
          {next && (
            <button type="button" className="btn sec2" onClick={() => setCancelling(true)}>
              Cancel order
            </button>
          )}
        </div>
      </div>

      <div className="next no-print">
        <StageMark stage={stageMarks[order.stage]} large />
        <div>
          <h2 className="h2">{guide[order.stage].title}</h2>
          <p style={{ color: "#C9CDEB", margin: "8px 0 18px", maxWidth: 560 }}>
            {guide[order.stage].text}
          </p>
          <div className="row wr">
            {calling && (
              <a href={phone} className="btn amb">
                <Icon name="call" size={18} />
                Call {order.customer.phone}
              </a>
            )}
            {next && (
              <button
                type="button"
                className={calling ? "btn inv" : "btn amb"}
                onClick={() => advanceOrder(order.id)}
              >
                {next.action}
              </button>
            )}
            {calling && (
              <button
                type="button"
                className="btn inv"
                onClick={() => updateOrder(order.id, { missedCalls: order.missedCalls + 1 })}
              >
                {order.missedCalls
                  ? `No answer, tried ${plural(order.missedCalls, "time")}`
                  : "No answer"}
              </button>
            )}
            {previous && (
              <button
                type="button"
                className="btn inv"
                onClick={() =>
                  updateOrder(order.id, { stage: previous, history: order.history.slice(0, -1) })
                }
              >
                Go back a step
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="acol">
        <div>
          <section className="ablk">
            <div className="row">
              <h2 className="h2">{plural(unitCount(order.items), "item")}</h2>
            </div>
            {order.items.map((i) => (
              <div
                className="ar"
                key={i.productId + i.colour + i.size}
                style={{ gridTemplateColumns: "64px minmax(0,1fr) auto auto" }}
              >
                <span className="t" style={{ background: i.tile, width: 64, height: 64 }}>
                  <Pic src={i.image} />
                </span>
                <div>
                  <b className="nm">{i.name}</b>
                  <p className="sm mut">{[i.colour, i.size].filter(Boolean).join(", ")}</p>
                </div>
                <span className="mut" aria-label={`Quantity ${i.quantity}`}>
                  {i.quantity}
                </span>
                <b>{price(i.unitPrice * i.quantity)}</b>
              </div>
            ))}
            <div style={{ maxWidth: 320, marginLeft: "auto", paddingTop: 14 }}>
              <div className="kv" style={{ padding: "6px 0" }}>
                <span className="mut">Items</span>
                <span>{total(itemsTotal(order.items))}</span>
              </div>
              <div className="kv" style={{ padding: "6px 0" }}>
                <span className="mut">Delivery</span>
                <span>{order.delivery.fee ? total(order.delivery.fee) : "Free"}</span>
              </div>
              <div className="kv" style={{ padding: "10px 0" }}>
                <b className="h3 disp">Total</b>
                <b className="h3 disp">{total(orderTotal(order))}</b>
              </div>
            </div>
          </section>
          <section className="ablk no-print">
            <h2 className="h2" style={{ marginBottom: 12 }}>
              Notes for the team
            </h2>
            <label className="sr" htmlFor="team-note">
              Note
            </label>
            <textarea
              id="team-note"
              className="in"
              placeholder="Only your team can see this"
              value={order.teamNote}
              onChange={(e) => updateOrder(order.id, { teamNote: e.target.value })}
            />
          </section>
        </div>
        <aside className="stack" style={{ gap: 16 }}>
          <section className="abox">
            <h2 className="h3" style={{ marginBottom: 10 }}>
              Customer
            </h2>
            <p>{order.customer.name}</p>
            <p>
              <a href={phone} className="mut">
                {order.customer.phone}
              </a>
            </p>
            {order.customer.email && <p className="mut">{order.customer.email}</p>}
          </section>
          <section className="abox">
            <h2 className="h3" style={{ marginBottom: 10 }}>
              {order.delivery.type === "collect" ? "Collection" : "Deliver to"}
            </h2>
            {order.delivery.type === "collect" ? (
              <p>The customer collects it from Fonex.</p>
            ) : (
              <>
                <p>
                  {order.delivery.district}, {order.delivery.city}
                </p>
                <p style={{ marginTop: 6 }}>{order.delivery.landmark}</p>
                {order.delivery.note && (
                  <p className="mut" style={{ marginTop: 6 }}>
                    {order.delivery.note}
                  </p>
                )}
              </>
            )}
          </section>
          <section className="abox">
            <h2 className="h3" style={{ marginBottom: 10 }}>
              Payment
            </h2>
            <div className="kv" style={{ alignItems: "center" }}>
              <span>{paymentLabel(order.payment.method, order.delivery.type).name}</span>
              <span className={order.payment.paid ? "tag g" : "tag w"}>
                {order.payment.paid ? "Paid" : "Not paid"}
              </span>
            </div>
            {order.stage !== "cancelled" && (
              <button
                type="button"
                className="link sm no-print"
                style={{ marginTop: 14, minHeight: 32 }}
                onClick={() =>
                  updateOrder(order.id, {
                    payment: { ...order.payment, paid: !order.payment.paid },
                  })
                }
              >
                Mark as {order.payment.paid ? "not paid" : "paid"}
              </button>
            )}
          </section>
          <section className="abox">
            <h2 className="h3" style={{ marginBottom: 14 }}>
              History
            </h2>
            <ol className="stack" style={{ gap: 10 }}>
              {[...order.history].reverse().map((h) => (
                <li className="kv" key={h.label + h.at}>
                  <span>{h.label}</span>
                  <span className="sm mut">{dateTime(h.at)}</span>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>

      {cancelling && (
        <Overlay label="Cancel order" className="dlg" onClose={() => setCancelling(false)}>
          <h2 className="h2">Cancel {order.id}?</h2>
          <p className="mut" style={{ margin: "12px 0 22px" }}>
            The customer will see it as cancelled. This can’t be undone.
          </p>
          <div className="row wr">
            <button
              type="button"
              className="btn sec2"
              style={{ color: "#B3261E" }}
              onClick={() => {
                cancelOrder(order.id);
                setCancelling(false);
              }}
            >
              Cancel order
            </button>
            <button type="button" className="btn" onClick={() => setCancelling(false)}>
              Keep it
            </button>
          </div>
        </Overlay>
      )}
    </>
  );
}
