"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/fx/icon";
import { Orbit, StageMark } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { downloadCsv } from "@/lib/download-csv";
import { date, price } from "@/lib/format";
import {
  advanceOrder,
  nextStep,
  orderTitle,
  orderTotal,
  updateOrder,
  useOrders,
} from "@/lib/mock/stores";
import { orderStageLabels, orderStages, type Order, type OrderStage } from "@/lib/mock/types";
import { SearchBox } from "./search-box";
import { Tabs } from "./tabs";

export const stageMarks = {
  to_confirm: "s0",
  ready: "s1",
  with_driver: "s2",
  delivered: "s3",
  cancelled: "sx",
} as const;

export function Orders() {
  const params = useSearchParams();
  const orders = useOrders();
  const asked = params.get("stage") as OrderStage;
  const [tab, setTab] = useState<OrderStage | "all">(orderStages.includes(asked) ? asked : "all");
  const [q, setQ] = useState("");
  const [moved, setMoved] = useState<{ before: Order; to: OrderStage } | null>(null);

  const text = q.trim().toLowerCase();
  const shown = orders.filter(
    (o) =>
      (tab === "all" || o.stage === tab) &&
      `${o.id} ${o.customer.name} ${o.customer.phone} ${o.items.map((i) => i.name).join(" ")}`
        .toLowerCase()
        .includes(text),
  );

  function advance(order: Order) {
    setMoved({ before: order, to: nextStep(order.stage)!.stage });
    advanceOrder(order.id);
  }

  return (
    <>
      <div className="ahd">
        <h1 className="h1">Orders</h1>
        <div className="row">
          <SearchBox label="Search orders" value={q} onChange={setQ} />
          <button
            type="button"
            className="btn sec2 no-m"
            onClick={() =>
              downloadCsv("fonex-orders", [
                ["Order", "Placed", "Stage", "Customer", "Phone", "Items", "Total"],
                ...shown.map((o) => [
                  o.id,
                  date(o.placedAt),
                  orderStageLabels[o.stage],
                  o.customer.name,
                  o.customer.phone,
                  o.items.map((i) => `${i.quantity} x ${i.name}`).join("; "),
                  orderTotal(o),
                ]),
              ])
            }
          >
            <Icon name="upload" size={18} />
            Export
          </button>
        </div>
      </div>
      <Tabs
        label="Order stage"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "all" as const, label: "All", count: orders.length },
          ...orderStages.map((s) => ({
            value: s,
            label: orderStageLabels[s],
            count: orders.filter((o) => o.stage === s).length,
          })),
        ]}
      />
      <div className="ar oc hdr">
        <span>Order</span>
        <span className="cu">Customer</span>
        <span>Stage</span>
        <span>Total</span>
        <span>Next step</span>
      </div>
      {shown.map((o) => {
        const next = nextStep(o.stage);
        return (
          <div className="ar oc" key={o.id}>
            <div className="row" style={{ gap: 14, minWidth: 0 }}>
              <span className="t" style={{ background: o.items[0].tile }}>
                <Pic src={o.items[0].image} />
              </span>
              <div style={{ minWidth: 0 }}>
                <Link href={`/admin/orders/${o.id}`} className="nm">
                  {orderTitle(o)}
                </Link>
                <p className="sm mut">
                  {o.id}, {date(o.placedAt)}
                </p>
              </div>
            </div>
            <div className="cu">
              {o.customer.name}
              <p className="sm mut">
                {o.delivery.type === "collect" ? "Collect" : `Deliver to ${o.delivery.district}`}
              </p>
            </div>
            <span className="stage3 stg">
              <StageMark stage={stageMarks[o.stage]} />
              {orderStageLabels[o.stage]}
            </span>
            <b className="tot">{price(orderTotal(o))}</b>
            <div className="act">
              {next && (
                <button
                  type="button"
                  className={o.stage === "to_confirm" ? "btn pri s" : "btn sec2 s"}
                  onClick={() => advance(o)}
                >
                  {next.action}
                </button>
              )}
            </div>
          </div>
        );
      })}
      {shown.length === 0 && (
        <div className="empty">
          <Orbit style={{ width: 110, color: "#C6CEE4" }} />
          <h2 className="h2">Nothing here</h2>
          <p className="mut">
            {text
              ? "No order matches that search."
              : "Orders at this stage will show up as they come in."}
          </p>
        </div>
      )}
      {moved && (
        <div className="bulk" role="status">
          <span style={{ flex: 1 }}>
            {moved.before.id} moved to {orderStageLabels[moved.to].toLowerCase()}
          </span>
          <button
            type="button"
            className="btn s"
            style={{ color: "#F5A623" }}
            onClick={() => {
              updateOrder(moved.before.id, moved.before);
              setMoved(null);
            }}
          >
            Undo
          </button>
        </div>
      )}
    </>
  );
}
