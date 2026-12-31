import Link from "next/link";
import { methodName, type Report, type ReportSum } from "@fonex/shared";
import { plural } from "@/lib/format";
import { phoneText } from "@/lib/orders";
import { Change, Heading, money, None, Row } from "./report-parts";

type Account = Report["money"]["accounts"][number];

export const accountName = ({ method }: Pick<Account, "method">) =>
  method === "on_delivery" ? "On delivery or pickup" : methodName(method);
/** The number, and whose it is. */
export const accountOf = ({ method, receiver, owners }: Account) => {
  if (method === "on_delivery") return "";
  if (method === "card") return "Through Stripe";
  if (!receiver) return "Number not saved";
  return `${phoneText(receiver)}, ${owners.length ? owners.join(" and ") : "an older number"}`;
};

export function Money({ report, paper }: { report: Report; paper: boolean }) {
  const { money: m } = report;
  return (
    <>
      <div className="rpt-two">
        <InAndOut money={m} />
        <StillOpen money={m} paper={paper} />
      </div>
      <section className="dsh-card rpt-places rpt-wide">
        <Heading icon="phone" tone="violet">
          What each number received
        </Heading>
        {m.accounts.length === 0 ? (
          <None>No money came in during this period.</None>
        ) : (
          <>
            <p className="sm mut">
              Compare each total with the messages on that phone. Refunds are not taken off here.
            </p>
            <ul className="rpt-bars">
              {m.accounts.map((a) => (
                <Row
                  key={`${a.method} ${a.receiver}`}
                  name={accountName(a)}
                  note={[accountOf(a), plural(a.payments, "payment")].filter(Boolean).join(", ")}
                  cents={a.cents}
                  sum={m.inCents}
                />
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
}

function InAndOut({ money: m }: { money: Report["money"] }) {
  return (
    <section className="dsh-card">
      <Heading icon="wallet" tone="green">
        Money in and out
      </Heading>
      <p className="rpt-big">
        <b>{money(m.inCents - m.refundCents)}</b>
        <span className="sm mut">kept after refunds</span>
      </p>
      <ul className="dsh-list">
        <li>
          <span className="grow">
            <b>Received from customers</b>
            <span className="sm mut">
              <Change now={m.inCents} before={m.prevInCents} />
            </span>
          </span>
          <b>{money(m.inCents)}</b>
        </li>
        <li>
          <span className="grow">
            <b>Sent back</b>
            <span className="sm mut">{plural(m.refunds, "refund")}</span>
          </span>
          <b>{money(-m.refundCents)}</b>
        </li>
      </ul>
    </section>
  );
}

function StillOpen({ money: m, paper }: { money: Report["money"]; paper: boolean }) {
  const rows: { name: string; what: string; sum: ReportSum; href?: string }[] = [
    {
      name: `${plural(m.toCheck.count, "payment")} to check`,
      what: "The customer says it was sent",
      sum: m.toCheck,
      href: "/admin/orders?pay=checking",
    },
    {
      name: `${plural(m.toRefund.count, "refund")} to send`,
      what: "Cancelled after the customer paid",
      sum: m.toRefund,
      href: "/admin/orders?pay=refund_due",
    },
    {
      name: `${plural(m.notSent.count, "paid order")} not handed over yet`,
      what: "Money you hold until the customer has the order",
      sum: m.notSent,
    },
  ].filter((r) => r.sum.count > 0);
  return (
    <section className="dsh-card">
      <Heading icon="bell" tone="orange">
        Still open today
      </Heading>
      {rows.length === 0 ? (
        <None>Nothing is waiting. Every payment and refund is done.</None>
      ) : (
        <ul className="dsh-list">
          {rows.map((r) => (
            <li key={r.what}>
              <span className="grow">
                {paper || !r.href ? (
                  <b>{r.name}</b>
                ) : (
                  <Link href={r.href} className="nm2">
                    {r.name}
                  </Link>
                )}
                <span className="sm mut">{r.what}</span>
              </span>
              <b>{money(r.sum.cents)}</b>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
