import { Pic } from "@/components/fx/pic";
import { price } from "@/lib/format";
import type { OrderItem } from "@/lib/mock/types";

export function itemDetails(item: OrderItem) {
  return [item.colour, item.size, `quantity ${item.quantity}`].filter(Boolean).join(", ");
}

export function OrderItems({ items }: { items: OrderItem[] }) {
  return items.map((item) => (
    <div className="row" style={{ gap: 14 }} key={`${item.productId}${item.colour}${item.size}`}>
      <span className="thumb" style={{ background: item.tile, width: 64, height: 64, padding: 6 }}>
        <Pic src={item.image} />
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>{item.name}</b>
        <p className="sm mut">{itemDetails(item)}</p>
      </div>
      <b>{price(item.unitPrice * item.quantity)}</b>
    </div>
  ));
}
