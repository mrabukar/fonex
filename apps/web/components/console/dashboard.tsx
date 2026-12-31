"use client";

import { useCallback, useEffect, useId, useState } from "react";
import Link from "next/link";
import {
  cancelReasons,
  methodName,
  type Dashboard as Figures,
  type DashboardActivity,
  type DashboardFound,
  type DashboardPeriod,
  type PaymentMethod,
} from "@fonex/shared";
import { Icon, type IconName } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { useDismiss } from "@/components/fx/use-dismiss";
import { apiClient } from "@/lib/api-client";
import { date, plural, price, total, weekday } from "@/lib/format";
import { agoText, phoneText } from "@/lib/orders";
import { useNow } from "@/lib/use-now";
import { usePoll } from "@/lib/use-poll";
import { messageOf } from "./message-of";
import { SearchBox } from "./search-box";

const PATH = "/api/admin/dashboard";
const dollars = (cents: number) => cents / 100;
const money = (cents: number) => total(dollars(cents));

const periods: { value: DashboardPeriod; label: string; before: string }[] = [
  { value: "today", label: "Today", before: "yesterday at this time" },
  { value: "7", label: "7 days", before: "the 7 days before" },
  { value: "30", label: "30 days", before: "the 30 days before" },
  { value: "month", label: "This month", before: "the same days last month" },
];

/** Steady colours, so a wallet looks the same every day. */
const methodColour: Record<PaymentMethod, string> = {
  evc_plus: "#0f9d68",
  edahab: "#0e9fb6",
  zaad: "#2b7fd0",
  premier_wallet: "#5b4fd6",
  card: "#f5a623",
  on_delivery: "#9aa3c7",
};

export function Dashboard() {
  const now = useNow();
  const [period, setPeriod] = useState<DashboardPeriod>("7");
  const [figures, setFigures] = useState<Figures | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    apiClient
      .get<Figures>(`${PATH}?period=${period}`)
      .then((next) => {
        setFigures(next);
        setError("");
      })
      .catch((e: unknown) => setError(messageOf(e, "The dashboard couldn’t load.")));
  }, [period]);
  usePoll(load);

  // The figures of the period picked before stay until the new ones arrive.
  const stale = !figures || figures.period !== period;
  const named = periods.find((p) => p.value === period)!;

  return (
    <div className="dsh">
      <div className="ahd dsh-hd">
        <div>
          <h1 className="h1">Dashboard</h1>
          <p className="mut" style={{ marginTop: 6, minHeight: 23 }}>
            {now && `${weekday(now.toISOString(), "long")}, ${date(now.toISOString())}`}
          </p>
        </div>
        <div className="dsh-tools">
          <Finder />
        </div>
      </div>

      {error && (
        <div className="row wr" role="alert" style={{ marginBottom: 20 }}>
          <p className="hint e">{error}</p>
          <button type="button" className="btn sec2 s" onClick={load}>
            Try again
          </button>
        </div>
      )}

      <section className="dsh-hero">
        <div className={stale ? "dsh-hero-main busy" : "dsh-hero-main"} aria-busy={stale}>
          <div className="dsh-seg" role="group" aria-label="Period">
            {periods.map((p) => (
              <button
                key={p.value}
                type="button"
                className={p.value === period ? "on" : undefined}
                aria-pressed={p.value === period}
                onClick={() => setPeriod(p.value)}
              >
                {p.label}
              </button>
            ))}
          </div>
          <Sales figures={figures} named={named} now={now} />
        </div>
        <Waiting counts={figures?.counts} />
      </section>

      <div className={stale ? "dsh-body busy" : "dsh-body"} aria-busy={stale}>
        <Tiles figures={figures} before={named.before} />

        <div className="dsh-g2">
          <SalesChart figures={figures} before={named.before} now={now} />
          <MoneyIn figures={figures} />
        </div>

        <div className="dsh-g3">
          <BestSellers figures={figures} />
          <Places figures={figures} />
          <Flow figures={figures} />
        </div>

        <div className="dsh-g3">
          <ToCall figures={figures} now={now} />
          <Activity figures={figures} now={now} />
          <section className="dsh-card">
            <h2 className="dsh-h">Finish the shop</h2>
            {figures && <ToFinish todo={figures.todo} />}
          </section>
        </div>
      </div>
    </div>
  );
}

