"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  methodName,
  walletValues,
  type PaymentList,
  type PaymentMethod,
  type PaymentRow,
} from "@fonex/shared";
import { WalletMark } from "@/components/fx/wallet-mark";
import { Icon } from "@/components/fx/icon";
import { apiClient } from "@/lib/api-client";
import { downloadCsv } from "@/lib/download-csv";
import { dateTime, plural, total } from "@/lib/format";
import { phoneText } from "@/lib/orders";
import { MoreNav } from "./console-nav";
import { messageOf } from "./message-of";
import { FilterMenu, type Choice } from "./order-filter";

const PATH = "/api/admin/payments/received";
const zone = "Africa/Mogadishu";

/** The two parts of the Payments page. */
export function PayTabs() {
  const pathname = usePathname();
  const numbers = pathname.startsWith("/admin/payments/numbers");
  return (
    <nav className="atab" aria-label="Payments">
      <Link
        href="/admin/payments"
        className={numbers ? undefined : "on"}
        aria-current={numbers ? undefined : "page"}
      >
        Received
      </Link>
      <Link
        href="/admin/payments/numbers"
        className={numbers ? "on" : undefined}
        aria-current={numbers ? "page" : undefined}
      >
        Numbers
      </Link>
    </nav>
  );
}

/** A Mogadishu day as 2026-12-28, some days from today. */
function dayOf(daysAgo = 0, from = new Date()) {
  const at = new Date(from.getTime() - daysAgo * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(at);
}

type Preset = "today" | "yesterday" | "week" | "month" | "last_month" | "pick";

function rangeOf(preset: Exclude<Preset, "pick">) {
  const today = dayOf();
  const [y, m] = today.split("-").map(Number);
  const first = (year: number, month: number) => `${year}-${String(month).padStart(2, "0")}-01`;
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "yesterday":
      return { from: dayOf(1), to: dayOf(1) };
    case "week":
      return { from: dayOf(6), to: today };
    case "month":
      return { from: first(y, m), to: today };
    case "last_month": {
      const start = m === 1 ? first(y - 1, 12) : first(y, m - 1);
      return { from: start, to: dayOf(1, new Date(`${first(y, m)}T12:00:00+03:00`)) };
    }
  }
}

const presetChoices: Choice<Preset | "">[] = [
  { value: "yesterday", name: "Yesterday" },
  { value: "week", name: "Last 7 days" },
  { value: "month", name: "This month" },
  { value: "last_month", name: "Last month" },
  { value: "pick", name: "Pick days" },
];

const methodChoices: Choice<PaymentMethod | "">[] = [
  ...[...walletValues, "card" as const].map((value) => ({ value, name: methodName(value) })),
  { value: "on_delivery", name: "On delivery or pickup" },
];

const dayName = (day: string) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: zone,
  }).format(new Date(`${day}T12:00:00+03:00`));

const timeOf = (at: Date | string) =>
  new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: zone,
  }).format(new Date(at));

const numberText = (receiver: string) =>
  receiver.startsWith("+") ? phoneText(receiver) : receiver;

/** A refund is money out, so it counts against the day. */
const signed = (row: PaymentRow) => (row.kind === "refund" ? -row.amountCents : row.amountCents);
const money = (cents: number) => (cents < 0 ? `−${total(-cents / 100)}` : total(cents / 100));

