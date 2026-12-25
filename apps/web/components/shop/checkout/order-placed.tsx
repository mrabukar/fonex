import Link from "next/link";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { OrderItems } from "@/components/shop/order-items";
import { WhatsAppLink } from "@/components/shop/whatsapp-link";
import { total } from "@/lib/format";
import { orderTotal } from "@/lib/mock/stores";
import type { Order } from "@/lib/mock/types";

export function OrderPlaced({ order }: { order: Order }) {
  return (
    <main className="wrap" style={{ paddingBlock: "56px 88px" }}>
      <div className="track">
        <div className="stack" style={{ gap: 20, alignItems: "flex-start" }}>
          <h1 className="h1">Thank you. Your order is in.</h1>
          <p className="lead">
            Order <b style={{ color: "#0B1226" }}>{order.id}</b>. We will contact you on{" "}
            {order.customer.phone} to confirm{" "}
            {order.delivery.type === "collect" ? "when to collect it" : "delivery"}.
          </p>
          <div className="row wr">
            <Link href={`/track?order=${order.id}`} className="btn pri">
              Track this order
            </Link>
            <Link href="/products" className="btn sec2">
              Keep shopping
            </Link>
            <WhatsAppLink message={`Hi Fonex, I have a question about my order ${order.id}.`}>
              WhatsApp us
            </WhatsAppLink>
          </div>
          <div
            className="stack"
            style={{ width: "100%", borderTop: "1px solid #DDE2EE", marginTop: 16, paddingTop: 20 }}
          >
            <OrderItems items={order.items} />
            <div className="kv" style={{ paddingTop: 12, borderTop: "1px solid #DDE2EE" }}>
              <span>Delivery</span>
              <span>{order.delivery.fee ? total(order.delivery.fee) : "Free"}</span>
            </div>
            <div className="kv b">
              <span>Total</span>
              <span>{total(orderTotal(order))}</span>
            </div>
          </div>
        </div>
        <div
          style={{
            background: "#12144F",
            borderRadius: 28,
            minHeight: 540,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <Orbit style={{ position: "absolute", width: "78%", maxWidth: 440 }} />
          <Pic
            src={order.items[0].image}
            eager
            style={{ height: 330, maxWidth: "60%", objectFit: "contain", position: "relative" }}
          />
        </div>
      </div>
    </main>
  );
}