function Waiting({ counts }: { counts: Figures["counts"] | undefined }) {
  const items = [
    {
      href: "/admin/orders?stage=to_confirm",
      value: counts?.toConfirm,
      one: "to confirm",
      due: true,
    },
    {
      href: "/admin/orders?pay=checking",
      value: counts?.toCheck,
      one: "payment to check",
      many: "payments to check",
      due: true,
    },
    {
      href: "/admin/orders?pay=refund_due",
      value: counts?.refundDue,
      one: "refund to send",
      many: "refunds to send",
      due: true,
    },
    { href: "/admin/orders?stage=ready", value: counts?.ready, one: "ready to send" },
    { href: "/admin/orders?stage=with_driver", value: counts?.withDriver, one: "out for delivery" },
    { href: "/admin/enquiries", value: counts?.enquiries, one: "enquiry", many: "enquiries" },
  ];
  const idle = counts && items.every((i) => !i.value);
  return (
    <nav className="dsh-now" aria-label="Waiting on you">
      <span className="dsh-now-l">Waiting on you</span>
      {idle ? (
        <p className="dsh-now-calm">
          <Icon name="check" size={18} />
          Nothing right now. Every order and enquiry is handled.
        </p>
      ) : (
        items.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            className={i.due && i.value ? "hot" : i.value === 0 ? "zero" : undefined}
          >
            <span>{capital(i.value === 1 ? i.one : (i.many ?? i.one))}</span>
            <b>{i.value ?? "–"}</b>
          </Link>
        ))
      )}
    </nav>
  );
}

type Note = { text: string; tone: "" | "up" | "dn" } | null;

/** "Up 18% on the 7 days before". Empty when there is nothing to compare. */
function change(now: number, before: number, against: string, unit: "money" | "count"): Note {
  if (before === 0) return now === 0 ? null : { text: `Nothing ${against}`, tone: "" };
  const diff = now - before;
  if (unit === "count") {
    if (diff === 0) return { text: `Same as ${against}`, tone: "" };
    return {
      text: `${diff > 0 ? "Up" : "Down"} ${Math.abs(diff)} on ${against}`,
      tone: diff > 0 ? "up" : "dn",
    };
  }
  const pct = Math.round((diff / before) * 100);
  if (pct === 0) return { text: `Same as ${against}`, tone: "" };
  return {
    text: `${pct > 0 ? "Up" : "Down"} ${Math.abs(pct)}% on ${against}`,
    tone: pct > 0 ? "up" : "dn",
  };
}

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

