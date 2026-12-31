"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  MAX_REPORT_DAYS,
  reportHour,
  reportStory,
  reportWeekdays,
  type Report as Figures,
  type ReportFinding,
  type ReportDay,
  type ReportGroup,
  type ReportProduct,
} from "@fonex/shared";
import { Icon, type IconName } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { Pic } from "@/components/fx/pic";
import { apiClient } from "@/lib/api-client";
import { downloadCsv } from "@/lib/download-csv";
import { plural, price } from "@/lib/format";
import { phoneText } from "@/lib/orders";
import { scaleTop } from "./dashboard";
import { messageOf } from "./message-of";
import {
  addDays,
  dayText,
  monthText,
  periodOf,
  periodText,
  shortDay,
  shortMonth,
  today,
  type PeriodKind,
  type Range,
} from "./report-period";
import { Change, change, Heading, money, None, Row } from "./report-parts";
import { Customers } from "./report-customers";
import { accountName, accountOf, Money } from "./report-money";
import { Operations, speedSteps, teamParts } from "./report-work";
import { Places } from "./report-places";
import { Tabs } from "./tabs";
import { Stat, Tile, type Tone, Waves } from "./tile";

const PATH = "/api/admin/report";
const kinds: { value: PeriodKind; label: string }[] = [
  { value: "month", label: "Month" },
  { value: "quarter", label: "Quarter" },
  { value: "year", label: "Year" },
  { value: "pick", label: "Own dates" },
];

const margin = (r: { profitCents: number; coveredCents: number }) =>
  r.coveredCents ? r.profitCents / r.coveredCents : null;

type Tab = "overview" | "customers" | "places" | "money" | "work";
const tabs: { value: Tab; label: string }[] = [
  { value: "overview", label: "Overview" },
  { value: "customers", label: "Customers" },
  { value: "places", label: "Places" },
  { value: "money", label: "Money" },
  { value: "work", label: "Operations" },
];

/** What goes in a download. Profit, and the names of people, are only added when asked for. */
type Parts = {
  summary: boolean;
  sales: boolean;
  products: boolean;
  profit: boolean;
  customers: boolean;
  names: boolean;
  places: boolean;
  money: boolean;
  work: boolean;
};
const onScreen = (tab: Tab): Parts => {
  const overview = tab === "overview";
  return {
    summary: overview,
    sales: overview,
    products: overview,
    profit: overview,
    customers: tab === "customers",
    names: true,
    places: tab === "places",
    money: tab === "money",
    work: tab === "work",
  };
};

