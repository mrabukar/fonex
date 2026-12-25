"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@/components/fx/icon";
import { OrbitProgress } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { WhatsAppLink } from "@/components/shop/whatsapp-link";
import { dateTime } from "@/lib/format";
import { useHydrated } from "@/lib/mock/create-store";
import { supportPhone } from "@/lib/mock/settings";
import { useOrders } from "@/lib/mock/stores";
import type { Order, OrderStage } from "@/lib/mock/types";

const messages: Record<OrderStage, { reached: number; title: string; text: string }> = {
  to_confirm: { reached: 0, title: "We have your order", text: "We will call you to confirm it." },
  ready: { reached: 1, title: "Order confirmed", text: "We are getting your order ready." },
  with_driver: {
    reached: 2,
    title: "On its way to you",
    text: "Your order has left Fonex and is with the driver.",
  },
  delivered: { reached: 3, title: "Delivered", text: "Your order has arrived. Enjoy it." },
  cancelled: { reached: 0, title: "Order cancelled", text: "Call us if you didn’t expect this." },
};

const steps = [
  { name: "Confirmed", log: "Confirmed" },
  { name: "On its way", log: "Left with driver" },
  { name: "Delivered", log: "Delivered" },
];

export function TrackPage() {
  const id = useSearchParams().get("order")?.toUpperCase() ?? "";
  const orders = useOrders();
  const hydrated = useHydrated();
  // Only orders placed on this browser open from a link. Others need the phone number too.
  const [unlocked, setUnlocked] = useState("");
  const order = orders.find((o) => o.id === id && (o.mine || o.id === unlocked));

  if (!hydrated) return <div style={{ minHeight: "80vh" }} />;

  return (
    <div className="wrap" style={{ paddingBlock: "44px 72px" }}>
      {order ? <Progress order={order} /> : <h1 className="h1">Track an order</h1>}
      <Finder
        orders={orders}
        again={Boolean(order)}
        missing={Boolean(id) && !order}
        startId={order ? "" : id}
        onFound={setUnlocked}
      />
    </div>
  );
}

function Progress({ order }: { order: Order }) {
  const { reached, title, text } = messages[order.stage];
  const cancelled = order.stage === "cancelled";
  const item = order.items[0];

  return (
    <div className="track">
      <div
        style={{
          background: "#12144F",
          color: "#fff",
          borderRadius: 28,
          aspectRatio: "1/1",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <OrbitProgress reached={reached} label={title} />
        <Pic
          src={item.image}
          alt={item.name}
          eager
          style={{ height: "52%", maxWidth: "56%", objectFit: "contain", position: "relative" }}
        />
      </div>
      <div className="stack" style={{ gap: 24 }}>
        <div>
          <p className="mut" style={{ marginBottom: 10 }}>
            Order {order.id}
          </p>
          <h1 className="h1">{title}</h1>
          <p className="lead" style={{ marginTop: 14 }}>
            {text}
          </p>
        </div>
        {!cancelled && (
          <ol className="tl2">
            {steps.map((s, i) => {
              const done = reached > i;
              const at = order.history.find((h) => h.label === s.log)?.at;
              return (
                <li key={s.name} className={reached > i + 1 ? "dn" : undefined}>
                  <span className={done ? "stp dn" : reached === i ? "stp on" : "stp"}>
                    {done ? <Icon name="check" size={18} /> : i + 1}
                  </span>
                  <div>
                    <b style={{ fontSize: 18 }}>{s.name}</b>
                    <p className="sm mut">{at ? dateTime(at) : "Waiting"}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <div className="row wr">
          <a href={supportPhone.href} className="btn pri">
            Call about this order
          </a>
          <WhatsAppLink message={`Hi Fonex, I have a question about my order ${order.id}.`}>
            WhatsApp us
          </WhatsAppLink>
          {order.mine && (
            <Link href={`/account/orders/${order.id}`} className="btn sec2">
              Order details
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

function Finder({
  orders,
  again,
  missing,
  startId,
  onFound,
}: {
  orders: Order[];
  again: boolean;
  missing: boolean;
  startId: string;
  onFound: (id: string) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [failed, setFailed] = useState(false);

  return (
    <section
      className="split"
      style={{
        marginTop: again ? 72 : 32,
        background: "#F4F6FB",
        borderRadius: 28,
        padding: "clamp(22px, 4vw, 48px)",
        gap: 28,
        alignItems: "center",
      }}
    >
      <div>
        <h2 className="h3">{again ? "Track another order" : "Find your order"}</h2>
        <p className="mut" style={{ marginTop: 8 }}>
          No account needed. Use the order number from your confirmation.
        </p>
      </div>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const digits = (value: unknown) => String(value ?? "").replace(/\D/g, "");
          const id = String(data.get("order")).trim().toUpperCase();
          const found = orders.find(
            (o) => o.id === id && digits(o.customer.phone) === digits(data.get("phone")),
          );
          setFailed(!found);
          if (!found) return;
          onFound(found.id);
          router.push(`${pathname}?order=${found.id}`);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      >
        <div className="g2">
          <div className="fld">
            <label htmlFor="order">Order number</label>
            <input
              id="order"
              name="order"
              className="in"
              placeholder="FX-000000"
              required
              defaultValue={startId}
            />
          </div>
          <div className="fld">
            <label htmlFor="order-phone">Phone number</label>
            <input
              id="order-phone"
              name="phone"
              className="in"
              placeholder="+252"
              inputMode="tel"
              required
            />
          </div>
        </div>
        {(failed || missing) && (
          <p className="hint e" role="alert">
            {failed
              ? "We can’t find an order with that number and phone. Check both and try again."
              : "Add the phone number you ordered with to see this order."}
          </p>
        )}
        <button type="submit" className="btn sec2">
          Find order
        </button>
      </form>
    </section>
  );
}