/** Good morning, afternoon or evening, by the clock in Mogadishu. */
function greeting(now: Date) {
  const h = hourOf(now);
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

const salesOf: Record<DashboardPeriod, string> = {
  today: "Sales today",
  "7": "Sales, last 7 days",
  "30": "Sales, last 30 days",
  month: "Sales this month",
};

function Sales({
  figures,
  named,
  now,
}: {
  figures: Figures | null;
  named: (typeof periods)[number];
  now: Date | null;
}) {
  const f = figures?.figures;
  const note = f ? change(f.salesCents, f.prevSalesCents, named.before, "money") : null;
  const buckets = figures?.buckets ?? [];
  // Today runs by the hour: the hours still to come are left off the line.
  const upTo = figures?.hourly && now ? hourOf(now) + 1 : buckets.length;
  const shown = buckets.slice(0, upTo);
  return (
    <>
      <p className="dsh-hero-l">
        {now ? `${greeting(now)}. ` : ""}
        {salesOf[named.value]}
      </p>
      <p className="dsh-hero-v">{f ? money(f.salesCents) : "–"}</p>
      <span className={`dsh-pill ${note?.tone ?? ""}`}>
        {note?.text ?? (f ? "Nothing to compare yet" : "\u00a0")}
      </span>
      <div className="dsh-hero-spark">
        <Spark values={shown.map((b) => b.salesCents)} before={shown.map((b) => b.prevCents)} />
      </div>
    </>
  );
}

/** A small line of the period, with the period before dashed behind it. */
function Spark({ values, before }: { values: number[]; before?: number[] }) {
  const id = useId();
  if (values.length < 2) return null;
  const top = Math.max(1, ...values, ...(before ?? []));
  const points = (v: number[]) =>
    v.map((y, i) => `${(i / (v.length - 1)) * 100},${96 - (y / top) * 88}`).join(" ");
  const last = values[values.length - 1];
  return (
    <div className="spark">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity="0.28" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {before && <polyline className="pv" points={points(before)} />}
        <polygon points={`0,100 ${points(values)} 100,100`} fill={`url(#${id})`} />
        <polyline className="cv" points={points(values)} />
      </svg>
      <i style={{ top: `${96 - (last / top) * 88}%` }} />
    </div>
  );
}

function Tiles({ figures, before }: { figures: Figures | null; before: string }) {
  const f = figures?.figures;
  const average = f && f.delivered ? f.salesCents / f.delivered : null;
  const prevAverage = f && f.prevDelivered ? f.prevSalesCents / f.prevDelivered : null;
  const tiles: {
    key: string;
    icon: IconName;
    label: string;
    value: string;
    note: Note;
    spark?: number[];
  }[] = [
    {
      key: "ok",
      icon: "check",
      label: "Orders delivered",
      value: f ? String(f.delivered) : "–",
      note: f ? change(f.delivered, f.prevDelivered, before, "count") : null,
      spark: figures?.hourly ? undefined : figures?.buckets.map((b) => b.orders),
    },
    {
      key: "avg",
      icon: "tag",
      label: "Average order",
      value: average === null ? "–" : money(average),
      note:
        average !== null && prevAverage !== null
          ? change(average, prevAverage, before, "money")
          : null,
    },
    {
      key: "no",
      icon: "x",
      label: "Cancelled",
      value: f ? (f.placed ? `${f.cancelled} of ${f.placed}` : "0") : "–",
      note: f?.topReason
        ? { text: `Most often: ${f.topReason.toLowerCase()}`, tone: "" }
        : f && f.cancelled === 0
          ? { text: "None cancelled", tone: "" }
          : null,
    },
    {
      key: "fee",
      icon: "truck",
      label: "Delivery fees",
      value: f ? money(f.deliveryCents) : "–",
      note: { text: "Not in sales", tone: "" },
    },
  ];
  return (
    <section className="dsh-tiles" aria-label="This period">
      {tiles.map((t) => (
        <div key={t.key} className={`dsh-tile ${t.key}`}>
          <span className="ic" aria-hidden="true">
            <Icon name={t.icon} size={17} strokeWidth={2.4} />
          </span>
          <span className="lb">{t.label}</span>
          <b>{t.value}</b>
          <span className={`nt ${t.note?.tone ?? ""}`}>{t.note?.text ?? "\u00a0"}</span>
          {t.spark && t.spark.some((v) => v > 0) && <Spark values={t.spark} />}
        </div>
      ))}
    </section>
  );
}

/** Rounds the top of the scale up to something that splits into three even steps. */
function scaleTop(highest: number) {
  if (highest <= 0) return 30;
  const step = 10 ** Math.floor(Math.log10(highest / 3)) / 2;
  return Math.ceil(highest / 3 / step) * step * 3;
}

const hour = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Africa/Mogadishu",
  }).format(new Date(iso));
const hourOf = (at: Date) =>
  Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "Africa/Mogadishu",
    }).format(at),
  );
const shortDate = (iso: string) => date(iso).replace(/ \d{4}$/, "");

