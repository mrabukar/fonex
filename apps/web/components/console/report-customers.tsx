import { useState } from "react";
import Link from "next/link";
import { QUIET_DAYS, type Report } from "@fonex/shared";
import { whatsAppLink } from "@/lib/branches";
import { plural } from "@/lib/format";
import { phoneText } from "@/lib/orders";
import { Change, Heading, money, None, share } from "./report-parts";

/** How many people show before "Show all". */
const FIRST = 5;
const ordersOf = (phone: string) => `/admin/orders?q=${encodeURIComponent(phone)}`;

export function Customers({
  report,
  names,
  paper,
}: {
  report: Report;
  /** Off for a download that is shared outside the team. */
  names: boolean;
  paper: boolean;
}) {
  return (
    <>
      <div className={names ? "rpt-two" : "rpt-two one"}>
        <NewAndBack customers={report.customers} />
        {names && <Best top={report.customers.top} paper={paper} />}
      </div>
      {names && <Quiet quiet={report.customers.quiet} paper={paper} />}
    </>
  );
}

function ShowAll({
  all,
  count,
  onChange,
}: {
  all: boolean;
  count: number;
  onChange: (all: boolean) => void;
}) {
  return (
    <button type="button" className="btn sec2 s rpt-all" onClick={() => onChange(!all)}>
      {all ? `Show the first ${FIRST}` : `Show all ${count}`}
    </button>
  );
}

function NewAndBack({ customers }: { customers: Report["customers"] }) {
  const { fresh, back, freshCents, backCents, before } = customers;
  const all = fresh + back;
  const sum = freshCents + backCents;
  const rows = [
    { kind: "back", name: "Came back", people: back, cents: backCents },
    { kind: "new", name: "New", people: fresh, cents: freshCents },
  ];
  return (
    <section className="dsh-card">
      <Heading icon="people" tone="violet">
        New and returning
      </Heading>
      {all === 0 ? (
        <None>Nobody received an order in this period.</None>
      ) : (
        <>
          <p className="rpt-big">
            <b>{plural(all, "customer")}</b>
            <span className="sm mut">
              <Change now={all} before={before} />
            </span>
          </p>
          <div className="rpt-split" aria-hidden="true">
            {rows.map(
              (r) =>
                r.people > 0 && (
                  <i key={r.kind} className={r.kind} style={{ flexGrow: r.people }} />
                ),
            )}
          </div>
          <ul className="rpt-mix">
            {rows.map((r) => (
              <li key={r.kind}>
                <i className={r.kind} />
                <span className="grow">
                  <b>
                    {r.people} {r.name.toLowerCase()}
                  </b>
                  <span className="sm mut">{share(r.people, all)}% of customers</span>
                </span>
                <span className="amt">
                  <b>{money(r.cents)}</b>
                  <span className="sm mut">{share(r.cents, sum)}% of sales</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Best({ top, paper }: { top: Report["customers"]["top"]; paper: boolean }) {
  const [all, setAll] = useState(false);
  const shown = all || paper ? top : top.slice(0, FIRST);
  return (
    <section className="dsh-card">
      <Heading icon="star" tone="green">
        Best customers
      </Heading>
      {top.length === 0 ? (
        <None>They show here when orders are delivered or picked up.</None>
      ) : (
        <ol className="dsh-list">
          {shown.map((p) => (
            <li key={p.phone}>
              <span className="grow">
                <Link href={ordersOf(p.phone)} className="nm2">
                  {p.name}
                </Link>
                <span className="sm mut">
                  {phoneText(p.phone)}, {plural(p.orders, "order")}
                  {p.fresh && ", new"}
                </span>
              </span>
              <b>{money(p.salesCents)}</b>
            </li>
          ))}
        </ol>
      )}
      {!paper && top.length > FIRST && <ShowAll all={all} count={top.length} onChange={setAll} />}
    </section>
  );
}

/** Opens a chat that the team can still change before sending. */
const hello = (name: string, item: string) =>
  `Hi ${name.split(/\s+/)[0]}, this is Fonex. ${item ? `We hope your ${item} is working well.` : "Thank you for shopping with us."} Is there anything you need? We’re happy to help.`;

function Quiet({ quiet, paper }: { quiet: Report["customers"]["quiet"]; paper: boolean }) {
  const [all, setAll] = useState(false);
  const { count, top } = quiet;
  const shown = all || paper ? top : top.slice(0, FIRST);
  return (
    <section className="dsh-card rpt-quiet">
      <Heading icon="heart" tone="red">
        Worth a message
      </Heading>
      <p className="sm mut">
        They bought twice or more, but have not ordered in the last {QUIET_DAYS} days. This list is
        as it is today.
        {count > top.length && ` These are the ${top.length} who spent the most, out of ${count}.`}
      </p>
      {count === 0 ? (
        <None>Nobody right now. A customer shows here when they go quiet.</None>
      ) : (
        <>
          <ul className="dsh-list">
            {shown.map((p) => (
              <li key={p.phone}>
                <span className="grow">
                  <Link href={ordersOf(p.phone)} className="nm2">
                    {p.name}
                  </Link>
                  <span className="sm mut">
                    {paper && `${phoneText(p.phone)}. `}
                    {plural(p.orders, "order")}, {money(p.salesCents)} in all.{" "}
                    {p.lastItem ? `Last bought ${p.lastItem}` : "Last order"}, {p.days} days ago.
                  </span>
                </span>
                <a
                  className="btn sec2 s no-print"
                  href={whatsAppLink(p.phone, hello(p.name, p.lastItem))}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Message ${p.name} on WhatsApp`}
                >
                  WhatsApp
                </a>
              </li>
            ))}
          </ul>
          {!paper && top.length > FIRST && (
            <ShowAll all={all} count={top.length} onChange={setAll} />
          )}
        </>
      )}
    </section>
  );
}
