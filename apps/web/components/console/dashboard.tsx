"use client";

import { useCallback, useEffect, useState } from "react";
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
import { openText } from "@/lib/branches";
import { date, plural, price, total, weekday } from "@/lib/format";
import { agoText, phoneText } from "@/lib/orders";
import { useNow } from "@/lib/use-now";
import { usePoll } from "@/lib/use-poll";
import { CustomerMap } from "./customer-map";
import { messageOf } from "./message-of";
import { SearchBox } from "./search-box";
import { Shopfront } from "./shopfront";
import { Stat, Tile, type Tone, Waves } from "./tile";

const PATH = "/api/admin/dashboard";
const NO_REGIONS: Figures["regions"] = [];
const dollars = (cents: number) => cents / 100;
const money = (cents: number) => total(dollars(cents));

type Period = { value: DashboardPeriod; label: string; before: string };
const periods: Period[] = [
  { value: "today", label: "Today", before: "yesterday at this time" },
  { value: "7", label: "Last 7 days", before: "the 7 days before" },
  { value: "30", label: "Last 30 days", before: "the 30 days before" },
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
    <div className="dsb">
      <div className="ahd dsb-hd">
        <div>
          <h1 className="h1">{now ? greeting(now) : "Dashboard"}</h1>
          <p className="mut" style={{ marginTop: 6, minHeight: 23 }}>
            {now && `${weekday(now.toISOString(), "long")}, ${date(now.toISOString())}`}
          </p>
        </div>
        <Finder />
      </div>
      {error && (
        <div className="row wr" role="alert" style={{ margin: "20px 0 0" }}>
          <p className="hint e">{error}</p>
          <button type="button" className="btn sec2 s" onClick={load}>
            Try again
          </button>
        </div>
      )}

      <div className={stale ? "dsb-body busy" : "dsb-body"} aria-busy={stale}>
        <div className="dsb-wall">
          <Sales figures={figures} named={named} onPick={setPeriod} />
          <Waiting figures={figures} now={now} />
          <MainFigures figures={figures} before={named.before} />
        </div>
        <div className="dsb-row">
          <Where figures={figures} />
          <Customers figures={figures} />
        </div>
        <Shelf figures={figures} />
        <div className="dsb-row">
          <Orders figures={figures} />
          <ToCall figures={figures} now={now} />
        </div>
        <Street figures={figures} now={now} />
        <div className="dsb-row three">
          <Shop figures={figures} />
          <div className="dsb-stack">
            <Messages figures={figures} now={now} />
            <Website figures={figures} now={now} />
          </div>
          <Activity figures={figures} now={now} />
        </div>
      </div>
    </div>
  );
}

