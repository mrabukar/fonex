"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ShopProduct, ShopStock } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { Orbit } from "@/components/fx/orbit";
import { Overlay } from "@/components/fx/overlay";
import { LoadFailed } from "@/components/shop/load-failed";
import { ProductCard } from "@/components/shop/product-card";
import { useShop } from "@/components/shop/shop-data";
import { cheapest, isAt, stockText } from "@/lib/catalogue";
import { plural } from "@/lib/format";
import { QuickLook } from "./quick-look";

/** Dollars, or null for a price on request. */
const cost = (product: ShopProduct) => {
  const cents = cheapest(product)?.priceCents;
  return cents ? cents / 100 : null;
};

const sorts: Record<
  string,
  { label: string; compare: (a: ShopProduct, b: ShopProduct) => number }
> = {
  // The shop's own order.
  newest: { label: "Newest", compare: () => 0 },
  low: {
    label: "Price, low to high",
    compare: (a, b) => (cost(a) ?? Infinity) - (cost(b) ?? Infinity),
  },
  high: {
    label: "Price, high to low",
    compare: (a, b) => (cost(b) ?? -1) - (cost(a) ?? -1),
  },
  screen: {
    label: "Biggest screen",
    compare: (a, b) => (b.screenInches ?? 0) - (a.screenInches ?? 0),
  },
  battery: {
    label: "Largest battery",
    compare: (a, b) => (b.batteryMah ?? 0) - (a.batteryMah ?? 0),
  },
};

const tiers = { flagship: "Flagship", mid_range: "Mid-range" } as const;

type ListFilter = "brand" | "stock";

