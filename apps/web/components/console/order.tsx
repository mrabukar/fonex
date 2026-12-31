"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { dueCents, nextStage, previousStage, type AdminOrder } from "@fonex/shared";
import { toast } from "sonner";
import { Icon } from "@/components/fx/icon";
import { StageMark } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { ApiError, apiClient } from "@/lib/api-client";
import { dateTime, plural, price, total } from "@/lib/format";
import {
  agoText,
  eventText,
  ORDERS,
  orderChat,
  ordersChanged,
  phoneText,
  paperName,
  stageMarks,
  stepText,
  trackingChat,
} from "@/lib/orders";
import { useNow } from "@/lib/use-now";
import { usePoll } from "@/lib/use-poll";
import { CancelOrder } from "./cancel-order";
import { Invoice } from "./invoice";
import { LeaveGuard } from "./leave-guard";
import { messageOf } from "./message-of";
import { PaymentBox, paymentFirst, PaymentStep } from "./order-payment";

function guide(order: AdminOrder) {
  const collect = order.deliveryType === "collect";
  const paid = order.payState === "paid";
  const part = order.payState === "part" ? ` ${total(dueCents(order) / 100)} is still to pay.` : "";
  return {
    to_confirm: {
      title: `Call ${order.customerName.split(/\s+/)[0]} to confirm`,
      text: `${paid ? "It’s paid. " : ""}${
        collect
          ? "Check the items, and agree when they can pick it up."
          : "Check the items, the district and the landmark."
      }${part}`,
    },
    ready: collect
      ? {
          title: "Waiting for pickup",
          text: paid ? "It’s paid. Hand it over." : `Take the payment, then hand it over.${part}`,
        }
      : { title: "Pack it for the driver", text: "Mark it once the driver has it." },
    with_driver: {
      title: "Out for delivery",
      text: paid
        ? "It’s paid. Mark it when it has arrived."
        : `Mark it when it has arrived and the customer has paid.${part}`,
    },
    delivered: { title: "All done", text: "The customer has the order and has paid." },
    cancelled: {
      title: "Cancelled",
      text: order.events.find((e) => e.type === "cancelled")?.detail ?? "",
    },
  }[order.stage];
}

