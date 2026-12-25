"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { Pic } from "@/components/fx/pic";
import { useDismiss } from "@/components/fx/use-dismiss";
import { downloadCsv } from "@/lib/download-csv";
import { plural, price } from "@/lib/format";
import {
  deleteProduct,
  lowestPrice,
  updateProduct,
  useCategories,
  useProducts,
} from "@/lib/mock/stores";
import { stockLabels, type Product, type Stock } from "@/lib/mock/types";
import { SearchBox } from "./search-box";
import { Tabs } from "./tabs";

const filters = {
  all: { label: "All", test: () => true },
  no_price: {
    label: "No price",
    test: (p: Product) => !p.priceOnRequest && lowestPrice(p) === null,
  },
  low: {
    label: "Low or out",
    test: (p: Product) => p.stock === "limited" || p.stock === "out_of_stock",
  },
  hidden: { label: "Hidden", test: (p: Product) => !p.visible },
};

type Filter = keyof typeof filters;

export function Products() {
  const asked = useSearchParams().get("filter") as Filter;
  const products = useProducts();
  const categories = useCategories();
  const [tab, setTab] = useState<Filter>(asked in filters ? asked : "all");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [removing, setRemoving] = useState<Product | null>(null);
  // A product being priced stays in view until the typing is done, even under "No price".
  const [typing, setTyping] = useState("");

  const name = (id: string) => categories.find((c) => c.id === id)?.name ?? "No category";
  const text = q.trim().toLowerCase();
  const shown = products.filter(
    (p) =>
      (filters[tab].test(p) || p.id === typing) &&
      `${p.name} ${name(p.categoryId)}`.toLowerCase().includes(text),
  );
  const selected = products.filter((p) => picked.includes(p.id));

  return (
    <>
      <div className="ahd">
        <h1 className="h1">Products</h1>
        <div className="row">
          <SearchBox label="Search products" value={q} onChange={setQ} minWidth={200} />
          <Link href="/admin/products/new" className="btn pri">
            <Icon name="plus" size={18} />
            <span>
              Add<span className="no-m"> product</span>
            </span>
          </Link>
        </div>
      </div>
      <Tabs
        label="Filter products"
        value={tab}
        onChange={setTab}
        tabs={(Object.keys(filters) as Filter[]).map((f) => ({
          value: f,
          label: filters[f].label,
          count: products.filter(filters[f].test).length,
        }))}
      />
      <div className="ar pcg hdr">
        <span />
        <span>Product</span>
        <span className="co">Colours</span>
        <span>Price</span>
        <span>Stock</span>
        <span>In shop</span>
        <span />
      </div>
      {shown.map((p) => (
        <Row
          key={p.id}
          product={p}
          category={name(p.categoryId)}
          selected={picked.includes(p.id)}
          onSelect={() =>
            setPicked(picked.includes(p.id) ? picked.filter((x) => x !== p.id) : [...picked, p.id])
          }
          onTyping={(on) => setTyping(on ? p.id : "")}
          onDelete={() => setRemoving(p)}
        />
      ))}
      <p className="sm mut" style={{ paddingTop: 16 }}>
        {plural(shown.length, "product")}
      </p>

      {selected.length > 0 && (
        <div className="bulk" role="status">
          <b style={{ flex: 1, whiteSpace: "nowrap" }}>{selected.length} selected</b>
          <select
            className="in"
            aria-label="Change category"
            value=""
            onChange={(e) => {
              selected.forEach((p) => updateProduct(p.id, { categoryId: e.target.value }));
              setPicked([]);
            }}
          >
            <option value="" disabled>
              Change category
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn s"
            onClick={() => {
              const visible = selected.every((p) => !p.visible);
              selected.forEach((p) => updateProduct(p.id, { visible }));
              setPicked([]);
            }}
          >
            {selected.every((p) => !p.visible) ? "Show in shop" : "Hide from shop"}
          </button>
          <button
            type="button"
            className="btn s"
            onClick={() =>
              downloadCsv("fonex-products", [
                ["Product", "Category", "Price", "Stock", "In shop"],
                ...selected.map((p) => [
                  p.name,
                  name(p.categoryId),
                  p.priceOnRequest ? "On request" : (lowestPrice(p) ?? ""),
                  stockLabels[p.stock],
                  p.visible ? "Yes" : "No",
                ]),
              ])
            }
          >
            Export
          </button>
          <button
            type="button"
            className="ib"
            aria-label="Clear selection"
            onClick={() => setPicked([])}
          >
            <Icon name="x" />
          </button>
        </div>
      )}

      {removing && (
        <Overlay label="Delete product" className="dlg" onClose={() => setRemoving(null)}>
          <h2 className="h2">Delete {removing.name}?</h2>
          <p className="mut" style={{ margin: "12px 0 22px" }}>
            Its photos go too, and this can’t be undone.
            {removing.visible && " To take it off the shop for now, hide it instead."}
          </p>
          <div className="row wr">
            {removing.visible && (
              <button
                type="button"
                className="btn pri"
                onClick={() => {
                  updateProduct(removing.id, { visible: false });
                  setRemoving(null);
                }}
              >
                Hide it
              </button>
            )}
            <button
              type="button"
              className="btn sec2"
              style={{ color: "#B3261E" }}
              onClick={() => {
                deleteProduct(removing.id);
                setPicked(picked.filter((x) => x !== removing.id));
                setRemoving(null);
              }}
            >
              Delete
            </button>
            <button type="button" className="btn" onClick={() => setRemoving(null)}>
              Cancel
            </button>
          </div>
        </Overlay>
      )}
    </>
  );
}