/** "2 days", for how long something has waited. */
function waited(at: string, now: Date) {
  const minutes = Math.max(1, Math.floor((now.getTime() - new Date(at).getTime()) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 24 * 60) return plural(Math.floor(minutes / 60), "hour");
  return plural(Math.floor(minutes / (24 * 60)), "day");
}

type WaitingRow = {
  href: string;
  icon: IconName;
  tone: Tone;
  value: number | undefined;
  label: [string, string];
  since?: string | null;
  due?: boolean;
};

/** More kinds of work than this wait behind "View all". */
const WAITING = 4;

/** Only what is really waiting. Red is for what a customer waits for. */
function Waiting({ figures, now }: { figures: Figures | null; now: Date | null }) {
  const c = figures?.counts;
  const old = figures?.oldest;
  const [all, setAll] = useState(false);
  const every: WaitingRow[] = [
    {
      href: "/admin/orders?stage=to_confirm",
      icon: "clipboard",
      tone: "red",
      value: c?.toConfirm,
      label: ["Order to confirm", "Orders to confirm"],
      since: old?.toConfirm,
      due: true,
    },
    {
      href: "/admin/orders?pay=checking",
      icon: "card",
      tone: "red",
      value: c?.toCheck,
      label: ["Payment to check", "Payments to check"],
      since: old?.toCheck,
      due: true,
    },
    {
      href: "/admin/orders?pay=refund_due",
      icon: "back",
      tone: "red",
      value: c?.refundDue,
      label: ["Refund to send", "Refunds to send"],
      since: old?.refundDue,
      due: true,
    },
    {
      href: "/admin/enquiries",
      icon: "chat",
      tone: "green",
      value: c?.enquiries,
      label: ["Message to answer", "Messages to answer"],
      since: old?.enquiries,
      due: true,
    },
    {
      href: "/admin/orders?stage=ready",
      icon: "send",
      tone: "blue",
      value: c?.ready,
      label: ["Order ready to send", "Orders ready to send"],
      since: old?.ready,
    },
    {
      href: "/admin/orders?stage=with_driver",
      icon: "truck",
      tone: "orange",
      value: c?.withDriver,
      label: ["Out for delivery", "Out for delivery"],
      since: old?.withDriver,
    },
    {
      href: "/admin/products?filter=out",
      icon: "box",
      tone: "violet",
      value: c?.outOfStock,
      label: ["Product out of stock", "Products out of stock"],
    },
    {
      href: "/admin/homepage",
      icon: "image",
      tone: "violet",
      value: c?.ending,
      label: ["Homepage banner ending soon", "Homepage banners ending soon"],
    },
  ];
  const rows = every.filter((row) => row.value);
  const shown = all ? rows : rows.slice(0, WAITING);
  return (
    <nav className="dsb-wait" aria-label="Waiting on you">
      <div className="top">
        <Tile icon="bell" tone="violet" />
        <h2>Waiting on you</h2>
        {rows.length > WAITING ? (
          <button type="button" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? "Show less" : `View all ${rows.length}`}
          </button>
        ) : (
          <Link href="/admin/orders">
            View all
            <Icon name="arrow" size={16} />
          </Link>
        )}
      </div>
      {figures && rows.length === 0 && (
        <p className="calm">
          <Icon name="check" size={18} />
          Nothing right now. Everything is handled.
        </p>
      )}
      {shown.map((row) => {
        const one = row.value === 1;
        const verb = row.href === "/admin/enquiries" ? "sent" : "ordered";
        return (
          <Link key={row.href} href={row.href} className="job">
            <Tile icon={row.icon} tone={row.tone} />
            <b className={row.due ? "due" : undefined}>{row.value}</b>
            <span>
              {row.label[one ? 0 : 1]}
              {row.since && now && (
                <small>
                  {one ? capital(verb) : `Oldest ${verb}`} {waited(row.since, now)} ago
                </small>
              )}
            </span>
            <i className="go">
              <Icon name="right" size={16} />
            </i>
          </Link>
        );
      })}
    </nav>
  );
}

type Note = { text: string; tone: "" | "up" | "dn" } | null;

/** "Up 18% on the 7 days before". Empty when there is nothing to compare. */
function change(now: number, before: number, against: string, unit: "money" | "count"): Note {
  if (before === 0) return now === 0 ? null : { text: `Nothing ${against}`, tone: "up" };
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
  onPick,
}: {
  figures: Figures | null;
  named: Period;
  onPick: (period: DashboardPeriod) => void;
}) {
  const f = figures?.figures;
  const note = f ? change(f.salesCents, f.prevSalesCents, named.before, "money") : null;
  return (
    <section className="dsb-sales">
      <Waves />
      <div className="top">
        <i className="dsb-tile">
          <Icon name="chart" size={30} strokeWidth={2} />
        </i>
        <div className="grow">
          <h2>{salesOf[named.value]}</h2>
          <p className="dsb-total">
            <b>{f ? money(f.salesCents) : "–"}</b>
            <span>
              {note?.tone && (
                <i className={note.tone}>
                  <Icon name={note.tone === "up" ? "up" : "downArrow"} size={13} strokeWidth={3} />
                </i>
              )}
              {note?.text ?? (f ? "Nothing to compare yet" : "")}
            </span>
          </p>
        </div>
        <PeriodPicker named={named} onPick={onPick} />
      </div>
      <SalesChart figures={figures} before={named.before} />
    </section>
  );
}