function SalesChart({
  figures,
  before,
  now,
}: {
  figures: Figures | null;
  before: string;
  now: Date | null;
}) {
  const buckets = figures?.buckets ?? [];
  const hourly = figures?.hourly ?? false;
  const many = buckets.length > 7;
  const top = scaleTop(
    Math.max(0, ...buckets.flatMap((b) => [dollars(b.salesCents), dollars(b.prevCents)])),
  );
  const label = (iso: string, i: number) => {
    if (hourly) return i % 3 === 0 ? hour(iso) : "";
    if (!many) return i === buckets.length - 1 ? "Today" : weekday(iso);
    return i % 7 === 0 ? shortDate(iso) : "";
  };
  const when = (iso: string) => (hourly ? `${hour(iso)} today` : date(iso));
  const current = hourly ? (now ? hourOf(now) : -1) : buckets.length - 1;

  return (
    <section className="dsh-card">
      <div className="row between">
        <h2 className="dsh-h">{hourly ? "Sales by hour" : "Sales by day"}</h2>
        <span className="sm mut">Delivered orders, items only</span>
      </div>
      <div className="dsh-plot">
        <div className="axis" aria-hidden="true">
          {[3, 2, 1, 0].map((n) => (
            <i key={n}>{price((top / 3) * n)}</i>
          ))}
        </div>
        <div className={many ? "cols many" : "cols"}>
          {buckets.map((b, i) => (
            <button
              key={b.at}
              type="button"
              className={i === current ? "slot now" : "slot"}
              aria-label={`${when(b.at)}: ${money(b.salesCents)}, ${plural(b.orders, "order")}. Before: ${money(b.prevCents)}`}
            >
              <span className="pv" style={{ height: `${(dollars(b.prevCents) / top) * 100}%` }} />
              <span className="cv" style={{ height: `${(dollars(b.salesCents) / top) * 100}%` }} />
              <span className="tip">
                <b>{money(b.salesCents)}</b> {when(b.at)}, {plural(b.orders, "order")}
                <br />
                <span>Before: {money(b.prevCents)}</span>
              </span>
              <span className="lab">{label(b.at, i)}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="dsh-key">
        <span className="cv">{hourly ? "Today" : "This period"}</span>
        <span className="pv">{capital(before)}</span>
        <span className="td">{hourly ? "This hour" : "Today"}</span>
      </div>
    </section>
  );
}

function MoneyIn({ figures }: { figures: Figures | null }) {
  const rows = figures?.moneyIn ?? [];
  const sum = rows.reduce((s, r) => s + r.cents, 0);
  const refunds = figures?.refundsCents ?? 0;
  // The ring is 100 long, so each wallet's share is its length.
  const gap = rows.length > 1 ? 1 : 0;
  let at = 0;
  const arcs = rows.map((r) => {
    const share = (r.cents / sum) * 100;
    const arc = { method: r.method, length: Math.max(0.5, share - gap), offset: 25 - at };
    at += share;
    return arc;
  });
  return (
    <section className="dsh-card">
      <div className="row between">
        <h2 className="dsh-h">Money in</h2>
        <Link href="/admin/payments" className="link sm">
          Payments
        </Link>
      </div>
      <div className="dsh-ring">
        <svg viewBox="0 0 42 42" aria-hidden="true">
          <circle cx="21" cy="21" r="15.9155" className="bg" />
          {sum > 0 &&
            arcs.map((a) => (
              <circle
                key={a.method}
                cx="21"
                cy="21"
                r="15.9155"
                stroke={methodColour[a.method]}
                strokeDasharray={`${a.length} ${100 - a.length}`}
                strokeDashoffset={a.offset}
              />
            ))}
        </svg>
        <div>
          <p className="dsh-sum">{figures ? money(sum) : "–"}</p>
          <p className="sm mut">
            {figures && sum === 0 ? "No money arrived in this period" : "Received in this period"}
          </p>
          {refunds > 0 && <p className="sm neg">−{money(refunds)} sent back in refunds</p>}
        </div>
      </div>
      {sum > 0 && (
        <ul className="dsh-list">
          {rows.map((r) => (
            <li key={r.method}>
              <span className="dot" style={{ background: methodColour[r.method] }} />
              <span className="grow">
                {r.method === "on_delivery" ? "On delivery or pickup" : methodName(r.method)}
              </span>
              <span className="sm mut">{Math.round((r.cents / sum) * 100)}%</span>
              <b>{money(r.cents)}</b>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function BestSellers({ figures }: { figures: Figures | null }) {
  const sales = figures?.figures.salesCents ?? 0;
  return (
    <section className="dsh-card">
      <div className="row between">
        <h2 className="dsh-h">Best sellers</h2>
        <span className="sm mut">Share of sales</span>
      </div>
      {figures && figures.best.length === 0 && (
        <p className="mut sm">Nothing delivered in this period.</p>
      )}
      <ul className="dsh-list">
        {figures?.best.map((b, i) => (
          <li key={b.productId}>
            <span className={i === 0 ? "rk one" : "rk"}>{i + 1}</span>
            <span className="t" style={{ background: b.tile ?? "#EEF1FB" }}>
              <Pic src={b.imageUrl || "/shop/logo.webp"} />
            </span>
            <span className="grow">
              <Link href={`/admin/products/${b.productId}`} className="nm2">
                {b.name}
              </Link>
              <span className="sm mut">{b.sold} sold</span>
              <span className="dsh-meter">
                <i style={{ width: `${sales ? (b.cents / sales) * 100 : 0}%` }} />
              </span>
            </span>
            <b>{price(dollars(b.cents))}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Places({ figures }: { figures: Figures | null }) {
  const places = figures?.places ?? [];
  const most = Math.max(1, ...places.map((p) => p.orders));
  return (
    <section className="dsh-card">
      <div className="row between">
        <h2 className="dsh-h">Where orders go</h2>
        <span className="sm mut">Orders placed</span>
      </div>
      {figures && places.length === 0 && <p className="mut sm">No orders placed in this period.</p>}
      <ul className="dsh-list">
        {places.map((p) => (
          <li key={`${p.pickup}-${p.name}`}>
            <span className="grow">
              <span className="nm2">{p.pickup ? `Pickup at ${p.name}` : p.name}</span>
              <span className={p.pickup ? "dsh-meter amb" : "dsh-meter"}>
                <i style={{ width: `${(p.orders / most) * 100}%` }} />
              </span>
            </span>
            <b>{p.orders}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 25 min, 3 h 10 min, or 2 days. */
function duration(minutes: number | null | undefined) {
  if (minutes === null || minutes === undefined) return "–";
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = Math.round(minutes % 60);
    return rest ? `${hours} h ${rest} min` : `${hours} h`;
  }
  return plural(Math.round(hours / 24), "day");
}

const flowColours = ["#12144f", "#3a3fb0", "#5b4fd6", "#0f9d68"];

function Flow({ figures }: { figures: Figures | null }) {
  const f = figures?.flow;
  const steps = [
    { label: "Placed", value: f?.placed },
    { label: "Confirmed", value: f?.confirmed, wait: f?.toConfirmMinutes, waitLabel: "to confirm" },
    { label: "Sent", value: f?.sent, wait: f?.toSendMinutes, waitLabel: "to send" },
    { label: "Delivered", value: f?.delivered, wait: f?.onRoadMinutes, waitLabel: "on the road" },
  ];
  const most = Math.max(1, f?.placed ?? 0);
  return (
    <section className="dsh-card">
      <div className="row between">
        <h2 className="dsh-h">How orders move</h2>
        <span className="sm mut">Average time</span>
      </div>
      {f && f.placed === 0 ? (
        <p className="mut sm">No orders placed in this period.</p>
      ) : (
        <>
          <ol className="dsh-fun">
            {steps.map((s, i) => (
              <li key={s.label}>
                <span
                  className="bar"
                  style={{
                    width: `${Math.max(55, ((s.value ?? 0) / most) * 100)}%`,
                    background: flowColours[i],
                  }}
                >
                  <span>{s.label}</span>
                  <b>{s.value ?? "–"}</b>
                </span>
                <small>
                  {s.waitLabel ? (
                    <>
                      <b>{duration(s.wait)}</b> {s.waitLabel}
                    </>
                  ) : null}
                </small>
              </li>
            ))}
          </ol>
          <p className="sm mut" style={{ marginTop: 14 }}>
            Placed to delivered: <b className="ink">{duration(f?.totalMinutes)}</b> on average.
            Pickups skip Sent.
          </p>
        </>
      )}
    </section>
  );
}

function ToCall({ figures, now }: { figures: Figures | null; now: Date | null }) {
  return (
    <section className="dsh-card">
      <div className="row between">
        <h2 className="dsh-h">Call to confirm</h2>
        <Link href="/admin/orders?stage=to_confirm" className="link sm">
          All
        </Link>
      </div>
      {figures && figures.toCall.length === 0 && (
        <p className="mut sm">Nobody is waiting for a call.</p>
      )}
      <ul className="dsh-list">
        {figures?.toCall.map((o) => (
          <li key={o.number}>
            <span className="grow">
              <span className="who">
                <Link href={`/admin/orders/${o.number}`} className="nm2">
                  {o.customerName}
                </Link>
                {o.paid && (
                  <span className={o.paid === "paid" ? "tag g" : "tag w"}>
                    {o.paid === "paid" ? "Paid" : "Part paid"}
                  </span>
                )}
              </span>
              <span className="sm mut">
                {o.items > 1 ? plural(o.items, "item") : o.firstItem}, {money(o.totalCents)},{" "}
                {agoText(o.createdAt, now).replace(/^Just/, "just")}
              </span>
            </span>
            <a
              href={`tel:${o.customerPhone}`}
              className="btn pri s"
              aria-label={`Call ${o.customerName} on ${phoneText(o.customerPhone)}`}
            >
              <Icon name="call" size={16} />
              Call
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What happened, before and after the order number, which becomes a link. */
function happened(a: DashboardActivity): [string, string] {
  const reason = cancelReasons.find((r) => a.detail?.startsWith(r));
  switch (a.type) {
    case "placed":
      return [`${a.who} placed`, ""];
    case "confirmed":
      return [`${a.who} confirmed`, ""];
    case "with_driver":
      return [`${a.who} sent`, " out"];
    case "delivered":
      return [`${a.who} handed over`, ""];
    case "back":
      return [`${a.who} moved`, " back a step"];
    case "no_answer":
      return [`${a.who} called about`, ": no answer"];
    case "cancelled":
      return [`${a.who} cancelled`, reason ? `: ${reason.toLowerCase()}` : ""];
    case "payment_sent":
      return [`${a.who} says they paid for`, ""];
    case "payment_received":
      return [`${a.who} confirmed the payment for`, ""];
    case "payment_not_found":
      return [`${a.who} didn’t find the payment for`, ""];
    case "payment_undone":
      return [`${a.who} undid a payment on`, ""];
    case "payment_changed":
      return [`${a.who} changed how to pay for`, ""];
    case "payment_refunded":
      return [`${a.who} sent a refund for`, ""];
  }
}

/** An icon and colour for each kind of event, so the feed reads at a glance. */
function markOf(type: DashboardActivity["type"]): [IconName, string] {
  switch (type) {
    case "placed":
      return ["plus", "#2b7fd0"];
    case "confirmed":
      return ["call", "#3a3fb0"];
    case "with_driver":
      return ["truck", "#5b4fd6"];
    case "delivered":
      return ["check", "#0f9d68"];
    case "cancelled":
    case "payment_not_found":
      return ["x", "#d64a2f"];
    case "no_answer":
      return ["call", "#b7791f"];
    case "back":
    case "payment_undone":
      return ["back", "#7a82a3"];
    default:
      return ["card", "#d9900f"];
  }
}

function Activity({ figures, now }: { figures: Figures | null; now: Date | null }) {
  const today = now ? date(now.toISOString()) : "";
  return (
    <section className="dsh-card">
      <h2 className="dsh-h">Latest activity</h2>
      {figures && figures.activity.length === 0 && (
        <p className="mut sm">Nothing has happened yet.</p>
      )}
      <ol className="dsh-feed">
        {figures?.activity.map((a) => {
          const [before, after] = happened(a);
          const mark = markOf(a.type);
          return (
            <li key={`${a.at}-${a.type}-${a.number}`}>
              <span className="mk" style={{ background: mark[1] }} aria-hidden="true">
                <Icon name={mark[0]} size={13} strokeWidth={2.6} />
              </span>
              <span>
                {before}{" "}
                <Link href={`/admin/orders/${a.number}`} className="link">
                  {a.number}
                </Link>
                {after}
                <time dateTime={a.at}>{date(a.at) === today ? hour(a.at) : shortDate(a.at)}</time>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function ToFinish({ todo }: { todo: Figures["todo"] }) {
  const { noPrice, noSpecs, noPhoto, untested } = todo;
  if (noPrice + noSpecs.count + noPhoto.count + untested.length === 0)
    return <p className="mut sm">Nothing left to fix.</p>;
  return (
    <ul className="dsh-list">
      {noPrice > 0 && (
        <Todo
          href="/admin/products?filter=no_price"
          action={noPrice === 1 ? "Add the price" : "Add prices"}
        >
          <b>{plural(noPrice, "product")}</b> {noPrice === 1 ? "has" : "have"} no price
        </Todo>
      )}
      {noSpecs.firstId && (
        <Todo href={`/admin/products/${noSpecs.firstId}`} action="Add details">
          <b>{plural(noSpecs.count, "phone")}</b> {noSpecs.count === 1 ? "is" : "are"} missing
          specifications
        </Todo>
      )}
      {noPhoto.firstId && (
        <Todo
          href={`/admin/products/${noPhoto.firstId}`}
          action={noPhoto.count === 1 ? "Add a photo" : "Add photos"}
        >
          <b>{plural(noPhoto.count, "product")}</b> {noPhoto.count === 1 ? "has" : "have"} no photo
        </Todo>
      )}
      {untested.map((a) => (
        <Todo
          key={`${a.wallet}-${a.branchName ?? ""}`}
          href="/admin/payments/numbers"
          action="Test it"
        >
          <b>{methodName(a.wallet)}</b>
          {a.branchName ? ` for ${a.branchName}` : ""} isn’t tested yet
        </Todo>
      ))}
    </ul>
  );
}

function Todo({
  href,
  action,
  children,
}: {
  href: string;
  action: string;
  children: React.ReactNode;
}) {
  return (
    <li>
      <span className="line">{children}</span>
      <Link href={href} className="link sm">
        {action}
      </Link>
    </li>
  );
}

function Finder() {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<DashboardFound | null>(null);
  const ref = useDismiss<HTMLDivElement>(q !== "", () => setQ(""));
  const text = q.trim();

  useEffect(() => {
    if (!text) return;
    let live = true;
    const timer = setTimeout(() => {
      apiClient
        .get<DashboardFound>(`${PATH}/find?q=${encodeURIComponent(text)}`)
        .then((next) => live && setFound(next))
        .catch(() => live && setFound({ orders: [], products: [] }));
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [text]);

  const results =
    text && found
      ? [
          ...found.orders.map((o) => ({
            href: `/admin/orders/${o.number}`,
            title: o.number,
            note: o.customerName,
          })),
          ...found.products.map((p) => ({
            href: `/admin/products/${p.id}`,
            title: p.name,
            note: "Product",
          })),
        ]
      : [];

  return (
    <div className="finder no-m" ref={ref}>
      <SearchBox
        label="Find an order, product or customer"
        value={q}
        onChange={setQ}
        minWidth={260}
      />
      {text && (
        <div className="pop">
          {!found && <p className="sm mut">Looking…</p>}
          {found && results.length === 0 && <p className="sm mut">Nothing found.</p>}
          {results.map((r) => (
            <Link key={r.href} href={r.href}>
              <span style={{ flex: 1 }}>{r.title}</span>
              <span className="sm mut">{r.note}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