/** Each payment that came in or went back, to compare with what the phones received. */
export function PaymentsReceived() {
  const [preset, setPreset] = useState<Preset>("today");
  const [range, setRange] = useState(() => rangeOf("today"));
  const [method, setMethod] = useState<PaymentMethod | "">("");
  const [branch, setBranch] = useState("");
  const [data, setData] = useState<PaymentList | null>(null);
  const [failed, setFailed] = useState("");
  /** Only the newest answer is shown, when filters change fast. */
  const asked = useRef(0);

  const load = useCallback(async () => {
    const ask = ++asked.current;
    const query = new URLSearchParams({ from: range.from, to: range.to });
    if (method) query.set("method", method);
    if (branch) query.set("branch", branch);
    try {
      const list = await apiClient.get<PaymentList>(`${PATH}?${query}`);
      if (ask !== asked.current) return;
      setData(list);
      setFailed("");
    } catch (err) {
      if (ask !== asked.current) return;
      setFailed(messageOf(err, "The payments didn’t load. Check your connection and try again."));
    }
  }, [range, method, branch]);

  useEffect(() => {
    // State is only set after the request comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function choosePreset(next: Preset | "today") {
    setPreset(next);
    if (next !== "pick") setRange(rangeOf(next));
  }

  function exportRows() {
    if (!data) return;
    downloadCsv(`fonex-payments-${range.from}${range.to === range.from ? "" : `-to-${range.to}`}`, [
      [
        "Date and time",
        "Order",
        "Customer",
        "What",
        "Wallet",
        "Number",
        "Reference",
        "Saved by",
        "Amount",
        "Undone",
      ],
      ...data.rows.map((r) => [
        dateTime(String(r.createdAt)),
        r.order.number,
        r.order.customerName,
        r.kind === "refund" ? "Refund" : r.kind === "door" ? "On delivery or pickup" : "Payment",
        r.kind === "door" ? "" : methodName(r.method),
        r.receiver ? numberText(r.receiver) : "",
        r.reference ?? "",
        r.userName,
        signed(r) / 100,
        r.undoneAt ? `By ${r.undoneBy}, ${dateTime(String(r.undoneAt))}` : "",
      ]),
    ]);
  }

  const door = method === "on_delivery";
  const days = groupByDay(data?.rows ?? []);
  const filtered = method || branch;

  return (
    <>
      <MoreNav />
      <div className="ahd">
        <div>
          <h1 className="h1">Payments</h1>
          <p className="mut" style={{ marginTop: 6, maxWidth: 640 }}>
            Money that came in and went back. The totals should match what your phones received.
          </p>
        </div>
        <button
          type="button"
          className="btn sec2 no-m"
          aria-disabled={!data?.rows.length}
          onClick={() => data?.rows.length && exportRows()}
        >
          <Icon name="upload" size={18} />
          Export
        </button>
      </div>
      <PayTabs />

      <div className="row wr order-way pl-tools">
        <FilterMenu
          label="Days"
          icon="calendar"
          value={preset === "today" ? ("" as Preset | "") : preset}
          first={{ value: "", name: "Today" }}
          choices={presetChoices}
          onChange={(next) => choosePreset(next || "today")}
        />
        {preset === "pick" && (
          <div className="row pl-days">
            <label>
              <span className="sr">First day</span>
              <input
                type="date"
                className="in"
                value={range.from}
                max={range.to}
                onChange={(e) => e.target.value && setRange({ ...range, from: e.target.value })}
              />
            </label>
            <span className="mut">to</span>
            <label>
              <span className="sr">Last day</span>
              <input
                type="date"
                className="in"
                value={range.to}
                min={range.from}
                max={dayOf()}
                onChange={(e) => e.target.value && setRange({ ...range, to: e.target.value })}
              />
            </label>
          </div>
        )}
        <FilterMenu
          label="Wallet"
          icon="card"
          value={method}
          first={{ value: "", name: "All wallets" }}
          choices={methodChoices}
          onChange={setMethod}
        />
        {data && data.branches.length > 0 && (
          <FilterMenu
            label="Branch"
            icon="pin"
            value={branch}
            first={{ value: "", name: "All orders" }}
            choices={[
              { value: "delivery", name: "Delivery orders" },
              ...data.branches.map((b) => ({ value: b.id, name: `${b.name} pickup` })),
            ]}
            onChange={setBranch}
          />
        )}
      </div>

      {failed && (
        <div className="row wr" role="alert" style={{ marginBottom: 20 }}>
          <p className="hint e">{failed}</p>
          <button type="button" className="btn sec2 s" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
      {!data && !failed && (
        <p className="mut" role="status">
          Loading payments…
        </p>
      )}

      {data && (
        <>
          <div className="pl-sums">
            {door ? (
              <Sum
                name="On delivery or pickup"
                cents={data.door.cents}
                count={data.door.count}
                one="order"
              />
            ) : (
              <>
                {data.wallets.map((w) => (
                  <Sum
                    key={w.method}
                    name={methodName(w.method)}
                    method={w.method}
                    cents={w.cents}
                    count={w.count}
                  />
                ))}
                {data.refunds.count > 0 && (
                  <Sum
                    name="Refunds sent"
                    cents={-data.refunds.cents}
                    count={data.refunds.count}
                    one="refund"
                  />
                )}
              </>
            )}
          </div>

          {days.map(([day, rows]) => (
            <section key={day} className="pl-day" aria-label={dayName(day)}>
              <h2 className="pl-dh">
                <span>{dayName(day)}</span>
                <span>{money(rows.reduce((sum, r) => sum + (r.undoneAt ? 0 : signed(r)), 0))}</span>
              </h2>
              <div className="pl-row pl-head" aria-hidden="true">
                <span>Time</span>
                <span>Customer</span>
                <span>Wallet</span>
                <span className="pl-ref">Reference</span>
                <span className="pl-by">Saved by</span>
                <span className="pl-amt">Amount</span>
              </div>
              <ol>
                {rows.map((r) => (
                  <Line key={r.id} row={r} />
                ))}
              </ol>
            </section>
          ))}

          {data.more && (
            <p className="mut sm" style={{ marginTop: 14 }}>
              Showing the newest 2,000. The totals count all of them. Pick fewer days to see the
              rest.
            </p>
          )}

          {days.length === 0 && (
            <div className="empty">
              <h2 className="h2">{door ? "Nothing paid on delivery or pickup" : "No payments"}</h2>
              <p className="mut">
                {filtered
                  ? "Nothing like this on these days."
                  : "When your team marks a payment as received, it appears here."}
              </p>
            </div>
          )}

          {!door && (data.door.count > 0 || !filtered) && (
            <button type="button" className="pl-door" onClick={() => setMethod("on_delivery")}>
              <Icon name="truck" size={20} />
              <span>
                Paid on delivery or pickup
                <small>Not in the wallet totals</small>
              </span>
              <b>
                {total(data.door.cents / 100)}
                <small>{plural(data.door.count, "order")}</small>
              </b>
              <Icon name="right" size={18} />
            </button>
          )}
        </>
      )}
    </>
  );
}

function groupByDay(rows: PaymentRow[]) {
  const days = new Map<string, PaymentRow[]>();
  for (const row of rows) {
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(
      new Date(row.createdAt),
    );
    days.set(day, [...(days.get(day) ?? []), row]);
  }
  return [...days];
}

function Sum({
  name,
  method,
  cents,
  count,
  one = "payment",
}: {
  name: string;
  method?: PaymentMethod;
  cents: number;
  count: number;
  one?: string;
}) {
  return (
    <div className={cents < 0 ? "pl-sum out" : "pl-sum"}>
      <span>
        {method && <WalletMark method={method} size={22} />}
        {name}
      </span>
      <b>{money(cents)}</b>
      <small>{plural(count, one)}</small>
    </div>
  );
}

function Line({ row }: { row: PaymentRow }) {
  const refund = row.kind === "refund";
  const door = row.kind === "door";
  const part = row.kind === "received" && row.amountCents < row.order.totalCents;
  return (
    <li className={row.undoneAt ? "pl-row undone" : "pl-row"}>
      <span className="pl-time">{timeOf(row.createdAt)}</span>
      <Link href={`/admin/orders/${row.order.number}`} className="pl-order">
        <b>
          {row.order.customerName}
          {row.order.payTest && <span className="tag w pl-test">Test</span>}
        </b>
        <small>
          {row.order.number}
          {row.order.branchName ? `, ${row.order.branchName} pickup` : ""}
        </small>
      </Link>
      <span className="pl-way">
        {door ? (
          <>
            <WalletMark method="on_delivery" size={32} />
            <span>
              {row.order.branchName ? "Paid on pickup" : "Paid on delivery"}
              <small>Not a wallet payment</small>
            </span>
          </>
        ) : (
          <>
            <WalletMark method={row.method} size={32} />
            <span>
              {methodName(row.method)}
              <small>
                {row.receiver
                  ? `${refund ? "Back to" : "To"} ${numberText(row.receiver)}`
                  : "Number not saved"}
              </small>
            </span>
          </>
        )}
      </span>
      <span className="pl-ref">
        {door ? null : row.reference ? (
          <>
            <span className="sr">Reference </span>
            {row.reference}
          </>
        ) : (
          <span className="mut">No reference</span>
        )}
      </span>
      <span className="pl-by">
        {row.undoneAt ? `Undone by ${row.undoneBy}` : row.userName}
        {row.undoneAt && <small>Saved by {row.userName}</small>}
      </span>
      <span className={refund ? "pl-amt out" : "pl-amt"}>
        <b>{money(signed(row))}</b>
        {row.undoneAt ? <small>Not counted</small> : refund && <small>Refund</small>}
        {part && !row.undoneAt && <small>Part of {total(row.order.totalCents / 100)}</small>}
      </span>
    </li>
  );
}