/** Changes the period of the whole page. */
function PeriodPicker({
  named,
  onPick,
}: {
  named: Period;
  onPick: (period: DashboardPeriod) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  return (
    <div className="dsb-period" ref={ref}>
      <button
        type="button"
        aria-expanded={open}
        aria-label={`Period: ${named.label}`}
        onClick={() => setOpen(!open)}
      >
        {named.label}
        <Icon name="down" size={16} />
      </button>
      {open && (
        <div className="pop" role="group" aria-label="Period">
          {periods.map((p) => (
            <button
              key={p.value}
              type="button"
              aria-pressed={p.value === named.value}
              onClick={() => {
                onPick(p.value);
                setOpen(false);
              }}
            >
              {p.label}
              {p.value === named.value && <Icon name="check" size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MainFigures({ figures, before }: { figures: Figures | null; before: string }) {
  const f = figures?.figures;
  const customers = figures?.customers;
  const [wallets, setWallets] = useState(false);
  const ref = useDismiss<HTMLDivElement>(wallets, () => setWallets(false));
  const paid = figures?.moneyIn ?? [];
  const sum = paid.reduce((s, r) => s + r.cents, 0);
  // Sales without one cost price: the profit can't be known yet.
  const costFor = f?.salesCents && !f.coveredCents ? figures?.shop.noCost.firstId : null;
  const delivered = f ? change(f.delivered, f.prevDelivered, before, "count") : null;
  return (
    <div className="dsb-figs">
      <Stat
        icon="trend"
        tone="violet"
        title="Profit"
        href={costFor ? `/admin/products/${costFor}#cost` : "/admin/report"}
        open={costFor ? "Add cost prices" : "Open the report"}
      >
        {costFor ? (
          <>
            <Link className="ask" href={`/admin/products/${costFor}#cost`}>
              Add cost prices
            </Link>
            <span>Then your profit shows here</span>
          </>
        ) : (
          <>
            <b>{f && (f.coveredCents || !f.salesCents) ? money(f.profitCents) : "–"}</b>
            <span>
              {!f || !f.salesCents
                ? "Before rent and salaries"
                : f.coveredCents
                  ? `On ${money(f.coveredCents)} of sales with a cost`
                  : "Orders from before you added costs"}
            </span>
          </>
        )}
      </Stat>
      <div className="dsb-money" ref={ref}>
        <Stat
          icon="wallet"
          tone="green"
          title="Money in"
          href="/admin/payments"
          open="Open the payments"
        >
          <b>{figures ? money(sum) : "–"}</b>
          {sum > 0 ? (
            <button
              type="button"
              className="share"
              aria-expanded={wallets}
              onClick={() => setWallets(!wallets)}
            >
              {Math.round((paid[0].cents / sum) * 100)}%{" "}
              {paid[0].method === "on_delivery"
                ? "on delivery or pickup"
                : `by ${methodName(paid[0].method)}`}
              <Icon name="down" size={14} />
            </button>
          ) : (
            <span>{figures && "No money arrived in this period"}</span>
          )}
        </Stat>
        {wallets && figures && sum > 0 && (
          <Wallets rows={paid} sum={sum} refunds={figures.refundsCents} />
        )}
      </div>
      <Stat icon="people" tone="blue" title="Customers" href="#customers" open="See who ordered">
        <b>{customers ? customers.fresh + customers.back : "–"}</b>
        <span className={customers?.fresh ? "live" : undefined}>
          {customers && `${customers.fresh} new, ${customers.back} came back`}
        </span>
      </Stat>
      <Stat
        icon="truck"
        tone="orange"
        title="Orders delivered"
        href="/admin/orders?stage=delivered"
        open="Open the delivered orders"
      >
        <b>{f?.delivered ?? "–"}</b>
        <span>{delivered?.text ?? (f && "None in the period before")}</span>
      </Stat>
    </div>
  );
}

/** Rounds the top of the scale up to something that splits into three even steps. */
export function scaleTop(highest: number) {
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

function SalesChart({ figures, before }: { figures: Figures | null; before: string }) {
  const buckets = figures?.buckets ?? [];
  const best = Math.max(0, ...buckets.map((b) => b.salesCents));
  const bestAt = best > 0 ? buckets.findIndex((b) => b.salesCents === best) : -1;
  const soldBefore = buckets.some((b) => b.prevCents > 0);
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

  return (
    <>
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
              className="slot"
              aria-label={`${when(b.at)}: ${money(b.salesCents)}, ${plural(b.orders, "order")}. Before: ${money(b.prevCents)}`}
            >
              {soldBefore && (
                <span className="pv" style={{ height: `${(dollars(b.prevCents) / top) * 100}%` }} />
              )}
              <span className="cv" style={{ height: `${(dollars(b.salesCents) / top) * 100}%` }}>
                {i === bestAt && <span className="flag">{money(b.salesCents)}</span>}
              </span>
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
        {soldBefore && <span className="cv">{hourly ? "Today" : "This period"}</span>}
        {soldBefore && <span className="pv">{capital(hourly ? "yesterday" : before)}</span>}
        <span className="plain">Delivered orders, items only</span>
      </div>
    </>
  );
}

function Wallets({
  rows,
  sum,
  refunds,
}: {
  rows: Figures["moneyIn"];
  sum: number;
  refunds: number;
}) {
  // The ring is 100 long, so each wallet's share is its length.
  const gap = rows.length > 1 ? 1 : 0;
  const arcs = rows.map((r, i) => {
    const before = rows.slice(0, i).reduce((s, other) => s + other.cents, 0);
    return {
      method: r.method,
      length: Math.max(0.5, (r.cents / sum) * 100 - gap),
      offset: 25 - (before / sum) * 100,
    };
  });
  return (
    <div className="pop dsb-wallets" role="group" aria-label="Money in, by wallet">
      <div className="dsh-ring">
        <svg viewBox="0 0 42 42" aria-hidden="true">
          <circle cx="21" cy="21" r="15.9155" className="bg" />
          {arcs.map((a) => (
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
      </div>
      <p className="row between sm">
        <span className="neg">{refunds > 0 && `−${money(refunds)} sent back in refunds`}</span>
        <Link href="/admin/payments" className="link">
          All payments
        </Link>
      </p>
    </div>
  );
}

/** A part of the page, with a link to where its work is done. */
function Part({
  title,
  id,
  href,
  link,
  paint,
  children,
}: {
  title: string;
  id?: string;
  href?: string;
  link?: string;
  /** The colour of its wall. Without one it stays on the white page. */
  paint?: "sea" | "mint" | "sand";
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={paint ? `dsb-part dsb-paint ${paint}` : "dsb-part"}>
      <div className="row between">
        <h2 className="dsh-h">{title}</h2>
        {href && (
          <Link href={href} className="link sm">
            {link}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

const None = ({ children }: { children: React.ReactNode }) => <p className="mut sm">{children}</p>;

function Where({ figures }: { figures: Figures | null }) {
  const [open, setOpen] = useState("");
  const regions = figures?.regions ?? NO_REGIONS;
  const region = regions.find((r) => r.name === open);
  const rows = region ? region.districts : regions;
  const most = Math.max(1, ...rows.map((r) => r.orders));
  return (
    <Part
      title="Where your customers are"
      href="/admin/delivery"
      link="Delivery prices"
      paint="sea"
    >
      <div className="dsb-where">
        <CustomerMap regions={regions} open={open} onOpen={setOpen} />
        <div>
          {region && (
            <button type="button" className="link sm back" onClick={() => setOpen("")}>
              <Icon name="back" size={15} />
              All regions
            </button>
          )}
          {region && <h3>{region.name}</h3>}
          {figures && regions.length === 0 && <None>No delivery orders in this period.</None>}
          <ul className="dsb-bars">
            {rows.slice(0, 6).map((r) => {
              const line = (
                <>
                  <span>{r.name}</span>
                  <b>{r.orders}</b>
                  <span className="dsh-meter">
                    <i
                      className={r.orders === most ? "most" : undefined}
                      style={{ width: `${(r.orders / most) * 100}%` }}
                    />
                  </span>
                </>
              );
              return (
                <li key={r.name}>
                  {region ? (
                    <div>{line}</div>
                  ) : (
                    <button
                      type="button"
                      aria-label={`${r.name}, ${plural(r.orders, "order")}. Show its districts`}
                      onClick={() => setOpen(r.name)}
                    >
                      {line}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {rows.length > 6 && (
            <p className="sm mut">
              And {plural(rows.length - 6, region ? "more district" : "more region")}
            </p>
          )}
          {!region && figures && figures.pickups > 0 && (
            <p className="sm mut">{plural(figures.pickups, "order")} for pickup at a branch</p>
          )}
        </div>
      </div>
    </Part>
  );
}

/** The most people drawn. With more customers, one figure stands for several. */
const CROWD = 24;

function Crowd({ back, fresh }: { back: number; fresh: number }) {
  const each = Math.ceil((back + fresh) / CROWD);
  const drawn = (people: number) => Math.ceil(people / each);
  return (
    <>
      <div className="dsb-crowd" aria-hidden="true">
        {Array.from({ length: drawn(back) + drawn(fresh) }, (_, i) => (
          <svg key={i} viewBox="0 0 17 30" className={i < drawn(back) ? undefined : "new"}>
            <circle cx="8.5" cy="6" r="5.5" />
            <path d="M0 30V21a8.5 8.5 0 0 1 17 0v9z" />
          </svg>
        ))}
      </div>
      <p className="dsb-crowd-key">
        <span>{back} came back</span>
        <span className="new">{fresh} new</span>
      </p>
      {each > 1 && <p className="sm mut">One figure is about {each} people.</p>}
    </>
  );
}

function Customers({ figures }: { figures: Figures | null }) {
  const c = figures?.customers;
  const all = c ? c.fresh + c.back : 0;
  return (
    <Part title="Customers" id="customers">
      {c && all === 0 && <None>Nobody ordered in this period.</None>}
      {c && all > 0 && (
        <>
          <Crowd back={c.back} fresh={c.fresh} />
          <ul className="dsh-list">
            {c.top.map((p) => (
              <li key={p.phone}>
                <span className="grow">
                  <Link href={`/admin/orders?q=${encodeURIComponent(p.phone)}`} className="nm2">
                    {p.name}
                  </Link>
                  <span className="sm mut">
                    {plural(p.orders, "order")}
                    {p.fresh && ", new customer"}
                  </span>
                </span>
                <b>{money(p.cents)}</b>
              </li>
            ))}
          </ul>
        </>
      )}
    </Part>
  );
}

/** The best sellers on a shop shelf, with their price tags. */
function Shelf({ figures }: { figures: Figures | null }) {
  const best = figures?.best ?? [];
  return (
    <Part title="Best sellers" href="/admin/products" link="Products">
      {figures && best.length === 0 ? (
        <p className="dsb-shelf none">The shelf fills up when orders are delivered.</p>
      ) : (
        <ul className="dsb-shelf">
          {best.map((b) => (
            <li key={b.productId}>
              <Link href={`/admin/products/${b.productId}`}>
                <span className="price">
                  <b>{price(dollars(b.cents))}</b>
                  {b.sold} sold
                </span>
                <Pic src={b.imageUrl || "/shop/logo.webp"} />
                <span className="nm2">{b.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Part>
  );
}

/** The most branches drawn. The Branches page has them all. */
const STREET = 12;

/** Each branch as a small shop: open ones show their goods, closed ones have the shutter down. */
function Street({ figures, now }: { figures: Figures | null; now: Date | null }) {
  const branches = figures?.branches ?? [];
  return (
    <Part title="Your branches right now" href="/admin/branches" link="All branches">
      {figures && branches.length === 0 && <None>Shoppers don’t see a branch yet.</None>}
      <ul className="dsb-street">
        {branches.slice(0, STREET).map((b, i) => {
          const hours = now && openText(b, now);
          return (
            <li key={b.id}>
              <Link href={`/admin/branches/${b.id}`}>
                <Shopfront place={i} state={hours ? (hours.open ? "open" : "closed") : "unknown"} />
                <span className="nm2">{b.name === b.city ? b.name : `${b.name}, ${b.city}`}</span>
              </Link>
              <span className={hours?.open ? "sm dsb-open" : "sm mut"}>
                {hours
                  ? hours.text
                      .replace(/^Open now, until/, "Open until")
                      .replace(/^Closed now, o/, "O")
                  : now && "No opening hours yet"}
              </span>
              <span className="sm mut">
                {plural(b.products, "product")}, {plural(b.pickups, "pickup")}
              </span>
            </li>
          );
        })}
      </ul>
      {branches.length > STREET && (
        <p className="sm mut">
          And {plural(branches.length - STREET, "more branch", "more branches")}
        </p>
      )}
    </Part>
  );
}

function Shop({ figures }: { figures: Figures | null }) {
  const shop = figures?.shop;
  return (
    <Part title="Your shop" href="/admin/products" link="Products" paint="sand">
      <div className="dsb-counts">
        <p>
          <b>{shop?.shown ?? "–"}</b> products shoppers see
        </p>
        <p>
          <b>{shop?.onOffer ?? "–"}</b> on offer
        </p>
      </div>
      <h3>To finish</h3>
      {figures && <ToFinish todo={figures.todo} noCost={figures.shop.noCost} />}
    </Part>
  );
}

function Messages({ figures, now }: { figures: Figures | null; now: Date | null }) {
  const m = figures?.messages;
  return (
    <Part title="Messages" href="/admin/enquiries" link="Enquiries">
      {m && m.waiting.length === 0 && <None>Every message is answered.</None>}
      <ul className="dsb-bubbles">
        {m?.waiting.slice(0, 3).map((row) => (
          <li key={row.id}>
            <Link href="/admin/enquiries">
              <b>{row.name}</b>
              <span>About {row.about}</span>
              <span className="sm">{agoText(row.at, now)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {m && m.answerMinutes !== null && (
        <p className="sm mut dsb-note">
          You answer in <b className="ink">{duration(m.answerMinutes)}</b> on average.
        </p>
      )}
    </Part>
  );
}

function Website({ figures, now }: { figures: Figures | null; now: Date | null }) {
  const w = figures?.website;
  return (
    <Part title="On your website" href="/admin/homepage" link="Homepage">
      {w && (
        <ul className="dsh-list">
          {w.banners.map((b) => (
            <li key={b.name}>
              <span className="grow">
                <span className="nm2">{b.name}</span>
                <span className="sm mut">
                  {b.endsAt ? `In the banner until ${shortDate(b.endsAt)}` : "In the banner"}
                </span>
              </span>
            </li>
          ))}
          {w.banners.length === 0 && (
            <li>
              <span className="grow mut">No banner of your own yet</span>
            </li>
          )}
          <li>
            <span className="grow">Featured products</span>
            <b>{w.featured}</b>
          </li>
          <li>
            <span className="grow">
              <Link href="/admin/news" className="nm2">
                {w.news?.title ?? "No news yet"}
              </Link>
              <span className="sm mut">
                {w.news ? `Latest news, ${agoText(w.news.at, now)}` : "Write your first article"}
              </span>
            </span>
          </li>
        </ul>
      )}
    </Part>
  );
}

/** 25 min, 3 h 10 min, or 2 days. */
export function duration(minutes: number | null | undefined) {
  if (minutes === null || minutes === undefined) return "–";
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = Math.round(minutes % 60);
    return rest ? `${hours} h ${rest} min` : `${hours} h`;
  }
  return plural(Math.round(hours / 24), "day");
}

function Orders({ figures }: { figures: Figures | null }) {
  const f = figures?.flow;
  const sums = figures?.figures;
  const steps = [
    { label: "Placed", value: f?.placed, note: "" },
    {
      label: "Confirmed",
      value: f?.confirmed,
      note: `${duration(f?.toConfirmMinutes)} to confirm`,
    },
    { label: "Sent", value: f?.sent, note: `${duration(f?.toSendMinutes)} to send` },
    { label: "Delivered", value: f?.delivered, note: `${duration(f?.onRoadMinutes)} on the road` },
  ];
  return (
    <Part title="Orders" href="/admin/orders" link="All orders" paint="mint">
      {f && f.placed === 0 ? (
        <None>No orders placed in this period.</None>
      ) : (
        <>
          <ol className="dsb-steps">
            {steps.map((s) => (
              <li key={s.label}>
                <span>{s.label}</span>
                <b>{s.value ?? "–"}</b>
                <span className="dsh-meter">
                  <i style={{ width: `${f ? ((s.value ?? 0) / f.placed) * 100 : 0}%` }} />
                </span>
                <span className="sm mut">{f && s.value ? s.note : ""}</span>
              </li>
            ))}
          </ol>
          <p className="sm mut dsb-note">
            {f && f.totalMinutes !== null && (
              <>
                From placed to delivered in <b className="ink">{duration(f.totalMinutes)}</b> on
                average. Pickups skip Sent.{" "}
              </>
            )}
            {sums &&
              (sums.cancelled
                ? `${sums.cancelled} cancelled${sums.topReason ? `, most often: ${sums.topReason.toLowerCase()}` : ""}.`
                : "None cancelled.")}
          </p>
        </>
      )}
    </Part>
  );
}

function ToCall({ figures, now }: { figures: Figures | null; now: Date | null }) {
  return (
    <Part title="Call to confirm" href="/admin/orders?stage=to_confirm" link="All">
      {figures && figures.toCall.length === 0 && <None>Nobody is waiting for a call.</None>}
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
    </Part>
  );
}

/** What happened, before and after the order number, which becomes a link. */
function happened(a: DashboardActivity): [string, string] {
  const reason = cancelReasons.find((r) => a.detail?.startsWith(r));
  switch (a.type) {
    case "message":
      return [`${a.who} sent a message`, ""];
    case "news":
      return [`News went out: ${a.who}`, ""];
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
    case "message":
      return ["chat", "#0e8ba0"];
    case "news":
      return ["news", "#5a6480"];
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
    <Part title="What just happened">
      {figures && figures.activity.length === 0 && <None>Nothing has happened yet.</None>}
      <ol className="dsh-feed">
        {figures?.activity.slice(0, 6).map((a) => {
          const [before, after] = happened(a);
          const mark = markOf(a.type);
          return (
            <li key={`${a.at}-${a.type}-${a.number ?? a.who}`}>
              <span className="mk" style={{ background: mark[1] }} aria-hidden="true">
                <Icon name={mark[0]} size={13} strokeWidth={2.6} />
              </span>
              <span>
                {before}
                {a.number && (
                  <>
                    {" "}
                    <Link href={`/admin/orders/${a.number}`} className="link">
                      {a.number}
                    </Link>
                  </>
                )}
                {after}
                <time dateTime={a.at}>{date(a.at) === today ? hour(a.at) : shortDate(a.at)}</time>
              </span>
            </li>
          );
        })}
      </ol>
    </Part>
  );
}

function ToFinish({ todo, noCost }: { todo: Figures["todo"]; noCost: Figures["shop"]["noCost"] }) {
  const { noPrice, noSpecs, noPhoto, untested } = todo;
  if (noPrice + noSpecs.count + noPhoto.count + noCost.count + untested.length === 0)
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
      {noCost.firstId && (
        <Todo href={`/admin/products/${noCost.firstId}#cost`} action="Add costs">
          <b>{plural(noCost.count, "product")}</b> {noCost.count === 1 ? "has" : "have"} no cost
          price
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
