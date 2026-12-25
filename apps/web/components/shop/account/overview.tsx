"use client";

import Link from "next/link";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { useOrders } from "@/lib/mock/stores";
import type { OrderStage } from "@/lib/mock/types";
import { customerStage, OrderList } from "./order-list";

const headline: Partial<Record<OrderStage, (name: string) => string>> = {
  to_confirm: (name) => `We have your ${name} order`,
  ready: (name) => `Your ${name} is being packed`,
  with_driver: (name) => `Your ${name} is out for delivery`,
};

export function AccountOverview() {
  const orders = useOrders().filter((o) => o.mine);
  const open = orders.find((o) => headline[o.stage]);

  return (
    <>
      {open && (
        <section
          style={{
            background: "#12144F",
            color: "#fff",
            borderRadius: 28,
            overflow: "hidden",
            position: "relative",
            padding: "clamp(24px, 3vw, 40px)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 24,
            minHeight: 250,
            marginBottom: 40,
          }}
        >
          <div
            className="stack"
            style={{ gap: 14, alignItems: "flex-start", position: "relative", zIndex: 1 }}
          >
            <span className="tag o">{customerStage[open.stage].label}</span>
            <h2 className="h2">{headline[open.stage]!(open.items[0].name)}</h2>
            <p style={{ color: "#C3CADD" }}>Order {open.id}</p>
            <Link href={`/track?order=${open.id}`} className="btn inv s">
              Track order
            </Link>
          </div>
          <div
            className="no-m"
            style={{
              position: "relative",
              width: 210,
              height: 210,
              flex: "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Orbit style={{ position: "absolute", width: 210 }} />
            <Pic
              src={open.items[0].image}
              eager
              style={{ height: 150, maxWidth: 130, objectFit: "contain", position: "relative" }}
            />
          </div>
        </section>
      )}
      <div className="row between" style={{ marginBottom: 4 }}>
        <h2 className="h3">Recent orders</h2>
        <Link href="/account/orders" className="link">
          See all
        </Link>
      </div>
      <OrderList orders={orders.slice(0, 3)} />
    </>
  );
}
