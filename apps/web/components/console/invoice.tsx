"use client";

import { useEffect, useState } from "react";
import { dueCents, methodName, payHolds, type AdminOrder, type AdminOrderRow } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { arcs } from "@/components/fx/orbit";
import { Overlay } from "@/components/fx/overlay";
import { Pic } from "@/components/fx/pic";
import { apiClient } from "@/lib/api-client";
import { siteConfig as company } from "@/lib/content";
import { date, total } from "@/lib/format";
import { ORDERS, paperName, phoneText } from "@/lib/orders";
import { messageOf } from "./message-of";

const money = (cents: number) => total(cents / 100);

/** The browser suggests the page title as the name of the PDF. */
function print(name: string) {
  const title = document.title;
  document.title = name;
  window.addEventListener("afterprint", () => (document.title = title), { once: true });
  window.print();
}

/** Shows the invoice coming out of a printer, ready to print or save. */
export function Invoice({
  order: known,
  onClose,
}: {
  /** The list knows less about an order, so the rest is loaded here. */
  order: AdminOrder | AdminOrderRow;
  onClose: () => void;
}) {
  const [order, setOrder] = useState<AdminOrder | null>("events" in known ? known : null);
  const [failed, setFailed] = useState("");
  const name = paperName(known);
  const { number } = known;
  const missing = !order;

  useEffect(() => {
    if (!missing) return;
    let gone = false;
    apiClient.get<AdminOrder>(`${ORDERS}/${number}`).then(
      (all) => !gone && setOrder(all),
      (err) => !gone && setFailed(messageOf(err, "It didn’t load. Close this and try again.")),
    );
    return () => {
      gone = true;
    };
  }, [missing, number]);

  return (
    <Overlay label={`${name} ${number}`} className="paper-view" onClose={onClose}>
      <div className="paper-room" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div className="paper-bar no-print">
          <button type="button" className="btn inv" onClick={onClose}>
            <Icon name="x" size={18} />
            Close
          </button>
          {order && (
            <button
              type="button"
              className="btn amb"
              onClick={() => print(`Fonex ${name.toLowerCase()} ${number}`)}
            >
              <Icon name="file" size={18} />
              Print or save as PDF
            </button>
          )}
        </div>
        <div className="paper-slot" />
        <div className="paper-out">
          {order ? (
            <div className="paper">
              <Paper order={order} name={name} />
            </div>
          ) : (
            <p role={failed ? "alert" : "status"}>{failed || "Getting it ready…"}</p>
          )}
        </div>
      </div>
    </Overlay>
  );
}

function Paper({ order, name }: { order: AdminOrder; name: string }) {
  const collect = order.deliveryType === "collect";
  const cancelled = order.stage === "cancelled";
  const part = order.payState === "part" && !order.paidAt;
  return (
    <article className="invoice">
      <header>
        <div className="logo">
          <Pic src="/shop/logo.webp" eager />
          <div>
            <b>
              FON<i>EX</i>
            </b>
            <p>{company.name}</p>
          </div>
        </div>
        <div>
          <h2>{name}</h2>
          <p>
            <b>{order.number}</b>,{" "}
            <span style={{ whiteSpace: "nowrap" }}>{date(String(order.createdAt))}</span>
          </p>
        </div>
      </header>

      <div className="facts">
        <section>
          <span className="mark">
            <Icon name="user" size={18} />
          </span>
          <div>
            <h3>Customer</h3>
            <p className="who">{order.customerName}</p>
            <p>{phoneText(order.customerPhone)}</p>
            {order.customerEmail && <p>{order.customerEmail}</p>}
          </div>
        </section>
        <section>
          <span className="mark">
            <Icon name={collect ? "store" : "truck"} size={18} />
          </span>
          <div>
            <h3>{collect ? "Pick up from" : "Deliver to"}</h3>
            <p className="who">
              {collect ? order.branchName : `${order.district}, ${order.region}`}
            </p>
            <p>
              {collect
                ? [order.branch?.address, order.branch?.city].filter(Boolean).join(", ")
                : order.landmark}
            </p>
          </div>
        </section>
      </div>

      <table>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col" className="n q">
              Quantity
            </th>
            <th scope="col" className="n unit">
              Price
            </th>
            <th scope="col" className="n">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((i) => (
            <tr key={i.id}>
              <td>
                <div className="what">
                  <span className="t" style={{ background: i.tile ?? "#F4F6FB" }}>
                    <Pic src={i.imageUrl} eager />
                  </span>
                  <div>
                    <b>{i.name}</b>
                    <p className="mut">{[i.colour, i.size].filter(Boolean).join(", ")}</p>
                    <p className="mut each">
                      {i.quantity} x {money(i.unitCents)}
                    </p>
                  </div>
                </div>
              </td>
              <td className="n q">{i.quantity}</td>
              <td className="n unit">{money(i.unitCents)}</td>
              <td className="n">
                <b>{money(i.unitCents * i.quantity)}</b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="sums">
        {order.paidAt || cancelled ? (
          <Stamp
            text={cancelled ? "Cancelled" : "Paid"}
            on={cancelled ? "" : date(String(order.paidAt))}
          />
        ) : (
          <p className="mut">{payHolds(order)
              ? `Pay with ${methodName(order.payMethod)}.`
              : collect
                ? "Pay at pickup."
                : "Pay on delivery."}</p>
        )}
        <dl>
          <div>
            <dt>Items</dt>
            <dd>{money(order.subtotalCents)}</dd>
          </div>
          <div>
            <dt>{collect ? "Pickup" : "Delivery"}</dt>
            <dd>{order.deliveryCents ? money(order.deliveryCents) : "Free"}</dd>
          </div>
          {part && (
            <div>
              <dt>Paid with {methodName(order.payMethod)}</dt>
              <dd>-{money(order.paidCents)}</dd>
            </div>
          )}
          <div className="due">
            <dt>{order.paidAt ? "Total paid" : cancelled ? "Total" : "Total to pay"}</dt>
            <dd className="disp">{money(part && !cancelled ? dueCents(order) : order.totalCents)}</dd>
          </div>
        </dl>
      </div>

      <div className="foot">
        <p>
          <b>Thank you for choosing Fonex.</b>
          <br />
          Questions? Tell us the number {order.number}.
        </p>
        <p>
          {company.phone}
          <br />
          {company.email}
          <br />
          {company.website}
        </p>
      </div>
    </article>
  );
}

/** The three arcs of the logo as a rubber stamp. */
function Stamp({ text, on }: { text: string; on: string }) {
  return (
    <svg
      className={on ? "stamp" : "stamp no"}
      viewBox="-104 -104 208 208"
      role="img"
      aria-label={[text, on].filter(Boolean).join(" ")}
    >
      <path d={arcs.join("")} fill="currentColor" stroke="currentColor" strokeWidth="5" />
      <text y={on ? 8 : 9} fill="currentColor">
        {text}
      </text>
      {on && (
        <text className="on" y={34} fill="currentColor">
          {on}
        </text>
      )}
    </svg>
  );
}
