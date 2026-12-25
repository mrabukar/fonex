"use client";

import { useState } from "react";
import Link from "next/link";
import { useOrders } from "@/lib/mock/stores";
import type { OrderStage } from "@/lib/mock/types";
import { OrderList } from "./order-list";

const filters: { label: string; stages: OrderStage[] | null }[] = [
  { label: "All", stages: null },
  { label: "Open", stages: ["to_confirm", "ready", "with_driver"] },
  { label: "Delivered", stages: ["delivered"] },
  { label: "Cancelled", stages: ["cancelled"] },
];

export function OrderHistory() {
  const orders = useOrders().filter((o) => o.mine);
  const [picked, setPicked] = useState(0);
  const { stages } = filters[picked];
  const shown = orders.filter((o) => !stages || stages.includes(o.stage));

  return (
    <>
      <div className="row between wr" style={{ marginBottom: 12 }}>
        <h2 className="h2">Orders</h2>
        <div className="chips" role="group" aria-label="Filter orders">
          {filters.map((f, i) => (
            <button
              key={f.label}
              type="button"
              className={i === picked ? "chip on" : "chip"}
              aria-pressed={i === picked}
              onClick={() => setPicked(i)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
      {shown.length ? (
        <OrderList orders={shown} />
      ) : (
        <div className="empty">
          <h3 className="h3">No orders here</h3>
          <Link href="/products" className="btn pri">
            Start shopping
          </Link>
        </div>
      )}
    </>
  );
}
