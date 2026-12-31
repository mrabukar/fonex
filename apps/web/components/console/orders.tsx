"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  methodName,
  nextStage,
  orderPayFilters,
  orderStageValues,
  payHolds,
  previousStage,
  type AdminBranch,
  type AdminOrder,
  type AdminOrderList,
  type AdminOrderRow,
  type OrderPayFilter,
  type OrderStage,
} from "@fonex/shared";
import { toast } from "sonner";
import { Icon } from "@/components/fx/icon";
import { Orbit, StageMark } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { useDismiss } from "@/components/fx/use-dismiss";
import { apiClient, buildQueryString, fetchAllPages } from "@/lib/api-client";
import { downloadCsv } from "@/lib/download-csv";
import { dateTime, plural, price } from "@/lib/format";
import {
  agoText,
  ORDERS,
  orderChat,
  ordersChanged,
  paperName,
  payNeedsTeam,
  payText,
  phoneText,
  placeText,
  stageMarks,
  stageText,
  stepText,
  trackingChat,
  wayText,
} from "@/lib/orders";
import { useListView } from "@/lib/use-list-view";
import { useNow } from "@/lib/use-now";
import { usePoll } from "@/lib/use-poll";
import { CancelOrder, type Cancel } from "./cancel-order";
import { Invoice } from "./invoice";
import { messageOf } from "./message-of";
import { OrderFilter } from "./order-filter";
import { Pager } from "./pager";
import { SearchBox } from "./search-box";
import { Tabs } from "./tabs";

const tabs: Record<OrderStage | "all", string> = {
  all: "All",
  to_confirm: "To confirm",
  ready: "Confirmed",
  with_driver: "Out for delivery",
  delivered: "Finished",
  cancelled: "Cancelled",
};

const HOUR = 3_600_000;
/** A menu near the bottom of the screen opens upwards. */
const MENU_ROOM = 340;

