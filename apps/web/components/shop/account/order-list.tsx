import Link from "next/link";
import { Pic } from "@/components/fx/pic";
import { date, total } from "@/lib/format";
import { orderTitle, orderTotal } from "@/lib/mock/stores";
import type { Order, OrderStage } from "@/lib/mock/types";

export const customerStage: Record<OrderStage, { label: string; className: string }> = {
  to_confirm: { label: "Waiting for our call", className: "tag w" },
  ready: { label: "Confirmed", className: "tag w" },
  with_driver: { label: "Out for delivery", className: "tag w" },
  delivered: { label: "Delivered", className: "tag g" },
  cancelled: { label: "Cancelled", className: "tag m" },
};

export function OrderList({ orders }: { orders: Order[] }) {
  return (
    <ul>
      {orders.map((o) => (
        <li className="ord" key={o.id}>
          <div className="row" style={{ gap: 6 }}>
            {o.items.slice(0, 2).map((item) => (
              <span
                className="thumb"
                key={item.productId + item.colour}
                style={{ background: item.tile, width: 68, height: 68, padding: 7 }}
              >
                <Pic src={item.image} />
              </span>
            ))}
          </div>
          <div className="stack" style={{ gap: 5, alignItems: "flex-start" }}>
            <b>{orderTitle(o)}</b>
            <span className="sm mut">
              {o.id}, {date(o.placedAt)}
            </span>
            <span className={customerStage[o.stage].className}>{customerStage[o.stage].label}</span>
          </div>
          <div className="stack" style={{ alignItems: "flex-end", gap: 6 }}>
            <strong className="disp">{total(orderTotal(o))}</strong>
            <Link
              href={`/account/orders/${o.id}`}
              className="link"
              style={{ minHeight: 36, display: "flex", alignItems: "center" }}
            >
              View order
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}
