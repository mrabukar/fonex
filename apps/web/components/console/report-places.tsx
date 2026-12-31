import { useState } from "react";
import type { Report, ReportPlace } from "@fonex/shared";
import { plural } from "@/lib/format";
import { CustomerMap } from "./customer-map";
import { Heading, money, None, Row } from "./report-parts";

const noteOf = (p: ReportPlace) =>
  [
    plural(p.orders, "order"),
    p.cancelled > 0 && `${p.cancelled} cancelled`,
    p.deliveryCents > 0 && `${money(p.deliveryCents)} delivery fees`,
  ]
    .filter(Boolean)
    .join(", ");

export function Places({ report, paper }: { report: Report; paper: boolean }) {
  const { regions, ways, figures } = report;
  const [open, setOpen] = useState("");
  const region = regions.find((r) => r.name === open) ?? regions[0];
  const pickups = ways.filter((w) => w.pickup);
  return (
    <div className="rpt-places">
      <section className="dsh-card rpt-regions">
        <Heading icon="pin" tone="blue">
          Where the sales went
        </Heading>
        {regions.length === 0 ? (
          <None>No delivery orders were finished in this period.</None>
        ) : (
          <div className={paper ? undefined : "rpt-where"}>
            {!paper && (
              <CustomerMap
                regions={regions.filter((r) => r.orders > 0)}
                open={region.name}
                onOpen={setOpen}
              />
            )}
            <div>
              {!paper && <p className="sm mut">Choose a region to see its districts.</p>}
              <ul className="rpt-bars">
                {regions.map((r) => (
                  <Row
                    key={r.name}
                    name={r.name}
                    note={noteOf(r)}
                    cents={r.salesCents}
                    sum={figures.salesCents}
                    open={r.name === region.name}
                    onOpen={paper ? undefined : () => setOpen(r.name)}
                  />
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>
      <div className="rpt-two">
        {(paper ? regions : regions.length ? [region] : []).map((r) => (
          <section key={r.name} className="dsh-card">
            <Heading icon="list" tone="violet">
              Districts in {r.name}
            </Heading>
            <ul className="rpt-bars" aria-live="polite">
              {r.districts.map((d) => (
                <Row
                  key={d.name}
                  name={d.name}
                  note={noteOf(d)}
                  cents={d.salesCents}
                  sum={r.salesCents}
                />
              ))}
            </ul>
          </section>
        ))}
        <section className="dsh-card">
          <Heading icon="store" tone="orange">
            Pickups by branch
          </Heading>
          {pickups.length === 0 ? (
            <None>Nobody picked up an order in this period.</None>
          ) : (
            <ul className="rpt-bars">
              {pickups.map((w) => (
                <Row
                  key={w.name}
                  name={w.name}
                  note={plural(w.orders, "order")}
                  cents={w.salesCents}
                  sum={figures.salesCents}
                />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
