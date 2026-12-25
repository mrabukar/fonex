"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { useDismiss } from "@/components/fx/use-dismiss";
import { date, dateTime, plural, price, weekday } from "@/lib/format";
import { useHydrated } from "@/lib/mock/create-store";
import { bestSellers, salesDays } from "@/lib/mock/sales";
import { lowestPrice, orderTitle, useEnquiries, useOrders, useProducts } from "@/lib/mock/stores";
import type { OrderStage } from "@/lib/mock/types";
import { SearchBox } from "./search-box";

export function Dashboard() {
  const hydrated = useHydrated();
  const orders = useOrders();
  const enquiries = useEnquiries();
  const products = useProducts();
  const [month, setMonth] = useState(false);

  const at = (stage: OrderStage) => orders.filter((o) => o.stage === stage);
  const waiting = enquiries.filter((e) => !e.answered);
  const toConfirm = at("to_confirm");
  const now = hydrated ? new Date().toISOString() : "";

  const noPrice = products.filter((p) => !p.priceOnRequest && lowestPrice(p) === null);
  const missing = products.filter(
    (p) => p.categoryId === "phones" && p.specs.some((s) => !s.value),
  );
  const low = products.filter((p) => p.stock === "limited" || p.stock === "out_of_stock");

  return (
    <>
      <div className="ahd">
        <div>
          <h1 className="h1">Dashboard</h1>
          <p className="mut" style={{ marginTop: 6, minHeight: 23 }}>
            {now && `${weekday(now, "long")}, ${date(now)}`}
          </p>
        </div>
        <Finder />
      </div>
      <div className="flow">
        <Count
          href="/admin/orders?stage=to_confirm"
          value={toConfirm.length}
          label="Orders to confirm"
        />
        <Count href="/admin/orders?stage=ready" value={at("ready").length} label="Ready to send" />
        <Count
          href="/admin/orders?stage=with_driver"
          value={at("with_driver").length}
          label="With the driver"
        />
        <Count href="/admin/enquiries" value={waiting.length} label="Enquiries to answer" />
      </div>

      <div className="acol dtop">
        <SalesChart month={month} onMonth={setMonth} />
        <section className="ablk">
          <div className="row between">
            <h2 className="h2">Best sellers</h2>
            <span className="sm mut">{month ? "Last 30 days" : "Last 7 days"}</span>
          </div>
          {[...bestSellers]
            .sort((a, b) => (month ? b.month - a.month : b.week - a.week))
            .map((b) => {
              const p = products.find((x) => x.id === b.productId);
              if (!p) return null;
              return (
                <div
                  className="ar"
                  key={p.id}
                  style={{
                    gridTemplateColumns: "44px minmax(0,1fr) auto",
                    gap: 14,
                    padding: "9px 0",
                  }}
                >
                  <span
                    className="t"
                    style={{ background: p.colours[0].tile, width: 44, height: 44 }}
                  >
                    <Pic src={p.colours[0].image} />
                  </span>
                  <Link href={`/admin/products/${p.id}`} className="nm">
                    {p.name}
                  </Link>
                  <span className="sm mut">{month ? b.month : b.week} sold</span>
                </div>
              );
            })}
        </section>
      </div>

      <div className="acol">
        <div>
          <section className="ablk">
            <div className="row between">
              <h2 className="h2">Call to confirm</h2>
              <Link href="/admin/orders" className="link sm">
                All orders
              </Link>
            </div>
            {toConfirm.length === 0 && <p className="mut">Every order is confirmed.</p>}
            {toConfirm.slice(0, 4).map((o) => (
              <div
                className="ar"
                key={o.id}
                style={{ gridTemplateColumns: "52px minmax(0,1fr) auto" }}
              >
                <span className="t" style={{ background: o.items[0].tile }}>
                  <Pic src={o.items[0].image} />
                </span>
                <div>
                  <Link href={`/admin/orders/${o.id}`} className="nm">
                    {orderTitle(o)}
                  </Link>
                  <p className="sm mut">
                    {o.id}, {dateTime(o.placedAt)}
                  </p>
                </div>
                <a
                  href={`tel:${o.customer.phone.replace(/[^\d+]/g, "")}`}
                  className="btn sec2 s"
                  aria-label={`Call ${o.customer.name}`}
                >
                  <Icon name="call" size={17} />
                  Call
                </a>
              </div>
            ))}
          </section>
          <section className="ablk">
            <div className="row between">
              <h2 className="h2">Waiting for an answer</h2>
              <Link href="/admin/enquiries" className="link sm">
                All enquiries
              </Link>
            </div>
            {waiting.length === 0 && <p className="mut">Everyone has an answer.</p>}
            {waiting.slice(0, 4).map((e) => {
              const p = products.find((x) => x.id === e.productId);
              return (
                <div
                  className="ar"
                  key={e.id}
                  style={{ gridTemplateColumns: "52px minmax(0,1fr) auto" }}
                >
                  <span className="t" style={{ background: p?.colours[0].tile ?? "#EEF1FB" }}>
                    <Pic src={p?.colours[0].image ?? "/shop/logo.webp"} />
                  </span>
                  <div>
                    <Link href={`/admin/enquiries?open=${e.id}`} className="nm">
                      {p?.name ?? e.topic}
                    </Link>
                    <p className="sm mut">{e.name}</p>
                  </div>
                  <Link href={`/admin/enquiries?open=${e.id}`} className="btn sec2 s">
                    Answer
                  </Link>
                </div>
              );
            })}
          </section>
        </div>
        <aside>
          <section className="ablk">
            <h2 className="h2" style={{ marginBottom: 12 }}>
              Finish the shop
            </h2>
            {noPrice.length + missing.length + low.length === 0 && (
              <p className="mut">Nothing left to fix.</p>
            )}
            <ul>
              {noPrice.length > 0 && (
                <Todo
                  href="/admin/products?filter=no_price"
                  action={noPrice.length === 1 ? "Add the price" : "Add prices"}
                >
                  <b>{plural(noPrice.length, "product")}</b> {noPrice.length === 1 ? "has" : "have"}{" "}
                  no price
                </Todo>
              )}
              {missing.length > 0 && (
                <Todo href={`/admin/products/${missing[0].id}`} action="Add details">
                  <b>{plural(missing.length, "phone")}</b> {missing.length === 1 ? "is" : "are"}{" "}
                  missing specifications
                </Todo>
              )}
              {low.slice(0, 3).map((p) => (
                <Todo key={p.id} href="/admin/products?filter=low" action="Check stock">
                  <b>{p.name}</b> {p.stock === "limited" ? "is running low" : "is out of stock"}
                </Todo>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}

function Count({ href, value, label }: { href: string; value: number; label: string }) {
  return (
    <Link href={href}>
      <b>{value}</b>
      <span className="mut">{label}</span>
    </Link>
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
    <li className="ar" style={{ gridTemplateColumns: "minmax(0,1fr) auto" }}>
      <span>{children}</span>
      <Link href={href} className="link sm">
        {action}
      </Link>
    </li>
  );
}

/** Rounds the top of the scale up to something that splits into three even steps. */
function scaleTop(highest: number) {
  const step = 10 ** Math.floor(Math.log10(highest / 3)) / 2;
  return Math.ceil(highest / 3 / step) * step * 3;
}

function SalesChart({ month, onMonth }: { month: boolean; onMonth: (month: boolean) => void }) {
  const days = month ? salesDays : salesDays.slice(-7);
  const taken = days.reduce((sum, d) => sum + d.taken, 0);
  const orders = days.reduce((sum, d) => sum + d.orders, 0);
  const top = scaleTop(Math.max(...days.map((d) => d.taken)));

  return (
    <section className="ablk">
      <div className="row between">
        <h2 className="h2">Sales</h2>
        <div className="seg2" role="group" aria-label="Period">
          <button
            type="button"
            className={month ? undefined : "on"}
            aria-pressed={!month}
            onClick={() => onMonth(false)}
          >
            7 days
          </button>
          <button
            type="button"
            className={month ? "on" : undefined}
            aria-pressed={month}
            onClick={() => onMonth(true)}
          >
            30 days
          </button>
        </div>
      </div>
      <div className="row" style={{ gap: 32, margin: "8px 0 18px", alignItems: "flex-end" }}>
        <div>
          <p className="sm mut">Taken</p>
          <p className="disp" style={{ fontSize: 30 }}>
            {price(taken)}
          </p>
        </div>
        <div>
          <p className="sm mut">Orders</p>
          <p className="disp" style={{ fontSize: 30 }}>
            {orders}
          </p>
        </div>
        <span className="ph sm" style={{ marginLeft: "auto" }}>
          Sample figures
        </span>
      </div>
      <div className="plot">
        <div className="axis" aria-hidden="true">
          {[3, 2, 1, 0].map((n) => (
            <i key={n}>{price((top / 3) * n)}</i>
          ))}
        </div>
        <div className={month ? "bars many" : "bars"}>
          {days.map((d, i) => (
            <button
              key={d.date}
              type="button"
              className="bar"
              aria-label={`${date(d.date)}: ${price(d.taken)}, ${plural(d.orders, "order")}`}
            >
              <span className="col" style={{ height: `${(d.taken / top) * 100}%` }} />
              <span className="tip">
                <b>{price(d.taken)}</b> {date(d.date)}, {plural(d.orders, "order")}
              </span>
              <span className="lab">
                {month ? (i % 7 === 0 ? date(d.date).replace(/ \d{4}$/, "") : "") : weekday(d.date)}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function Finder() {
  const [q, setQ] = useState("");
  const orders = useOrders();
  const products = useProducts();
  const ref = useDismiss<HTMLDivElement>(q !== "", () => setQ(""));
  const text = q.trim().toLowerCase();
  const results = text
    ? [
        ...orders
          .filter((o) =>
            `${o.id} ${o.customer.name} ${o.customer.phone}`.toLowerCase().includes(text),
          )
          .map((o) => ({ href: `/admin/orders/${o.id}`, title: o.id, note: o.customer.name })),
        ...products
          .filter((p) => p.name.toLowerCase().includes(text))
          .map((p) => ({ href: `/admin/products/${p.id}`, title: p.name, note: "Product" })),
      ].slice(0, 6)
    : [];

  return (
    <div className="finder no-m" ref={ref}>
      <SearchBox
        label="Find an order, product or customer"
        value={q}
        onChange={setQ}
        minWidth={320}
      />
      {text && (
        <div className="pop">
          {results.length === 0 && <p className="sm mut">Nothing found.</p>}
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