export function Orders() {
  const view = useListView();
  const now = useNow();
  const asked = view.params.get("stage") as OrderStage;
  const place = view.params.get("place") ?? "";
  const askedPay = view.params.get("pay") as OrderPayFilter;
  const pay = orderPayFilters.includes(askedPay) ? askedPay : undefined;
  const pickup = place !== "" && place !== "deliver";
  // An order for pickup never goes to the driver.
  const stage =
    orderStageValues.includes(asked) && !(pickup && asked === "with_driver") ? asked : undefined;
  // The address follows the typing after a short pause, so each letter isn't a request.
  const q = view.params.get("q") ?? "";
  const { page, size } = view;

  const asking = buildQueryString({ stage, place, pay, q, page, pageSize: size });
  const [list, setList] = useState<AdminOrderList | null>(null);
  const [answered, setAnswered] = useState("");
  const [branches, setBranches] = useState<AdminBranch[]>([]);
  const [failed, setFailed] = useState("");
  const [moved, setMoved] = useState<AdminOrder | null>(null);
  const [busy, setBusy] = useState("");
  const [cancelling, setCancelling] = useState<AdminOrderRow | null>(null);
  const [invoice, setInvoice] = useState<AdminOrderRow | null>(null);
  const [exporting, setExporting] = useState(false);
  const latest = useRef(0);
  /** Known at once, so a fast second press does nothing. */
  const sending = useRef(false);

  const load = useCallback(async () => {
    const turn = ++latest.current;
    try {
      const next = await apiClient.get<AdminOrderList>(ORDERS + asking);
      if (turn !== latest.current) return;
      setList(next);
      setAnswered(asking);
      setFailed("");
    } catch (err) {
      if (turn !== latest.current) return;
      setFailed(messageOf(err, "The orders didn’t load. Check your connection and try again."));
    }
  }, [asking]);
  usePoll(load);

  useEffect(() => {
    // Without it only the filter is shorter.
    apiClient.get<AdminBranch[]>("/api/admin/branches").then(setBranches, () => {});
  }, []);

  // The last order of the last page may be gone.
  useEffect(() => {
    if (list && page > list.totalPages) view.set({ page: String(list.totalPages) });
  }, [list, page, view]);

  /** Saves one change to an order and loads the list again. Null when it wasn't saved. */
  async function send(order: AdminOrderRow, action: string, body?: object) {
    if (sending.current) return null;
    sending.current = true;
    setBusy(order.number);
    setMoved(null);
    let after: AdminOrder | null = null;
    try {
      after = await apiClient.post<AdminOrder>(`${ORDERS}/${order.number}/${action}`, body);
      ordersChanged();
    } catch (err) {
      toast.error(messageOf(err, `${order.number} wasn’t changed. Try again.`));
    }
    await load();
    sending.current = false;
    setBusy("");
    return after;
  }

  /** Only a step forward can be undone from the bar at the bottom. */
  async function move(order: AdminOrderRow, to: OrderStage) {
    const forward = nextStage(order) === to;
    const after = await send(order, "move", { from: order.stage, to });
    if (after && forward) setMoved(after);
    else if (after) toast.success(`${after.customerName}: ${stageText(after).toLowerCase()} again`);
  }

  async function noAnswer(order: AdminOrderRow) {
    const after = await send(order, "no-answer");
    if (after) toast.success(`${after.customerName}: tried ${plural(after.missedCalls, "time")}`);
  }

  async function cancel(order: AdminOrderRow, cancel: Cancel) {
    const after = await send(order, "cancel", { from: order.stage, ...cancel });
    setCancelling(null);
    if (after) toast.success(`${after.customerName}: order cancelled`);
  }

  async function exportAll() {
    setExporting(true);
    try {
      const orders = await fetchAllPages<AdminOrderRow>(ORDERS, { stage, place, pay, q });
      downloadCsv("fonex-orders", [
        [
          "Order",
          "Placed",
          "Stage",
          "Customer",
          "Phone",
          "Delivery or pickup",
          "Place",
          "Items",
          "Total",
          "Payment",
          "Received",
        ],
        ...orders.map((o) => [
          o.number,
          dateTime(String(o.createdAt)),
          stageText(o),
          o.customerName,
          phoneText(o.customerPhone),
          wayText(o),
          placeText(o),
          o.items
            .map((i) => `${i.quantity} x ${[i.name, i.colour, i.size].filter(Boolean).join(", ")}`)
            .join("; "),
          o.totalCents / 100,
          payText(o) || methodName(o.payMethod),
          o.paidCents / 100,
        ]),
      ]);
    } catch (err) {
      toast.error(messageOf(err, "The orders weren’t exported. Try again."));
    } finally {
      setExporting(false);
    }
  }

  const total = list ? Object.values(list.counts).reduce((sum, n) => sum + n, 0) : 0;

  return (
    <>
      <div className="ahd">
        <h1 className="h1">Orders</h1>
        <div className="row wr order-tools">
          <SearchBox
            label="Name, phone or number"
            value={view.q}
            onChange={view.setQ}
            minWidth={270}
          />
          <button
            type="button"
            className="btn sec2 no-m"
            aria-disabled={exporting}
            onClick={() => !exporting && void exportAll()}
          >
            <Icon name="upload" size={18} />
            {exporting ? "Exporting…" : "Export"}
          </button>
        </div>
      </div>

      <OrderFilter
        place={place}
        branches={branches}
        pay={pay ?? ""}
        onPay={(next) => view.set({ pay: next })}
        onChange={(next) =>
          // Pickup has no driver tab, so it can't stay selected.
          view.set(
            next !== "deliver" && next && stage === "with_driver"
              ? { place: next, stage: "" }
              : { place: next },
          )
        }
      />

      {failed && (
        <div className="row wr" role="alert" style={{ marginBottom: 20 }}>
          <p className="hint e">{failed}</p>
          <button type="button" className="btn sec2 s" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
      {!list && !failed && (
        <p className="mut" role="status">
          Loading orders…
        </p>
      )}

      {/* Old orders never stay under a tab or search that didn’t load. */}
      {list && (!failed || answered === asking) && (
        <>
          <Tabs
            label="Order stage"
            value={stage ?? "all"}
            onChange={(value) => view.set({ stage: value === "all" ? "" : value })}
            tabs={(Object.keys(tabs) as (OrderStage | "all")[])
              .filter((value) => !(pickup && value === "with_driver"))
              .map((value) => ({
                value,
                label: tabs[value],
                count: value === "all" ? total : list.counts[value],
              }))}
          />
          {list.data.length > 0 && (
            <div className="ar oc hdr">
              <span>Customer</span>
              <span className="cu">Delivery or pickup</span>
              <span>Stage</span>
              <span>Total</span>
              <span>Next step</span>
              <span />
            </div>
          )}
          {list.data.map((o) => (
            <Row
              key={o.number}
              order={o}
              now={now}
              busy={busy === o.number}
              onMove={(to) => void move(o, to)}
              onNoAnswer={() => void noAnswer(o)}
              onInvoice={() => setInvoice(o)}
              onCancel={() => setCancelling(o)}
            />
          ))}
          {list.data.length === 0 && (
            <div className="empty">
              <Orbit style={{ width: 110, color: "#C6CEE4" }} />
              <h2 className="h2">{q || place || pay || total ? "Nothing here" : "No orders yet"}</h2>
              <p className="mut">
                {q
                  ? "No order matches that search."
                  : place || pay || total
                    ? "No orders like this right now."
                    : "New orders appear here by themselves."}
              </p>
            </div>
          )}
          <Pager
            label="Pages of orders"
            total={list.total}
            page={list.page}
            pages={list.totalPages}
            size={size}
            onPage={(next) => view.set({ page: String(next) })}
            onSize={(next) => view.set({ size: String(next) })}
          />
        </>
      )}

      {moved && (
        <div className="bulk" role="status">
          <span className="said">
            {moved.customerName}: {stageText(moved).toLowerCase()}
          </span>
          {trackingChat(moved) && (
            <a
              href={trackingChat(moved)!}
              target="_blank"
              rel="noopener noreferrer"
              className="btn s"
            >
              <Icon name="chat" size={18} />
              Send tracking link
            </a>
          )}
          <button
            type="button"
            className="btn s"
            style={{ color: "#F5A623" }}
            onClick={() => void move(moved, previousStage(moved)!)}
          >
            Undo
          </button>
          <button type="button" className="btn s" aria-label="Close" onClick={() => setMoved(null)}>
            <Icon name="x" size={18} />
          </button>
        </div>
      )}

      {cancelling && (
        <CancelOrder
          order={cancelling}
          saving={busy === cancelling.number}
          onClose={() => setCancelling(null)}
          onCancel={(why) => void cancel(cancelling, why)}
        />
      )}
      {invoice && <Invoice order={invoice} onClose={() => setInvoice(null)} />}
    </>
  );
}

function Row({
  order: o,
  now,
  busy,
  onMove,
  onNoAnswer,
  onInvoice,
  onCancel,
}: {
  order: AdminOrderRow;
  now: Date | null;
  busy: boolean;
  onMove: (to: OrderStage) => void;
  onNoAnswer: () => void;
  onInvoice: () => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [menu, setMenu] = useState<"down" | "up" | null>(null);
  const ref = useDismiss<HTMLDivElement>(menu !== null, () => setMenu(null));
  const more = useRef<HTMLButtonElement>(null);
  const previous = previousStage(o);
  /** Closes the menu first, and leaves the focus on its button. */
  const pick = (action: () => void) => () => {
    setMenu(null);
    more.current?.focus();
    action();
  };
  const page = `/admin/orders/${o.number}`;
  const next = nextStage(o);
  const calling = o.stage === "to_confirm";
  const tracking = trackingChat(o);
  const holds = o.stage !== "cancelled" && payHolds(o);
  const late = calling && now && now.getTime() - new Date(o.createdAt).getTime() > HOUR;
  return (
    <div className="ar oc">
      <div className="row" style={{ gap: 14, minWidth: 0 }}>
        <span className="t" style={{ background: o.items[0].tile ?? undefined }}>
          <Pic src={o.items[0].imageUrl} />
        </span>
        <div style={{ minWidth: 0 }}>
          <Link href={page} className="nm">
            {o.customerName}
          </Link>
          <p className="sm mut">
            {o.number},{" "}
            <span className={late ? "needs" : undefined}>{agoText(o.createdAt, now)}</span>
          </p>
          <p className="sm mut only-tm">
            {wayText(o)}, {placeText(o)}
          </p>
        </div>
      </div>
      <div className="cu way">
        <Icon name={o.deliveryType === "collect" ? "store" : "truck"} size={20} />
        <div style={{ minWidth: 0 }}>
          <b>{wayText(o)}</b>
          <p className="sm mut">{placeText(o)}</p>
        </div>
      </div>
      <div className="stg">
        <span className="stage3">
          <StageMark stage={stageMarks[o.stage]} />
          {stageText(o)}
        </span>
        {payText(o) && (
          <p className={payNeedsTeam(o) || o.payState === "not_found" ? "sm needs" : "sm mut"}>
            {payText(o)}
          </p>
        )}
        {calling && o.missedCalls > 0 && (
          <p className="sm needs">No answer, tried {plural(o.missedCalls, "time")}</p>
        )}
      </div>
      <b className="tot">{price(o.totalCents / 100)}</b>
      <div className="act">
        {payNeedsTeam(o) ? (
          <Link href={page} className={o.payState === "checking" ? "btn pri s" : "btn sec2 s"}>
            {o.payState === "checking" ? "Check payment" : "Send refund"}
            <span className="sr"> {o.customerName}</span>
          </Link>
        ) : calling ? (
          // Calls, and opens the order to confirm it.
          <a
            href={`tel:${o.customerPhone}`}
            className="btn pri s"
            onClick={() => router.push(page)}
          >
            <Icon name="call" size={18} />
            Call<span className="sr"> {o.customerName}</span>
          </a>
        ) : (
          next && (
            <button
              type="button"
              className="btn sec2 s"
              aria-disabled={busy}
              onClick={() => onMove(next)}
            >
              {busy ? "Saving…" : stepText(o)}
            </button>
          )
        )}
      </div>
      <div className="mo" ref={ref}>
        <button
          ref={more}
          type="button"
          className="ib"
          style={{ width: 40 }}
          aria-label={`More for ${o.customerName}, ${o.number}`}
          aria-expanded={menu !== null}
          onClick={(e) => {
            const below = window.innerHeight - e.currentTarget.getBoundingClientRect().bottom;
            setMenu(menu ? null : below < MENU_ROOM ? "up" : "down");
          }}
        >
          <Icon name="more" strokeWidth={3} />
        </button>
        {menu && (
          <div className={`pop order-menu ${menu}`}>
            {calling ? (
              <>
                {!holds && (
                  <button type="button" onClick={pick(() => next && onMove(next))}>
                    <Icon name="check" size={18} />
                    Confirm order
                  </button>
                )}
                <button type="button" onClick={pick(onNoAnswer)}>
                  <Icon name="phone" size={18} />
                  No answer
                </button>
              </>
            ) : (
              <a href={`tel:${o.customerPhone}`} onClick={() => setMenu(null)}>
                <Icon name="call" size={18} />
                Call
              </a>
            )}
            <a
              href={orderChat(o)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMenu(null)}
            >
              <Icon name="chat" size={18} />
              WhatsApp
            </a>
            {tracking && (
              <a
                href={tracking}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenu(null)}
              >
                <Icon name="truck" size={18} />
                Send tracking link
              </a>
            )}
            <button type="button" onClick={pick(onInvoice)}>
              <Icon name="file" size={18} />
              {paperName(o)}
            </button>
            {previous && (
              <button type="button" onClick={pick(() => onMove(previous))}>
                <Icon name="back" size={18} />
                Go back a step
              </button>
            )}
            {next && (
              <button type="button" className="danger" onClick={pick(onCancel)}>
                <Icon name="x" size={18} />
                Cancel order
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
