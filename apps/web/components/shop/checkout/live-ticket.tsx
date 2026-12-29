import type { ComponentProps } from "react";
import { OrderItems } from "@/components/shop/order-items";

/** The order as a ticket that fills in while the shopper types. The same ticket is theirs after ordering. */
export function LiveTicket({
  items,
  name,
  phone,
  collect,
  place,
  placeId,
  fee,
  payWith,
  due,
}: {
  items: ComponentProps<typeof OrderItems>["items"];
  name: string;
  phone: string;
  collect: boolean;
  place: string;
  /** Changes with the chosen place, but not with each letter of the landmark. */
  placeId: string;
  fee: string;
  /** "Pay with EVC Plus" or "Pay by card". Empty: paid at the door. */
  payWith: string;
  due: string;
}) {
  const line = (label: string, value: string, empty: string) => (
    <div className="line">
      <span className="sm mut">{label}</span>
      {value ? <b>{value}</b> : <span className="blank">{empty}</span>}
    </div>
  );
  return (
    <div className="ticket live">
      <OrderItems items={items} />
      <div>
        {line("For", name, "Your name")}
        {line("Phone", phone, "Your number")}
        <div key={placeId} className={place ? "inked" : undefined}>
          {line(
            collect ? "Pick up from" : "Deliver to",
            place,
            collect ? "Your branch" : "Your district",
          )}
        </div>
        {line(collect ? "Pickup" : "Delivery", fee, "Depends on your district")}
      </div>
      <div className="tear" />
      <div className="row between">
        <span className="sm mut">{payWith || (collect ? "Pay at pickup" : "Pay on delivery")}</span>
        <strong className="disp">{due}</strong>
      </div>
    </div>
  );
}