/** All filters live in the address, so a filtered page can be shared and survives a refresh. */
export function Catalogue() {
  const params = useSearchParams();
  const pathname = usePathname();
  const { products, categories, branches, failed } = useShop();
  const [quickLook, setQuickLook] = useState<ShopProduct | null>(null);
  const [sheet, setSheet] = useState(false);
  const results = useRef<HTMLDivElement>(null);
  const filters = params.toString();
  const shownFor = useRef(filters);

  // The filters stay in view far down the list, so a change goes back to the first match.
  useEffect(() => {
    if (shownFor.current === filters) return;
    shownFor.current = filters;
    if (results.current && results.current.getBoundingClientRect().top < 0)
      results.current.scrollIntoView({ block: "start" });
  }, [filters]);

  const category = params.get("category") ?? "";
  const tier = params.get("tier") ?? "";
  const offers = params.get("offers") === "1";
  const q = params.get("q") ?? "";
  // A link to a branch that has closed shows the whole shop.
  const branch = branches.find((b) => b.id === params.get("branch"));
  const sort = sorts[params.get("sort") ?? ""] ? params.get("sort")! : "newest";
  const min = Number(params.get("min")) || 0;
  const max = Number(params.get("max")) || Infinity;
  const picked: Record<ListFilter, string[]> = {
    brand: params.getAll("brand"),
    stock: params.getAll("stock"),
  };

  function change(edit: (next: URLSearchParams) => void) {
    const next = new URLSearchParams(params.toString());
    edit(next);
    const query = next.toString();
    window.history.replaceState(null, "", query ? `${pathname}?${query}` : pathname);
  }
  const set = (key: string, value: string) =>
    change((n) => (value ? n.set(key, value) : n.delete(key)));
  const toggle = (key: ListFilter, value: string) =>
    change((n) => {
      const values = picked[key].includes(value)
        ? picked[key].filter((v) => v !== value)
        : [...picked[key], value];
      n.delete(key);
      values.forEach((v) => n.append(key, v));
    });
  const clear = () => window.history.replaceState(null, "", pathname);

  const name = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? "";
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = products
    .filter((p) => {
      const dollars = cost(p);
      const text =
        `${p.name} ${p.brand?.name ?? ""} ${p.summary ?? ""} ${p.category.name}`.toLowerCase();
      return (
        (!category || p.category.slug === category) &&
        (!tier || p.tier === tier) &&
        (!offers || p.isOffer) &&
        (!branch || isAt(p, branch.id)) &&
        (!picked.brand.length || picked.brand.includes(p.brand?.name ?? "")) &&
        (!picked.stock.length || picked.stock.includes(p.stock)) &&
        ((min === 0 && max === Infinity) ||
          (dollars !== null && dollars >= min && dollars <= max)) &&
        words.every((w) => text.includes(w.replace(/s$/, "")))
      );
    })
    .sort(sorts[sort].compare);

  const groups: {
    key: ListFilter;
    title: string;
    options: { value: string; label: string }[];
  }[] = [
    {
      key: "brand",
      title: "Brand",
      options: [...new Set(products.flatMap((p) => p.brand?.name ?? []))]
        .sort()
        .map((b) => ({ value: b, label: b })),
    },
    {
      key: "stock",
      title: "Availability",
      options: (Object.keys(stockText) as ShopStock[]).map((s) => ({
        value: s,
        label: stockText[s],
      })),
    },
  ];

  const applied = [
    ...(branch ? [{ label: `At ${branch.name}`, remove: () => set("branch", "") }] : []),
    ...(tier in tiers
      ? [
          {
            label: tiers[tier as keyof typeof tiers],
            remove: () => set("tier", ""),
          },
        ]
      : []),
    ...(offers && category ? [{ label: "Offers", remove: () => set("offers", "") }] : []),
    ...groups.flatMap((g) =>
      picked[g.key].map((value) => ({
        label: g.options.find((o) => o.value === value)?.label ?? value,
        remove: () => toggle(g.key, value),
      })),
    ),
    ...(min || max !== Infinity
      ? [
          {
            label: max === Infinity ? `From $${min}` : `$${min} to $${max}`,
            remove: () => change((n) => (n.delete("min"), n.delete("max"))),
          },
        ]
      : []),
  ];

  if (failed) return <LoadFailed title="The shop didn’t load" />;
  if (!products.length)
    return (
      <div className="wrap empty" style={{ paddingBlock: 96 }}>
        <Orbit style={{ width: 150, color: "#C6CEE4" }} />
        <h1 className="h2">New products are on their way</h1>
        <p className="mut">Tell us what you need and we will check whether we can supply it.</p>
        <Link href="/contact" className="btn pri">
          Ask for a product
        </Link>
      </div>
    );

  const heading = category
    ? name(category) || "Shop"
    : offers
      ? "Offers"
      : branch
        ? `At ${branch.name}, ${branch.city}`
        : "Shop everything";
  const count = plural(list.length, "product");
  const priceFields = (
    <div className="row" style={{ gap: 8 }}>
      <input
        className="in"
        aria-label="Lowest price"
        placeholder="$ Min"
        inputMode="numeric"
        value={params.get("min") ?? ""}
        onChange={(e) => set("min", e.target.value.replace(/\D/g, ""))}
        style={{ minHeight: 46 }}
      />
      <span aria-hidden="true">to</span>
      <input
        className="in"
        aria-label="Highest price"
        placeholder="$ Max"
        inputMode="numeric"
        value={params.get("max") ?? ""}
        onChange={(e) => set("max", e.target.value.replace(/\D/g, ""))}
        style={{ minHeight: 46 }}
      />
    </div>
  );

  return (
    <div className="wrap" style={{ paddingBlock: "36px 72px" }}>
      <nav aria-label="Breadcrumb" className="sm mut no-m" style={{ marginBottom: 20 }}>
        <Link href="/">Home</Link> /{" "}
        {category ? (
          <>
            <Link href="/products">Shop</Link> / {heading}
          </>
        ) : (
          "Shop"
        )}
      </nav>
      <div className="row between wr" style={{ marginBottom: 24, gap: 16 }}>
        <h1 className="h1">{heading}</h1>
        <label className="srch" id="search" style={{ margin: 0, flex: "1 1 280px" }}>
          <Icon name="search" />
          <input
            type="search"
            value={q}
            onChange={(e) => set("q", e.target.value)}
            aria-label="Search this range"
            placeholder="Search this range"
          />
        </label>
      </div>
      <div className="chips" role="group" aria-label="Category" style={{ marginBottom: 24 }}>
        {[{ slug: "", name: "All" }, ...categories].map((c) => (
          <button
            key={c.slug || "all"}
            type="button"
            className={category === c.slug && !(offers && !c.slug) ? "chip on" : "chip"}
            aria-pressed={category === c.slug}
            onClick={() =>
              change((n) => {
                n.delete("tier");
                n.delete("offers");
                if (c.slug) n.set("category", c.slug);
                else n.delete("category");
              })
            }
          >
            {c.name}
          </button>
        ))}
      </div>
      <div className="catl" ref={results}>
        <aside className="side-f" aria-label="Filters">
          <div className="row between" style={{ minHeight: 44, marginBottom: 12 }}>
            <h2 className="h4">Filters</h2>
            <button type="button" className="link sm" onClick={clear}>
              Clear all
            </button>
          </div>
          {groups.map((g) => (
            <div className="flt" key={g.key}>
              <h3>{g.title}</h3>
              {g.options.map((o) => {
                const on = picked[g.key].includes(o.value);
                return (
                  <button
                    key={o.value}
                    type="button"
                    className={on ? "tick on" : "tick"}
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggle(g.key, o.value)}
                  >
                    <span className="cb">
                      <Icon name="check" size={14} strokeWidth={2.8} />
                    </span>
                    {o.label}
                  </button>
                );
              })}
            </div>
          ))}
          <div className="flt">
            <h3>Price</h3>
            {priceFields}
          </div>
        </aside>
        <div>
          <div className="row between list-bar">
            <span className="b no-tm" role="status">
              {count}
            </span>
            <button type="button" className="btn sec2 s only-tm" onClick={() => setSheet(true)}>
              <Icon name="filter" />
              Filter{applied.length ? ` (${applied.length})` : ""}
            </button>
            <label className="row" style={{ gap: 10 }}>
              <span className="sm mut no-m">Sort by</span>
              <select
                className="in"
                aria-label="Sort by"
                value={sort}
                onChange={(e) => set("sort", e.target.value === "newest" ? "" : e.target.value)}
                style={{
                  minHeight: 46,
                  width: "auto",
                  paddingRight: 10,
                  fontWeight: 700,
                }}
              >
                {Object.entries(sorts).map(([value, s]) => (
                  <option key={value} value={value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {applied.length > 0 && (
            <div className="row wr" style={{ gap: 8, marginBottom: 22 }}>
              {applied.map((a) => (
                <button
                  key={a.label}
                  type="button"
                  className="chip ln on"
                  style={{ minHeight: 40 }}
                  aria-label={`Remove filter ${a.label}`}
                  onClick={a.remove}
                >
                  {a.label}
                  <Icon name="x" size={16} />
                </button>
              ))}
            </div>
          )}
          {list.length > 0 ? (
            <div className="grid4">
              {list.map((p) => (
                <ProductCard key={p.id} product={p} onQuickLook={setQuickLook} />
              ))}
            </div>
          ) : (
            <div className="empty">
              <Orbit style={{ width: 150, color: "#C6CEE4" }} />
              <h2 className="h3">
                {q ? `Nothing found for “${q}”` : "Nothing matches those filters"}
              </h2>
              <p className="mut" style={{ maxWidth: 380 }}>
                Remove a filter, or tell us what you need and we will check whether we can supply
                it.
              </p>
              <div className="row wr" style={{ justifyContent: "center" }}>
                <button type="button" className="btn pri" onClick={clear}>
                  Clear filters
                </button>
                <Link href="/contact" className="btn sec2">
                  Ask for a product
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>

      {quickLook && <QuickLook product={quickLook} onClose={() => setQuickLook(null)} />}
      {sheet && (
        <Overlay label="Filters" className="bsheet" onClose={() => setSheet(false)}>
          <div
            style={{
              width: 44,
              height: 5,
              borderRadius: 3,
              background: "#C6CEE4",
              margin: "4px auto 8px",
            }}
          />
          <div className="row between">
            <h2 className="h3">Filters</h2>
            <button type="button" className="ib" aria-label="Close" onClick={() => setSheet(false)}>
              <Icon name="x" size={22} />
            </button>
          </div>
          {groups.map((g) => (
            <div className="flt" style={{ padding: "16px 0" }} key={g.key}>
              <h3>{g.title}</h3>
              <div className="row wr" style={{ gap: 8, marginTop: 10 }}>
                {g.options.map((o) => {
                  const on = picked[g.key].includes(o.value);
                  return (
                    <button
                      key={o.value}
                      type="button"
                      className={on ? "chip on" : "chip"}
                      aria-pressed={on}
                      onClick={() => toggle(g.key, o.value)}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="flt" style={{ padding: "16px 0" }}>
            <h3>Price</h3>
            {priceFields}
          </div>
          <div className="row" style={{ paddingTop: 8 }}>
            <button type="button" className="btn sec2" onClick={clear}>
              Clear
            </button>
            <button
              type="button"
              className="btn pri"
              style={{ flex: 1 }}
              onClick={() => setSheet(false)}
            >
              Show {count}
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