function Row({
  product: p,
  category,
  selected,
  onSelect,
  onTyping,
  onDelete,
}: {
  product: Product;
  category: string;
  selected: boolean;
  onSelect: () => void;
  onTyping: (on: boolean) => void;
  onDelete: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const ref = useDismiss<HTMLDivElement>(menu, () => setMenu(false));
  const cost = lowestPrice(p);

  return (
    <div className="ar pcg">
      <button
        type="button"
        className="ck"
        role="checkbox"
        aria-checked={selected}
        aria-label={`Select ${p.name}`}
        onClick={onSelect}
      >
        <span className={selected ? "cb on" : "cb"}>
          <Icon name="check" size={14} strokeWidth={2.8} />
        </span>
      </button>
      <div className="row" style={{ gap: 14, minWidth: 0 }}>
        <span className="t" style={{ background: p.colours[0]?.tile ?? "#F4F6FB" }}>
          {p.colours[0]?.image && <Pic src={p.colours[0].image} />}
        </span>
        <div style={{ minWidth: 0 }}>
          <Link href={`/admin/products/${p.id}`} className="nm">
            {p.name}
          </Link>
          <p className="sm mut">{category}</p>
        </div>
      </div>
      <span className="row co" style={{ gap: 5 }}>
        {p.colours.map((c) => (
          <span key={c.name} title={c.name} className="mini-sw" style={{ background: c.swatch }} />
        ))}
      </span>
      <div className="pr2">
        {p.priceOnRequest ? (
          <span className="mut">On request</span>
        ) : p.sizes.length > 1 ? (
          <Link
            href={`/admin/products/${p.id}#price`}
            className="pin-link"
            aria-label={`Prices of ${p.name}`}
          >
            {cost === null ? "Add prices" : `From ${price(cost)}`}
          </Link>
        ) : (
          <PriceInput product={p} onTyping={onTyping} />
        )}
      </div>
      <div className="sk">
        <select
          className="in"
          style={{ minHeight: 40, padding: "0 8px", fontWeight: 600 }}
          aria-label={`Stock of ${p.name}`}
          value={p.stock}
          onChange={(e) => updateProduct(p.id, { stock: e.target.value as Stock })}
        >
          {Object.entries(stockLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        className={p.visible ? "tgl on on2" : "tgl on2"}
        role="switch"
        aria-checked={p.visible}
        aria-label={`Show ${p.name} in the shop`}
        onClick={() => updateProduct(p.id, { visible: !p.visible })}
      />
      <div className="mo" style={{ position: "relative" }} ref={ref}>
        <button
          type="button"
          className="ib"
          style={{ width: 40 }}
          aria-label={`More for ${p.name}`}
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <Icon name="more" strokeWidth={3} />
        </button>
        {menu && (
          <div className="pop">
            <Link href={`/admin/products/${p.id}`}>
              <Icon name="edit" size={18} />
              Edit
            </Link>
            {p.visible ? (
              <Link href={`/products/${p.id}`}>
                <Icon name="ext" size={18} />
                View in shop
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => (updateProduct(p.id, { visible: !p.visible }), setMenu(false))}
            >
              <Icon name="eye" size={18} />
              {p.visible ? "Hide from shop" : "Show in shop"}
            </button>
            <button
              type="button"
              style={{ color: "#B3261E" }}
              onClick={() => {
                setMenu(false);
                onDelete();
              }}
            >
              <Icon name="trash" size={18} />
              Delete
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Keeps digits and one dot, so a price can be typed freely. */
export function cleanPrice(value: string) {
  const [whole, ...rest] = value.replace(/[^\d.]/g, "").split(".");
  return rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole;
}

export function toPrice(value: string) {
  const amount = parseFloat(value);
  return amount > 0 ? amount : null;
}

function PriceInput({ product, onTyping }: { product: Product; onTyping: (on: boolean) => void }) {
  const size = product.sizes[0];
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? (size?.price ? String(size.price) : "");

  return (
    <span className="money">
      <input
        className={value ? "in pin" : "in pin none"}
        value={value}
        inputMode="decimal"
        aria-label={`Price of ${product.name} in dollars`}
        placeholder="Add price"
        onFocus={() => onTyping(true)}
        onChange={(e) => {
          const next = cleanPrice(e.target.value);
          setDraft(next);
          updateProduct(product.id, {
            sizes: [{ ...(size ?? { label: "", units: null }), price: toPrice(next) }],
          });
        }}
        onBlur={() => {
          setDraft(null);
          onTyping(false);
        }}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
    </span>
  );
}