export function Report() {
  const [kind, setKind] = useState<PeriodKind>("month");
  const [range, setRange] = useState<Range>(() => periodOf("month", today()));
  const [tab, setTab] = useState<Tab>("overview");
  const [report, setReport] = useState<Figures | null>(null);
  const [error, setError] = useState("");
  const [choosing, setChoosing] = useState(false);
  /** The parts on paper while the print window is open. */
  const [printing, setPrinting] = useState<Parts | null>(null);
  /** Only the newest answer is shown, when the period changes fast. */
  const asked = useRef(0);

  const load = useCallback(async () => {
    const ask = ++asked.current;
    try {
      const next = await apiClient.get<Figures>(`${PATH}?from=${range.from}&to=${range.to}`);
      if (ask !== asked.current) return;
      setReport(next);
      setError("");
    } catch (err) {
      if (ask !== asked.current) return;
      setError(messageOf(err, "The report didn’t load. Check your connection and try again."));
    }
  }, [range]);
  useEffect(() => {
    // State is only set after the request comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    if (!printing || !report) return;
    // The browser suggests the page's title as the name of the PDF.
    const title = document.title;
    document.title = `Fonex report, ${periodText(report)}`;
    const done = () => setPrinting(null);
    window.addEventListener("afterprint", done);
    window.print();
    return () => {
      window.removeEventListener("afterprint", done);
      document.title = title;
    };
  }, [printing, report]);

  function chooseKind(next: PeriodKind) {
    setKind(next);
    if (next !== "pick") setRange(periodOf(next, range.to));
  }

  // The report picked before stays until the new one arrives.
  const stale = !report || report.from !== range.from || report.to !== range.to;
  const show = printing ?? onScreen(tab);

  return (
    <div className={printing ? "rpt on-paper" : "rpt"}>
      <div className="ahd">
        <h1 className="h1">Report</h1>
        <button
          type="button"
          className="btn pri"
          disabled={stale}
          onClick={() => setChoosing(true)}
        >
          <Icon name="download" size={18} />
          Download
        </button>
      </div>

      <div className="atab rpt-tabs" role="group" aria-label="Part of the report">
        {tabs.map((t) => (
          <button
            key={t.value}
            type="button"
            className={t.value === tab ? "on" : undefined}
            aria-pressed={t.value === tab}
            onClick={(e) => {
              setTab(t.value);
              // On a phone the last tabs are partly off the screen.
              e.currentTarget.scrollIntoView({ block: "nearest", inline: "center" });
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="rpt-tools">
        <div className="rpt-kinds" role="group" aria-label="Period">
          {kinds.map((k) => (
            <button
              key={k.value}
              type="button"
              className={k.value === kind ? "on" : undefined}
              aria-pressed={k.value === kind}
              onClick={() => chooseKind(k.value)}
            >
              {k.label}
            </button>
          ))}
        </div>
        {kind === "pick" ? (
          <OwnDates range={range} onChange={setRange} />
        ) : (
          <Stepper kind={kind} range={range} onChange={setRange} />
        )}
      </div>

      {error && (
        <div className="row wr" role="alert" style={{ marginBottom: 20 }}>
          <p className="hint e">{error}</p>
          <button type="button" className="btn sec2 s" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
      {!report && !error && (
        <p className="mut" role="status">
          Adding up the figures…
        </p>
      )}

      {report && (
        <div className={stale ? "rpt-body busy" : "rpt-body"} aria-busy={stale}>
          {tab === "overview" && <Top report={report} />}
          <div className="rpt-paper">
            <Cover report={report} full={show.summary} profit={show.profit} />
            {show.sales && <PaperChart report={report} />}
          </div>
          {show.sales && (
            <>
              <div className="dsh-g2 rpt-when">
                <WhenPeopleOrder hours={report.hours} />
                <Ways report={report} />
              </div>
              <div className="rpt-two">
                <Groups
                  title="Sales by category"
                  icon="tag"
                  tone="red"
                  rows={report.categories}
                  sum={report.figures.salesCents}
                />
                <Groups
                  title="Sales by brand"
                  icon="star"
                  tone="blue"
                  rows={report.brands}
                  sum={report.figures.salesCents}
                />
              </div>
            </>
          )}
          {show.products && (
            <Products report={report} profit={show.profit} paper={Boolean(printing)} />
          )}
          {show.customers && (
            <Customers report={report} names={show.names} paper={Boolean(printing)} />
          )}
          {show.places && <Places report={report} paper={Boolean(printing)} />}
          {show.money && <Money report={report} paper={Boolean(printing)} />}
          {show.work && (
            <Operations
              work={report.work}
              delivered={report.figures.delivered}
              names={show.names}
            />
          )}
          <p className="sm mut rpt-foot">
            {(show.summary || show.sales || show.products || show.customers || show.places) &&
              "Sales are items from orders that were delivered or picked up, on the day they were handed over. Delivery fees, cancelled orders and test payments are left out."}
            {show.money &&
              " Money counts on the day it arrived and includes delivery fees, so it is not the same as sales. Test payments are left out."}
            {show.work &&
              " Times are from the orders handed over in this period. A pickup has no driver, so it only counts for the first step and the whole order."}
            {show.customers && " One phone number counts as one customer."}
            {show.profit && " Profit is before rent, salaries and other costs."}
          </p>
        </div>
      )}

      {choosing && report && (
        <DownloadDialog
          report={report}
          onPrint={(parts) => {
            setChoosing(false);
            setPrinting(parts);
          }}
          onClose={() => setChoosing(false)}
        />
      )}
    </div>
  );
}

function Stepper({
  kind,
  range,
  onChange,
}: {
  kind: Exclude<PeriodKind, "pick">;
  range: Range;
  onChange: (range: Range) => void;
}) {
  const next = periodOf(kind, range.from, 1);
  const last = next.from > today();
  const running = periodText(range) !== periodText({ ...range, to: addDays(next.from, -1) });
  return (
    <div className="rpt-step">
      <button
        type="button"
        className="ib"
        aria-label={`Previous ${kind}`}
        onClick={() => onChange(periodOf(kind, range.from, -1))}
      >
        <Icon name="back" size={19} />
      </button>
      <span aria-live="polite">
        <b>{periodText({ ...range, to: addDays(next.from, -1) })}</b>
        {running && <span className="sm mut"> so far</span>}
      </span>
      <button
        type="button"
        className="ib"
        aria-label={`Next ${kind}`}
        disabled={last}
        onClick={() => onChange(next)}
      >
        <Icon name="arrow" size={19} />
      </button>
    </div>
  );
}

function OwnDates({ range, onChange }: { range: Range; onChange: (range: Range) => void }) {
  return (
    <div className="row wr pl-days">
      <label>
        <span className="sr">First day</span>
        <input
          type="date"
          className="in"
          value={range.from}
          min={addDays(range.to, 1 - MAX_REPORT_DAYS)}
          max={range.to}
          onChange={(e) => e.target.value && onChange({ ...range, from: e.target.value })}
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
          max={today()}
          onChange={(e) => e.target.value && onChange({ ...range, to: e.target.value })}
        />
      </label>
    </div>
  );
}

/** What an order was worth, in this period and the one before. */
function averageOrder(f: Figures["figures"]) {
  const average = (cents: number, orders: number) => (orders ? Math.round(cents / orders) : 0);
  return {
    now: average(f.salesCents, f.delivered),
    before: average(f.prevSalesCents, f.prevDelivered),
  };
}

/** The top on a screen, in the dashboard's style. Paper gets the plain Cover. */
function Top({ report }: { report: Figures }) {
  const { figures } = report;
  const before = periodText({ from: report.prevFrom, to: report.prevTo });
  const pct = change(figures.salesCents, figures.prevSalesCents);
  const average = averageOrder(figures);
  const earned = margin(figures);
  return (
    <div className="dsb-wall no-print">
      <section className="dsb-sales">
        <Waves />
        <div className="top">
          <i className="dsb-tile">
            <Icon name="chart" size={30} strokeWidth={2} />
          </i>
          <div className="grow">
            <h2>Sales, {periodText(report)}</h2>
            <p className="dsb-total">
              <b>{money(figures.salesCents)}</b>
              <span>
                {pct !== null && pct !== 0 && (
                  <i className={pct > 0 ? "up" : "dn"}>
                    <Icon name={pct > 0 ? "up" : "downArrow"} size={13} strokeWidth={3} />
                  </i>
                )}
                {pct === null
                  ? `No sales in ${before}`
                  : pct === 0
                    ? `Same as ${before}`
                    : `${pct > 0 ? "Up" : "Down"} ${Math.abs(pct)}% on ${before}`}
              </span>
            </p>
          </div>
        </div>
        <SalesChart report={report} />
      </section>
      <Findings report={report} />
      <div className="dsb-figs">
        <Stat
          icon="trend"
          tone="violet"
          title="Gross profit"
          href="#rpt-products"
          open="See the profit by product"
        >
          <b>{earned === null ? "–" : money(figures.profitCents)}</b>
          <span>
            {earned === null
              ? "No sold item had a cost price"
              : `${Math.round(earned * 100)}% of ${money(figures.coveredCents)} with a cost`}
          </span>
        </Stat>
        <Stat
          icon="truck"
          tone="orange"
          title="Orders delivered"
          href="/admin/orders?stage=delivered"
          open="Open the delivered orders"
        >
          <b>{figures.delivered}</b>
          <Change now={figures.delivered} before={figures.prevDelivered} />
        </Stat>
        <Stat icon="bag" tone="blue" title="Average order">
          <b>{money(average.now)}</b>
          <Change now={average.now} before={average.before} />
        </Stat>
        <Stat
          icon="wallet"
          tone="green"
          title="Delivery fees"
          href="/admin/delivery"
          open="Open the delivery prices"
        >
          <b>{money(figures.deliveryCents)}</b>
          <span>On top of sales</span>
        </Stat>
      </div>
    </div>
  );
}

const findingLook: Record<ReportFinding["about"], { icon: IconName; tone: Tone }> = {
  category: { icon: "tag", tone: "violet" },
  best: { icon: "star", tone: "green" },
  fell: { icon: "downArrow", tone: "red" },
  busy: { icon: "calendar", tone: "blue" },
  unsold: { icon: "box", tone: "orange" },
};

/** The story of the period, one finding a row. */
function Findings({ report }: { report: Figures }) {
  const story = reportStory(report);
  const missing = report.products.filter((p) => p.sold > 0 && p.needsCost).length;
  return (
    <section className="dsb-wait">
      <div className="top">
        <Tile icon="file" tone="violet" />
        <h2>What stands out</h2>
      </div>
      <ul className="rpt-found">
        {story.details.length === 0 && (
          <li>
            <Tile icon="info" tone="blue" />
            <span>{story.headline}</span>
          </li>
        )}
        {story.details.map((d) => (
          <li key={d.about}>
            <Tile {...findingLook[d.about]} />
            <span>{d.text}</span>
          </li>
        ))}
        {missing > 0 && (
          <li>
            <Tile icon="edit" tone="orange" />
            <span>
              {plural(missing, "sold product")} {missing === 1 ? "has" : "have"} no cost price yet.{" "}
              <a href="#rpt-products">See products</a>
            </span>
          </li>
        )}
      </ul>
    </section>
  );
}

function Cover({ report, full, profit }: { report: Figures; full: boolean; profit: boolean }) {
  const { figures } = report;
  const story = reportStory(report);
  const { now, before } = averageOrder(figures);
  const pct = margin(figures);
  return (
    <section className="rpt-cover">
      <div className="rpt-brand">
        <span className="rpt-logo">
          <Pic src="/shop/logo.webp" eager />
        </span>
        <span>
          <b>Fonex Supply</b>
          <span>
            {periodText(report)}, compared with{" "}
            {periodText({ from: report.prevFrom, to: report.prevTo })}
          </span>
        </span>
      </div>
      {full && (
        <>
          <h2>{story.headline}</h2>
          {story.details.length > 0 && (
            <p className="rpt-story">{story.details.map((d) => d.text).join(" ")}</p>
          )}
          <dl className={profit ? "rpt-nums" : "rpt-nums three"}>
            <Num label="Sales" value={money(figures.salesCents)}>
              <Change now={figures.salesCents} before={figures.prevSalesCents} />
            </Num>
            {profit && (
              <Num
                label="Gross profit"
                value={pct === null ? "Not known yet" : money(figures.profitCents)}
              >
                {pct === null
                  ? "No sold item had a cost price"
                  : `${Math.round(pct * 100)}% of ${money(figures.coveredCents)} with a cost`}
              </Num>
            )}
            <Num label="Orders delivered" value={String(figures.delivered)}>
              <Change now={figures.delivered} before={figures.prevDelivered} />
            </Num>
            <Num label="Average order" value={money(now)}>
              <Change now={now} before={before} />
            </Num>
          </dl>
        </>
      )}
    </section>
  );
}

function Num({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <b className={value.length > 11 ? "long" : undefined}>{value}</b>
        <span>{children}</span>
      </dd>
    </div>
  );
}

type Bar = { from: string; to: string; cents: number; orders: number };

function barsOf(days: ReportDay[], by: "day" | "week" | "month" | "30 days") {
  const bars: Bar[] = [];
  days.forEach((d, i) => {
    const starts =
      by === "month" ? d.day.endsWith("-01") : i % { day: 1, week: 7, "30 days": 30 }[by] === 0;
    if (starts || !bars.length) bars.push({ from: d.day, to: d.day, cents: 0, orders: 0 });
    const bar = bars[bars.length - 1];
    bar.to = d.day;
    bar.cents += d.salesCents;
    bar.orders += d.orders;
  });
  return bars;
}

/** Days for a month, weeks for a quarter, months for longer. */
function stepOf({ days, from }: Figures) {
  return days.length <= 31
    ? "day"
    : days.length <= 120
      ? "week"
      : from.endsWith("-01")
        ? "month"
        : "30 days";
}

function PaperChart({ report }: { report: Figures }) {
  return (
    <section className="dsh-card rpt-chart">
      <h2 className="dsh-h">Sales by {stepOf(report)}</h2>
      <SalesChart report={report} />
    </section>
  );
}

function SalesChart({ report }: { report: Figures }) {
  const { days, prevDays } = report;
  const by = stepOf(report);
  const now = barsOf(days, by);
  const before = barsOf(prevDays, by);
  // The period before can be a day or a week longer. That part still shows.
  const slots = Array.from({ length: Math.max(now.length, before.length) }, (_, i) => ({
    now: now[i] as Bar | undefined,
    before: before[i] as Bar | undefined,
  }));
  const best = Math.max(0, ...now.map((b) => b.cents));
  const top = scaleTop(Math.max(best, ...before.map((b) => b.cents)) / 100);
  const height = (bar?: Bar) => `${((bar?.cents ?? 0) / 100 / top) * 100}%`;
  const name = (bar: Bar) =>
    by === "month"
      ? monthText(bar.from)
      : bar.from === bar.to
        ? dayText(bar.from)
        : `${shortDay(bar.from)} to ${dayText(bar.to)}`;
  const label = (bar: Bar | undefined, i: number) => {
    if (!bar) return "";
    if (by === "month") return slots.length <= 12 || i % 3 === 0 ? shortMonth(bar.from) : "";
    const every = slots.length <= 7 ? 1 : by === "day" ? 7 : Math.ceil(slots.length / 5);
    return i % every === 0 ? shortDay(bar.from) : "";
  };
  const bestAt = best > 0 ? now.findIndex((b) => b.cents === best) : -1;
  return (
    <>
      {best === 0 && !before.some((b) => b.cents) ? (
        <None>No sales in either period.</None>
      ) : (
        <>
          <div className="dsh-plot">
            <div className="axis" aria-hidden="true">
              {[3, 2, 1, 0].map((n) => (
                <i key={n}>{price((top / 3) * n)}</i>
              ))}
            </div>
            <div className={slots.length > 14 ? "cols many" : "cols"}>
              {slots.map(({ now: bar, before: old }, i) => (
                <button
                  key={i}
                  type="button"
                  className={best > 0 && bar?.cents === best ? "slot now" : "slot"}
                  aria-label={[
                    bar && `${name(bar)}: ${money(bar.cents)}, ${plural(bar.orders, "order")}.`,
                    old && `Before, ${name(old)}: ${money(old.cents)}.`,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <span className="pv" style={{ height: height(old) }} />
                  <span className="cv" style={{ height: height(bar) }}>
                    {i === bestAt && <span className="flag">{money(best)}</span>}
                  </span>
                  <span className="tip">
                    {bar && (
                      <>
                        <b>{money(bar.cents)}</b> {name(bar)}, {plural(bar.orders, "order")}
                        <br />
                      </>
                    )}
                    {old && (
                      <span>
                        {money(old.cents)} {name(old)}
                      </span>
                    )}
                  </span>
                  <span className="lab">{label(bar, i)}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="dsh-key">
            <span className="cv">{periodText(report)}</span>
            <span className="pv">{periodText({ from: report.prevFrom, to: report.prevTo })}</span>
            {best > 0 && <span className="td">Best {by}</span>}
          </div>
        </>
      )}
    </>
  );
}

function WhenPeopleOrder({ hours }: { hours: number[][] }) {
  const most = Math.max(...hours.flat());
  return (
    <section className="dsh-card">
      <Heading icon="calendar" tone="violet">
        When people order
      </Heading>
      {most === 0 ? (
        <None>No orders were placed in this period.</None>
      ) : (
        <>
          <p className="sm mut">Orders placed, in parts of three hours. Darker is busier.</p>
          <table className="rpt-heat">
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr">Day</span>
                </th>
                {hours[0].map((_, part) => (
                  <th key={part} scope="col">
                    <span className="sr">
                      From {reportHour(part * 3)} to {reportHour(part * 3 + 3)}
                    </span>
                    <span aria-hidden="true">
                      {part === 0 ? "12 am" : reportHour(part * 3).replace("noon", "12 pm")}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hours.map((row, d) => (
                <tr key={reportWeekdays[d]}>
                  <th scope="row">
                    <span className="sr">{reportWeekdays[d]}</span>
                    <span aria-hidden="true">{reportWeekdays[d].slice(0, 3)}</span>
                  </th>
                  {row.map((n, part) => (
                    <td key={part}>
                      <i className={`lv${n ? Math.ceil((n / most) * 5) : 0}`}>
                        {n || <span className="sr">0</span>}
                      </i>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}

function Ways({ report: { ways, figures } }: { report: Figures }) {
  return (
    <section className="dsh-card">
      <Heading icon="truck" tone="orange">
        Delivery and pickup
      </Heading>
      {ways.length === 0 ? (
        <None>Nothing was handed over in this period.</None>
      ) : (
        <ul className="rpt-bars">
          {ways.map((w) => (
            <Row
              key={`${w.pickup} ${w.name}`}
              name={w.pickup ? `Pickup at ${w.name}` : "Delivered to customers"}
              note={plural(w.orders, "order")}
              cents={w.salesCents}
              sum={figures.salesCents}
            />
          ))}
        </ul>
      )}
      {figures.deliveryCents > 0 && (
        <p className="sm mut rpt-fees">
          Delivery fees came to <b>{money(figures.deliveryCents)}</b>, on top of sales.
        </p>
      )}
    </section>
  );
}

function Groups({
  title,
  icon,
  tone,
  rows,
  sum,
}: {
  title: string;
  icon: IconName;
  tone: Tone;
  rows: ReportGroup[];
  sum: number;
}) {
  const sold = rows.filter((r) => r.sold > 0);
  return (
    <section className="dsh-card">
      <Heading icon={icon} tone={tone}>
        {title}
      </Heading>
      {sold.length === 0 ? (
        <None>No sales in this period.</None>
      ) : (
        <ul className="rpt-bars">
          {sold.map((r, i) => (
            <Row
              key={`${r.name} ${i}`}
              name={r.name}
              note={`${r.sold} sold`}
              cents={r.salesCents}
              sum={sum}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

/** How many products show before "Show all". */
const FIRST = 10;
const columns = {
  sold: { label: "Sold", value: (p: ReportProduct) => p.sold },
  sales: { label: "Sales", value: (p: ReportProduct) => p.salesCents },
  change: { label: "Change", value: (p: ReportProduct) => change(p.salesCents, p.prevCents) },
  profit: {
    label: "Profit",
    value: (p: ReportProduct) => (p.coveredCents ? p.profitCents : null),
  },
  margin: { label: "Margin", value: margin },
};
type Column = keyof typeof columns;

function Products({ report, profit, paper }: { report: Figures; profit: boolean; paper: boolean }) {
  const [tab, setTab] = useState<"sold" | "none">("sold");
  const [sort, setSort] = useState<{ by: Column; up: boolean }>({ by: "sales", up: false });
  const [all, setAll] = useState(false);

  const sold = report.products.filter((p) => p.sold > 0);
  const { value } = columns[sort.by];
  const sorted = [...sold].sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    // A product without the figure always comes last.
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    return sort.up ? x - y : y - x;
  });
  const rows = all || paper ? sorted : sorted.slice(0, FIRST);
  const shown = (Object.keys(columns) as Column[]).filter(
    (c) => profit || (c !== "profit" && c !== "margin"),
  );

  return (
    <section className="dsh-card rpt-products" id="rpt-products">
      <Heading icon="box" tone="green">
        Products
      </Heading>
      {!paper && (
        <Tabs
          label="Products"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "sold", label: "Sold", count: sold.length },
            { value: "none", label: "Sold nothing", count: report.unsold.length },
          ]}
        />
      )}
      {(paper || tab === "sold") &&
        (sold.length === 0 ? (
          <None>No products were sold in this period.</None>
        ) : (
          <>
            <table className="rpt-table">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  {shown.map((c) => {
                    const on = sort.by === c;
                    return (
                      <th
                        key={c}
                        scope="col"
                        className={c}
                        aria-sort={on ? (sort.up ? "ascending" : "descending") : undefined}
                      >
                        {paper ? (
                          columns[c].label
                        ) : (
                          <button
                            type="button"
                            className={on ? "sorter on" : "sorter"}
                            onClick={() => setSort({ by: c, up: on && !sort.up })}
                          >
                            {columns[c].label}
                            <Icon
                              name={!on ? "sort" : sort.up ? "up" : "downArrow"}
                              size={14}
                              strokeWidth={on ? 2.6 : 1.8}
                            />
                          </button>
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <ProductRow key={p.productId} p={p} profit={profit} paper={paper} />
                ))}
              </tbody>
            </table>
            {!paper && sold.length > FIRST && (
              <button type="button" className="btn sec2 s rpt-all" onClick={() => setAll(!all)}>
                {all ? `Show the first ${FIRST}` : `Show all ${sold.length}`}
              </button>
            )}
          </>
        ))}
      {paper && report.unsold.length > 0 && <h3 className="dsh-h">Sold nothing</h3>}
      {(paper || tab === "none") &&
        (report.unsold.length > 0 ? (
          <>
            <p className="sm mut">In the shop, but nobody received one in this period.</p>
            <ul className="rpt-unsold">
              {report.unsold.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/products/${p.id}`}>{p.name}</Link>
                </li>
              ))}
            </ul>
          </>
        ) : (
          !paper && <None>Every product in the shop sold at least one.</None>
        ))}
    </section>
  );
}

function ProductRow({ p, profit, paper }: { p: ReportProduct; profit: boolean; paper: boolean }) {
  const pct = change(p.salesCents, p.prevCents);
  const earned = margin(p);
  return (
    <tr>
      <th scope="row">
        <Link href={`/admin/products/${p.productId}`}>{p.name}</Link>
        <span className="sm mut">
          {p.category}
          <span className="rpt-qty">, {p.sold} sold</span>
        </span>
      </th>
      <td className="sold">{p.sold}</td>
      <td className="sales">
        <b>{money(p.salesCents)}</b>
      </td>
      <td className="change">
        {pct === null ? (
          <span className="mut">None before</span>
        ) : pct === 0 ? (
          <span className="mut">Same</span>
        ) : (
          <span className={pct > 0 ? "earn up" : "earn dn"}>
            {pct > 0 ? "+" : "−"}
            {Math.abs(pct)}%
          </span>
        )}
      </td>
      {profit && (
        <>
          <td className="profit">
            {p.coveredCents > 0 && (
              <>
                <span className={p.profitCents < 0 ? "earn dn" : undefined}>
                  {money(p.profitCents)}
                </span>
                {p.coveredCents < p.salesCents && (
                  <span className="sm mut">from {money(p.coveredCents)} of sales</span>
                )}
              </>
            )}
            {p.needsCost && !paper ? (
              <Link className="link sm no-print" href={`/admin/products/${p.productId}#cost`}>
                Add a cost price
              </Link>
            ) : (
              p.coveredCents === 0 && (
                <span className="sm mut">
                  {p.needsCost ? "No cost price" : "Ordered before it had a cost"}
                </span>
              )
            )}
          </td>
          <td className="margin">
            {earned !== null && (
              <span className={earned < 0 ? "earn dn" : undefined}>
                {earned < 0 && "−"}
                {Math.abs(Math.round(earned * 100))}%
              </span>
            )}
          </td>
        </>
      )}
    </tr>
  );
}

const partNames = [
  { key: "summary", name: "Summary", what: "The story and the main figures" },
  { key: "sales", name: "Sales", what: "Chart, busy times, categories and brands" },
  { key: "products", name: "Products", what: "Those that sold, and those that didn’t" },
  { key: "customers", name: "Customers", what: "How many are new or came back" },
  { key: "places", name: "Places", what: "Regions, districts and pickups" },
  { key: "money", name: "Money", what: "What came in, went back or is still open" },
  { key: "work", name: "Operations", what: "Order times and cancelled orders" },
] as const;

function DownloadDialog({
  report,
  onPrint,
  onClose,
}: {
  report: Figures;
  onPrint: (parts: Parts) => void;
  onClose: () => void;
}) {
  const [parts, setParts] = useState<Parts>({
    summary: true,
    sales: true,
    products: true,
    profit: false,
    customers: true,
    names: false,
    places: true,
    money: true,
    work: true,
  });
  const chosen = partNames.filter((p) => parts[p.key]).length;
  // Profit isn't in the sales part.
  const canAddProfit = parts.summary || parts.products;
  const canAddNames = parts.customers || parts.work;
  const wanted = {
    ...parts,
    profit: parts.profit && canAddProfit,
    names: parts.names && canAddNames,
  };
  const tick = (key: keyof Parts, name: string, what: string, disabled = false) => (
    <label key={key} className="rpt-tick">
      <input
        type="checkbox"
        checked={wanted[key]}
        disabled={disabled}
        onChange={(e) => setParts({ ...parts, [key]: e.target.checked })}
      />
      <span>
        <b>{name}</b>
        <span className="sm mut">{what}</span>
      </span>
    </label>
  );
  return (
    <Overlay label="Download the report" className="dlg" onClose={onClose}>
      <div className="row between">
        <h2 className="h2">Download</h2>
        <button type="button" className="ib" aria-label="Close" onClick={onClose}>
          <Icon name="x" />
        </button>
      </div>
      <p className="mut" style={{ margin: "4px 0 14px" }}>
        {periodText(report)}. Choose what goes in.
      </p>
      <div className="rpt-parts">{partNames.map((p) => tick(p.key, p.name, p.what))}</div>
      <div className="rpt-private">
        {tick(
          "profit",
          "Include cost and profit",
          "Leave this off when you share it outside your team",
          !canAddProfit,
        )}
        {tick(
          "names",
          "Include names and phone numbers",
          "Your best customers, the ones to message, and your team",
          !canAddNames,
        )}
      </div>
      <div className="rpt-get">
        <button
          type="button"
          className="btn pri"
          disabled={!chosen}
          onClick={() => onPrint(wanted)}
        >
          <Icon name="file" size={18} />
          PDF
        </button>
        <button
          type="button"
          className="btn sec2"
          disabled={!chosen}
          onClick={() => {
            downloadCsv(`fonex-report-${report.from}-to-${report.to}`, csvRows(report, wanted));
            onClose();
          }}
        >
          <Icon name="grid" size={18} />
          Spreadsheet
        </button>
      </div>
      <p className="sm mut" style={{ marginTop: 12 }}>
        {chosen
          ? "For a PDF, choose “Save as PDF” in the window that opens."
          : "Tick at least one part."}
      </p>
    </Overlay>
  );
}

/** Money is in plain dollars, so a spreadsheet can add it up. */
function csvRows(report: Figures, parts: Parts) {
  const { figures } = report;
  const rows: (string | number)[][] = [
    ["Fonex Supply report", periodText(report)],
    ["Compared with", periodText({ from: report.prevFrom, to: report.prevTo })],
    ["All amounts are in US dollars"],
  ];
  const known = (r: { coveredCents: number }, cents: number) => (r.coveredCents ? cents / 100 : "");
  if (parts.summary) {
    rows.push(
      [],
      ["Summary", "This period", "Period before"],
      ["Sales", figures.salesCents / 100, figures.prevSalesCents / 100],
      ["Orders delivered", figures.delivered, figures.prevDelivered],
      ["Delivery fees", figures.deliveryCents / 100],
    );
    if (parts.profit)
      rows.push(
        ["Gross profit", known(figures, figures.profitCents)],
        ["Sales with a known cost", figures.coveredCents / 100],
      );
  }
  if (parts.sales) {
    const groups = (name: string, list: ReportGroup[]) =>
      rows.push(
        [],
        [name, "Sold", "Sales", "Sales before"],
        ...list.map((g) => [g.name, g.sold, g.salesCents / 100, g.prevCents / 100]),
      );
    rows.push(
      [],
      ["Day", "Orders", "Sales"],
      ...report.days.map((d) => [d.day, d.orders, d.salesCents / 100]),
    );
    groups("Category", report.categories);
    groups("Brand", report.brands);
    rows.push(
      [],
      ["Delivery and pickup", "Orders", "Sales"],
      ...report.ways.map((w) => [
        w.pickup ? `Pickup at ${w.name}` : "Delivered to customers",
        w.orders,
        w.salesCents / 100,
      ]),
      [],
      [
        "Orders placed",
        ...report.hours[0].map((_, i) => `${reportHour(i * 3)} to ${reportHour(i * 3 + 3)}`),
      ],
      ...report.hours.map((row, d) => [reportWeekdays[d], ...row]),
    );
  }
  if (parts.customers) {
    const { fresh, back, freshCents, backCents, before, top, quiet } = report.customers;
    rows.push(
      [],
      ["Customers", "This period", "Sales"],
      ["New", fresh, freshCents / 100],
      ["Came back", back, backCents / 100],
      ["In the period before", before],
    );
    if (parts.names)
      rows.push(
        [],
        ["Best customers", "Phone", "Orders", "Sales", "New"],
        ...top.map((p) => [
          p.name,
          phoneText(p.phone),
          p.orders,
          p.salesCents / 100,
          p.fresh ? "Yes" : "No",
        ]),
        [],
        [
          "Worth a message, today",
          "Phone",
          "Orders in all",
          "Sales in all",
          "Last bought",
          "Days ago",
        ],
        ...quiet.top.map((p) => [
          p.name,
          phoneText(p.phone),
          p.orders,
          p.salesCents / 100,
          p.lastItem,
          p.days,
        ]),
      );
  }
  if (parts.places) {
    rows.push(
      [],
      ["Region", "District", "Orders", "Cancelled", "Sales", "Sales before", "Delivery fees"],
      ...report.regions.flatMap((r) =>
        r.districts.map((d) => [
          r.name,
          d.name,
          d.orders,
          d.cancelled,
          d.salesCents / 100,
          d.prevCents / 100,
          d.deliveryCents / 100,
        ]),
      ),
      [],
      ["Pickup at", "Orders", "Sales"],
      ...report.ways.filter((w) => w.pickup).map((w) => [w.name, w.orders, w.salesCents / 100]),
    );
  }
  if (parts.money) {
    const { inCents, prevInCents, refundCents, refunds, accounts, ...open } = report.money;
    rows.push(
      [],
      ["Money", "This period", "Period before"],
      ["Received", inCents / 100, prevInCents / 100],
      ["Sent back", refundCents / 100],
      ["Refunds", refunds],
      [],
      ["Received by", "Number", "Payments", "Amount"],
      ...accounts.map((a) => [accountName(a), accountOf(a), a.payments, a.cents / 100]),
      [],
      ["Still open today", "Orders", "Amount"],
      ["Payments to check", open.toCheck.count, open.toCheck.cents / 100],
      ["Refunds to send", open.toRefund.count, open.toRefund.cents / 100],
      ["Paid, not handed over yet", open.notSent.count, open.notSent.cents / 100],
    );
  }
  if (parts.work) {
    const { speed, prevSpeed, cancelled, messages, missedCalls, team } = report.work;
    const rounded = (minutes: number | null) => (minutes === null ? "" : Math.round(minutes));
    rows.push(
      [],
      ["Usual time in minutes", "This period", "Period before"],
      ...speedSteps.map((s) => [s.name, rounded(speed[s.key]), rounded(prevSpeed[s.key])]),
      [],
      ["Cancelled", "Orders", "Worth"],
      ...cancelled.reasons.map((r) => [r.reason, r.count, r.cents / 100]),
      ["All", cancelled.count, cancelled.cents / 100],
      [],
      ["Messages received", messages.received],
      ["Messages answered", messages.answered],
      ["Usual minutes to answer", rounded(messages.minutes)],
      ["Calls nobody answered", missedCalls],
    );
    if (parts.names)
      rows.push(
        [],
        ["Team", ...teamParts.map((p) => p.name)],
        ...team.map((t) => [t.name, ...teamParts.map((p) => t[p.key])]),
      );
  }
  if (parts.products) {
    rows.push(
      [],
      [
        "Product",
        "Category",
        "Brand",
        "Sold",
        "Sales",
        "Sales before",
        ...(parts.profit ? ["Sales with a known cost", "Cost", "Profit"] : []),
      ],
      ...report.products.map((p) => [
        p.name,
        p.category,
        p.brand ?? "",
        p.sold,
        p.salesCents / 100,
        p.prevCents / 100,
        ...(parts.profit
          ? [
              p.coveredCents / 100,
              known(p, p.coveredCents - p.profitCents),
              known(p, p.profitCents),
            ]
          : []),
      ]),
    );
    if (report.unsold.length)
      rows.push([], ["Sold nothing"], ...report.unsold.map((p) => [p.name]));
  }
  return rows;
}
