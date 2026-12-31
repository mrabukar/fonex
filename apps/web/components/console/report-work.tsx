import type { Report } from "@fonex/shared";
import { plural } from "@/lib/format";
import { duration } from "./dashboard";
import { Heading, money, None } from "./report-parts";

type Work = Report["work"];

export const speedSteps = [
  { key: "toConfirm", name: "Order to confirmed" },
  { key: "toSend", name: "Confirmed to sent" },
  { key: "onRoad", name: "Sent to delivered" },
  { key: "total", name: "The whole order" },
] as const;

export function Operations({
  work,
  delivered,
  names,
}: {
  work: Work;
  delivered: number;
  /** Off for a download that is shared outside the team. */
  names: boolean;
}) {
  return (
    <>
      <Speed work={work} />
      <div className="rpt-two">
        <Cancelled cancelled={work.cancelled} delivered={delivered} />
        <Contact work={work} />
      </div>
      {names && <Team team={work.team} />}
    </>
  );
}

function Speed({ work: { speed, prevSpeed } }: { work: Work }) {
  return (
    <section className="dsh-card rpt-wide">
      <Heading icon="truck" tone="blue">
        How long an order takes
      </Heading>
      {speed.total === null ? (
        <None>Nothing was handed over in this period.</None>
      ) : (
        <>
          <p className="sm mut">
            The usual time: half of the orders were faster, and half were slower.
          </p>
          <dl className="rpt-speed">
            {speedSteps.map(({ key, name }) => (
              <div key={key}>
                <dt>{name}</dt>
                <dd>
                  <b>{duration(speed[key])}</b>
                  <Faster now={speed[key]} before={prevSpeed[key]} />
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </section>
  );
}

function Faster({ now, before }: { now: number | null; before: number | null }) {
  if (now === null) return <span className="sm mut">No order took this step</span>;
  if (before === null) return <span className="sm mut">Nothing to compare with</span>;
  const less = before - now;
  // A few minutes on a long step is no real difference.
  if (Math.abs(less) < Math.max(1, before * 0.05))
    return <span className="sm mut">About the same</span>;
  return (
    <span className={less > 0 ? "rpt-up" : "rpt-dn"}>
      {duration(Math.abs(less))} {less > 0 ? "faster" : "slower"}
    </span>
  );
}

function Cancelled({ cancelled, delivered }: { cancelled: Work["cancelled"]; delivered: number }) {
  const { count, cents, reasons } = cancelled;
  return (
    <section className="dsh-card">
      <Heading icon="x" tone="red">
        Why orders were cancelled
      </Heading>
      {count === 0 ? (
        <None>No orders were cancelled in this period.</None>
      ) : (
        <>
          <p className="rpt-big">
            <b>{count}</b>
            <span className="sm mut">
              of {plural(count + delivered, "finished order")}, worth {money(cents)}
            </span>
          </p>
          <ul className="rpt-bars">
            {reasons.map((r) => (
              <li key={r.reason}>
                <b>{r.reason}</b>
                <span className="amt">
                  <b>{r.count}</b>
                </span>
                <span className="dsh-meter">
                  <i style={{ width: `${(r.count / count) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Contact({ work: { messages, missedCalls } }: { work: Work }) {
  const { received, answered, minutes } = messages;
  return (
    <section className="dsh-card">
      <Heading icon="mail" tone="green">
        Messages and calls
      </Heading>
      <ul className="dsh-list">
        <li>
          <span className="grow">
            <b>Messages answered</b>
            <span className="sm mut">
              {received ? "Of the messages that came in" : "No messages came in"}
            </span>
          </span>
          <b>{received ? `${answered} of ${received}` : "–"}</b>
        </li>
        <li>
          <span className="grow">
            <b>Usual time to answer</b>
            <span className="sm mut">From the message to “answered”</span>
          </span>
          <b>{duration(minutes)}</b>
        </li>
        <li>
          <span className="grow">
            <b>Calls nobody answered</b>
            <span className="sm mut">When your team called to confirm an order</span>
          </span>
          <b>{missedCalls}</b>
        </li>
      </ul>
    </section>
  );
}

export const teamParts = [
  { key: "confirmed", name: "Orders confirmed" },
  { key: "handedOver", name: "Handed over" },
  { key: "payments", name: "Payments found" },
  { key: "messages", name: "Messages answered" },
  { key: "calls", name: "Missed calls" },
  { key: "cancelled", name: "Cancelled" },
] as const;

function Team({ team }: { team: Work["team"] }) {
  return (
    <section className="dsh-card rpt-wide">
      <Heading icon="people" tone="violet">
        Who did the work
      </Heading>
      {team.length === 0 ? (
        <None>Nobody in the team worked on an order or a message in this period.</None>
      ) : (
        <>
          <p className="sm mut">
            In order of name. It only counts what was saved here, so it doesn’t show who worked
            hardest.
          </p>
          <table className="rpt-table rpt-team">
            <thead>
              <tr>
                <th scope="col">Name</th>
                {teamParts.map((p) => (
                  <th key={p.key} scope="col">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {team.map((t, i) => (
                <tr key={i}>
                  <th scope="row">
                    <b>{t.name}</b>
                  </th>
                  {teamParts.map((p) => (
                    <td key={p.key} data-name={p.name} className={t[p.key] ? undefined : "none"}>
                      {t[p.key]}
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