export function OrderPage({ number }: { number: string }) {
  const now = useNow();
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [failed, setFailed] = useState<{ text: string; missing: boolean } | null>(null);
  const [saving, setSaving] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [invoice, setInvoice] = useState(false);
  /** Null until someone types. */
  const [note, setNote] = useState<string | null>(null);
  const latest = useRef(0);
  /** Known at once, so a fast second press does nothing. */
  const sending = useRef(false);
  const path = `${ORDERS}/${encodeURIComponent(number)}`;

  const load = useCallback(async () => {
    const turn = ++latest.current;
    try {
      const next = await apiClient.get<AdminOrder>(path);
      if (turn !== latest.current) return;
      setOrder(next);
      setFailed(null);
    } catch (err) {
      if (turn !== latest.current) return;
      setFailed({
        text: messageOf(err, "The order didn’t load. Check your connection and try again."),
        missing: err instanceof ApiError && err.status === 404,
      });
    }
  }, [path]);
  usePoll(load);

  /** Saves one change. An older answer that is still on its way is ignored. */
  async function save(what: string, send: () => Promise<AdminOrder>) {
    if (sending.current) return false;
    sending.current = true;
    setSaving(what);
    latest.current++;
    try {
      setOrder(await send());
      ordersChanged();
      return true;
    } catch (err) {
      toast.error(messageOf(err, "That wasn’t saved. Check your connection and try again."));
      // Someone else may have changed it, so show how it is now.
      await load();
      return false;
    } finally {
      sending.current = false;
      setSaving("");
    }
  }

  const back = (
    <Link
      href="/admin/orders"
      className="row sm b mut no-print"
      style={{ gap: 8, minHeight: 44, width: "fit-content" }}
    >
      <Icon name="back" size={18} />
      Orders
    </Link>
  );

  if (!order)
    return (
      <>
        {back}
        {!failed ? (
          <p className="mut" role="status">
            Loading the order…
          </p>
        ) : (
          <div className="empty" role="alert">
            <h1 className="h2">
              {failed.missing ? "We can’t find that order" : "The order didn’t load"}
            </h1>
            {failed.missing ? (
              <Link href="/admin/orders" className="btn pri">
                All orders
              </Link>
            ) : (
              <>
                <p className="mut">{failed.text}</p>
                <button type="button" className="btn pri" onClick={() => void load()}>
                  Try again
                </button>
              </>
            )}
          </div>
        )}
      </>
    );

  const { title, text } = guide(order);
  const next = nextStage(order);
  const previous = previousStage(order);
  const calling = order.stage === "to_confirm";
  const collect = order.deliveryType === "collect";
  const count = order.items.reduce((sum, i) => sum + i.quantity, 0);
  const typed = note !== null && note.trim() !== (order.teamNote ?? "");
  const chat = orderChat(order);
  const tracking = trackingChat(order);
  const move = (what: string, to: AdminOrder["stage"]) =>
    void save(what, () => apiClient.post(`${path}/move`, { from: order.stage, to }));

  const pay = (action: string, body?: object) =>
    save(action, () => apiClient.post(`${path}/payment/${action}`, body));

  return (
    <>
      {back}
      <div className="ahd">
        <div>
          <h1 className="h1">{order.customerName}</h1>
          <p className="mut" style={{ marginTop: 6 }}>
            {order.number}, {agoText(order.createdAt, now).toLowerCase()}
          </p>
        </div>
        <div className="row no-print">
          <button type="button" className="btn sec2" onClick={() => setInvoice(true)}>
            <Icon name="file" size={18} />
            {paperName(order)}
          </button>
          {next && (
            <button type="button" className="btn sec2" onClick={() => setCancelling(true)}>
              Cancel order
            </button>
          )}
        </div>
      </div>

      {failed && (
        <p className="hint e" role="alert" style={{ marginBottom: 16 }}>
          This may be out of date. We’ll keep trying to reach the server.
        </p>
      )}

      {paymentFirst(order) ? (
        <PaymentStep order={order} now={now} saving={saving} send={pay} />
      ) : (
        <div className="next no-print">
          <StageMark stage={stageMarks[order.stage]} large />
          <div>
            <h2 className="h2">{title}</h2>
            <p style={{ color: "#C9CDEB", margin: "8px 0 18px", maxWidth: 560 }}>{text}</p>
            <div className="row wr">
              {calling && (
                <>
                  <a href={`tel:${order.customerPhone}`} className="btn amb">
                    <Icon name="call" size={18} />
                    {phoneText(order.customerPhone)}
                  </a>
                  <a href={chat} target="_blank" rel="noopener noreferrer" className="btn inv">
                    <Icon name="chat" size={18} />
                    WhatsApp
                  </a>
                </>
              )}
              {next && (
                <button
                  type="button"
                  className={calling ? "btn inv" : "btn amb"}
                  aria-disabled={Boolean(saving)}
                  onClick={() => move("next", next)}
                >
                  {saving === "next" ? "Saving…" : stepText(order)}
                </button>
              )}
              {calling && (
                <button
                  type="button"
                  className="btn inv"
                  aria-disabled={Boolean(saving)}
                  onClick={() => void save("call", () => apiClient.post(`${path}/no-answer`))}
                >
                  {saving === "call"
                    ? "Saving…"
                    : order.missedCalls
                      ? `No answer, tried ${plural(order.missedCalls, "time")}`
                      : "No answer"}
                </button>
              )}
              {tracking && (
                <a href={tracking} target="_blank" rel="noopener noreferrer" className="btn inv">
                  <Icon name="chat" size={18} />
                  Send tracking link
                </a>
              )}
              {previous && (
                <button
                  type="button"
                  className="btn inv"
                  aria-disabled={Boolean(saving)}
                  onClick={() => move("back", previous)}
                >
                  {saving === "back" ? "Saving…" : "Go back a step"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="acol">
        <div>
          <section className="ablk">
            <div className="row">
              <h2 className="h2">{plural(count, "item")}</h2>
            </div>
            {order.items.map((i) => (
              <div
                className="ar"
                key={i.id}
                style={{ gridTemplateColumns: "64px minmax(0,1fr) auto" }}
              >
                <span
                  className="t"
                  style={{ background: i.tile ?? undefined, width: 64, height: 64 }}
                >
                  <Pic src={i.imageUrl} />
                </span>
                <div>
                  <b className="nm">{i.name}</b>
                  <p className="sm mut">{[i.colour, i.size].filter(Boolean).join(", ")}</p>
                  <p className="sm">
                    Quantity <b>{i.quantity}</b>
                  </p>
                </div>
                <b>{price((i.unitCents * i.quantity) / 100)}</b>
              </div>
            ))}
            <div style={{ maxWidth: 320, marginLeft: "auto", paddingTop: 14 }}>
              <div className="kv" style={{ padding: "6px 0" }}>
                <span className="mut">Items</span>
                <span>{total(order.subtotalCents / 100)}</span>
              </div>
              <div className="kv" style={{ padding: "6px 0" }}>
                <span className="mut">{collect ? "Pickup" : "Delivery"}</span>
                <span>{order.deliveryCents ? total(order.deliveryCents / 100) : "Free"}</span>
              </div>
              <div className="kv" style={{ padding: "10px 0" }}>
                <b className="h3 disp">Total</b>
                <b className="h3 disp">{total(order.totalCents / 100)}</b>
              </div>
            </div>
          </section>
          <section className="ablk no-print">
            <h2 className="h2" style={{ marginBottom: 12 }}>
              <label htmlFor="team-note">Team notes</label>
            </h2>
            <textarea
              id="team-note"
              className="in"
              placeholder="Only your team can see this"
              maxLength={2000}
              value={note ?? order.teamNote ?? ""}
              onChange={(e) => setNote(e.target.value)}
            />
            {typed && (
              <div className="row" style={{ marginTop: 12 }}>
                <button
                  type="button"
                  className="btn pri s"
                  aria-disabled={Boolean(saving)}
                  onClick={async () => {
                    if (await save("note", () => apiClient.patch(`${path}/note`, { note })))
                      setNote(null);
                  }}
                >
                  {saving === "note" ? "Saving…" : "Save note"}
                </button>
                <button type="button" className="btn s" onClick={() => setNote(null)}>
                  Undo
                </button>
              </div>
            )}
          </section>
        </div>
        <aside className="stack" style={{ gap: 16 }}>
          <section className="abox">
            <h2 className="h3" style={{ marginBottom: 10 }}>
              {collect ? "Pick up from" : "Deliver to"}
            </h2>
            {collect ? (
              <>
                <p>
                  {[order.branchName, order.branch?.city]
                    .filter((name, i, all) => name && all.indexOf(name) === i)
                    .join(", ")}
                </p>
                {order.branch?.address && <p className="mut">{order.branch.address}</p>}
              </>
            ) : (
              <>
                <p>
                  {order.district}, {order.region}
                </p>
                <p style={{ marginTop: 6 }}>{order.landmark}</p>
                {order.note && (
                  <p className="mut" style={{ marginTop: 6 }}>
                    “{order.note}”
                  </p>
                )}
              </>
            )}
          </section>
          <section className="abox">
            <h2 className="h3" style={{ marginBottom: 10 }}>
              Customer
            </h2>
            <p>{order.customerName}</p>
            <p>
              <a href={`tel:${order.customerPhone}`} className="mut">
                {phoneText(order.customerPhone)}
              </a>
            </p>
            {!calling && (
              <p className="no-print">
                <a href={chat} target="_blank" rel="noopener noreferrer" className="link">
                  WhatsApp
                </a>
              </p>
            )}
            {order.customerEmail && (
              <p style={{ overflowWrap: "anywhere" }}>
                <a href={`mailto:${order.customerEmail}`} className="mut">
                  {order.customerEmail}
                </a>
              </p>
            )}
          </section>
          <PaymentBox order={order} saving={Boolean(saving)} send={pay} />
          <section className="abox no-print">
            <h2 className="h3" style={{ marginBottom: 14 }}>
              History
            </h2>
            <ol className="stack" style={{ gap: 12 }}>
              {order.events.map((e) => (
                <li key={e.id}>
                  {eventText(e, order)}
                  <p className="sm mut">
                    {e.userName}, {dateTime(String(e.createdAt))}
                  </p>
                </li>
              ))}
              <li>
                Order placed
                <p className="sm mut">Customer, {dateTime(String(order.createdAt))}</p>
              </li>
            </ol>
          </section>
        </aside>
      </div>

      {cancelling && (
        <CancelOrder
          order={order}
          saving={saving === "cancel"}
          onClose={() => setCancelling(false)}
          onCancel={async (cancel) => {
            await save("cancel", () =>
              apiClient.post(`${path}/cancel`, { from: order.stage, ...cancel }),
            );
            setCancelling(false);
          }}
        />
      )}
      {invoice && <Invoice order={order} onClose={() => setInvoice(false)} />}
      <LeaveGuard active={typed} />
    </>
  );
}
