"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { AdminBranch, AdminProduct, ShopListItem } from "@fonex/shared";
import { toast } from "sonner";
import { Icon } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { useDismiss } from "@/components/fx/use-dismiss";
import { apiClient, fetchAllPages } from "@/lib/api-client";
import {
  cheapest,
  cleanPrice,
  priceText,
  stockText,
  switchesText,
  toCents,
  toDollars,
} from "@/lib/catalogue";
import { downloadCsv } from "@/lib/download-csv";
import { plural } from "@/lib/format";
import { pageOf, pageSizes, useListView } from "@/lib/use-list-view";
import { DeleteDialog } from "./delete-dialog";
import { messageOf } from "./message-of";
import { Pager } from "./pager";
import { SearchBox } from "./search-box";
import { Tabs } from "./tabs";

const PATH = "/api/admin/products";

const filters = {
  all: { label: "All", test: () => true },
  no_price: {
    label: "No price",
    test: (p: AdminProduct) => !p.priceOnRequest && !cheapest(p),
  },
  out: { label: "Out of stock", test: (p: AdminProduct) => p.stock === "out_of_stock" },
  hidden: { label: "Hidden", test: (p: AdminProduct) => !p.visible },
};

type Filter = keyof typeof filters;

const stockOrder = { in_stock: 0, pre_order: 1, out_of_stock: 2 };
const byName = (a: AdminProduct, b: AdminProduct) =>
  a.name.localeCompare(b.name, undefined, { numeric: true });

/** What the columns can be sorted by. A product without a value always comes last. */
const sorts = {
  name: { label: "Product", up: "Name, A to Z", down: "Name, Z to A", value: () => 0 },
  price: {
    label: "Price",
    up: "Lowest price first",
    down: "Highest price first",
    value: (p: AdminProduct) => (p.priceOnRequest ? null : (cheapest(p)?.priceCents ?? null)),
  },
  stock: {
    label: "Availability",
    up: "In stock first",
    down: "Out of stock first",
    value: (p: AdminProduct) => stockOrder[p.stock],
  },
  shop: {
    label: "In shop",
    up: "In the shop first",
    down: "Hidden first",
    value: (p: AdminProduct) => Number(!p.visible),
  },
};
type SortKey = keyof typeof sorts;

function sorted(products: AdminProduct[], sort: string) {
  const down = sort.startsWith("-");
  const key = sort.replace("-", "");
  // The server sends the last changed first.
  if (!Object.hasOwn(sorts, key)) return products;
  const way = down ? -1 : 1;
  const { value } = sorts[key as SortKey];
  return [...products].sort((a, b) => {
    if (key === "name") return byName(a, b) * way;
    const [x, y] = [value(a), value(b)];
    if (x === null || y === null) return Number(x === null) - Number(y === null) || byName(a, b);
    return (x - y) * way || byName(a, b);
  });
}

/** What the row shows while the change is being saved, and the request that saves it. */
type Change = (
  product: AdminProduct,
  shown: Partial<AdminProduct>,
  path: string,
  body: object,
) => Promise<boolean>;

export function Products() {
  const view = useListView();
  const { q, sort } = view;
  const asked = view.params.get("filter") ?? "";
  const tab = Object.hasOwn(filters, asked) ? (asked as Filter) : "all";
  const [products, setProducts] = useState<AdminProduct[] | null>(null);
  const [categories, setCategories] = useState<ShopListItem[]>([]);
  const [branches, setBranches] = useState<AdminBranch[]>([]);
  const [failed, setFailed] = useState("");
  // Rows keep their place while they're edited. They're only put in order again when asked.
  const [order, setOrder] = useState<{ sort: string; ids: string[] } | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [removing, setRemoving] = useState<AdminProduct | null>(null);
  const [busy, setBusy] = useState(false);
  // A product being priced stays in view until the typing is done, even under "No price".
  const [typing, setTyping] = useState("");

  const load = useCallback(async () => {
    try {
      const [all, lists, places] = await Promise.all([
        fetchAllPages<AdminProduct>(PATH, {}),
        apiClient.get<ShopListItem[]>("/api/admin/categories"),
        apiClient.get<AdminBranch[]>("/api/admin/branches"),
      ]);
      setProducts(all);
      setOrder(null);
      setCategories(lists);
      setBranches(places);
      setFailed("");
    } catch (err) {
      setFailed(messageOf(err, "The products didn’t load. Check your connection and try again."));
    }
  }, []);

  useEffect(() => {
    // State is only set after the request comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (products && order?.sort !== sort)
    setOrder({ sort, ids: sorted(products, sort).map((p) => p.id) });

  const replace = (next: AdminProduct) =>
    setProducts((all) => all?.map((p) => (p.id === next.id ? next : p)) ?? null);

  /** Shows the change at once, then the saved product. Puts the old one back if saving fails. */
  const change: Change = async (product, shown, path, body) => {
    replace({ ...product, ...shown });
    try {
      replace(await apiClient.patch<AdminProduct>(`${PATH}/${product.id}/${path}`, body));
      return true;
    } catch (err) {
      replace(product);
      toast.error(messageOf(err, `${product.name} wasn’t changed. Try again.`));
      return false;
    }
  };
  const show = (p: AdminProduct, visible: boolean) =>
    change(p, { visible }, "visibility", { visible });

  const text = q.trim().toLowerCase();
  const all = products ?? [];
  const shown = (order?.ids ?? [])
    .flatMap((id) => all.find((p) => p.id === id) ?? [])
    .filter(
      (p) =>
        (filters[tab].test(p) || p.id === typing) &&
        `${p.name} ${p.code ?? ""} ${p.brand?.name ?? ""} ${p.category.name}`
          .toLowerCase()
          .includes(text),
    );
  const { page, pages, rows } = pageOf(shown, view.page, view.size);
  const selected = all.filter((p) => picked.includes(p.id));

  async function changeSelected(one: (p: AdminProduct) => Promise<boolean>) {
    if (busy) return;
    setBusy(true);
    const failedIds: string[] = [];
    for (const p of selected) if (!(await one(p))) failedIds.push(p.id);
    setPicked(failedIds);
    setBusy(false);
  }

  async function remove(product: AdminProduct) {
    if (busy) return;
    setBusy(true);
    try {
      await apiClient.delete(`${PATH}/${product.id}`);
      setProducts(all.filter((p) => p.id !== product.id));
      setPicked(picked.filter((id) => id !== product.id));
      toast.success(`${product.name} deleted`);
    } catch (err) {
      toast.error(messageOf(err, `${product.name} wasn’t deleted. Try again.`));
    } finally {
      setBusy(false);
      setRemoving(null);
    }
  }

  return (
    <>
      <div className="ahd">
        <h1 className="h1">Products</h1>
        <div className="row">
          <SearchBox label="Search products" value={q} onChange={view.setQ} minWidth={200} />
          <Link href="/admin/products/new" className="btn pri">
            <Icon name="plus" size={18} />
            <span>
              Add<span className="no-m"> product</span>
            </span>
          </Link>
        </div>
      </div>

      {failed && (
        <div className="row wr" role="alert" style={{ marginBottom: 20 }}>
          <p className="hint e">{failed}</p>
          <button type="button" className="btn sec2 s" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
      {!products && !failed && (
        <p className="mut" role="status">
          Loading products…
        </p>
      )}

      {products && (
        <>
          <Tabs
            label="Filter products"
            value={tab}
            onChange={(filter) => view.set({ filter: filter === "all" ? "" : filter })}
            tabs={(Object.keys(filters) as Filter[]).map((f) => ({
              value: f,
              label: filters[f].label,
              count: products.filter(filters[f].test).length,
            }))}
          />
          {shown.length > 1 && (
            <label className="sort-by">
              <span className="sm mut">Sort by</span>
              <select
                className="in"
                value={sort}
                onChange={(e) => view.set({ sort: e.target.value })}
              >
                <option value="">Last changed</option>
                {Object.entries(sorts).map(([key, { up, down }]) => (
                  <Fragment key={key}>
                    <option value={key}>{up}</option>
                    <option value={`-${key}`}>{down}</option>
                  </Fragment>
                ))}
              </select>
            </label>
          )}
          {shown.length > 0 && (
            <div className="ar pcg hdr">
              <span />
              <SortHeader by="name" sort={sort} onSort={(next) => view.set({ sort: next })} />
              <span className="co">Colours</span>
              <SortHeader by="price" sort={sort} onSort={(next) => view.set({ sort: next })} />
              <SortHeader by="stock" sort={sort} onSort={(next) => view.set({ sort: next })} />
              <SortHeader by="shop" sort={sort} onSort={(next) => view.set({ sort: next })} />
              <span />
            </div>
          )}
          {rows.map((p) => (
            <Row
              key={p.id}
              product={p}
              branches={branches}
              selected={picked.includes(p.id)}
              onSelect={() =>
                setPicked(
                  picked.includes(p.id) ? picked.filter((x) => x !== p.id) : [...picked, p.id],
                )
              }
              onTyping={(on) => setTyping(on ? p.id : "")}
              change={change}
              onDelete={() => setRemoving(p)}
            />
          ))}
          {shown.length <= pageSizes[0] && (
            <p className="sm mut" style={{ paddingTop: 16 }}>
              {products.length === 0
                ? "No products yet. Add the first one."
                : shown.length === 0
                  ? "No product matches."
                  : plural(shown.length, "product")}
            </p>
          )}
          <Pager
            label="Pages of products"
            total={shown.length}
            page={page}
            pages={pages}
            size={view.size}
            onPage={(next) => view.set({ page: String(next) })}
            onSize={(size) => view.set({ size: String(size) })}
          />
        </>
      )}

      {selected.length > 0 && (
        <div className="bulk" role="status">
          <b style={{ flex: 1, whiteSpace: "nowrap" }}>
            {busy ? "Saving…" : `${selected.length} selected`}
          </b>
          <select
            className="in"
            aria-label="Change category"
            value=""
            disabled={busy}
            onChange={(e) => {
              const categoryId = e.target.value;
              void changeSelected((p) => change(p, {}, "category", { categoryId }));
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
            disabled={busy}
            onClick={() => {
              const visible = selected.every((p) => !p.visible);
              void changeSelected((p) => show(p, visible));
            }}
          >
            {selected.every((p) => !p.visible) ? "Show in shop" : "Hide from shop"}
          </button>
          <button
            type="button"
            className="btn s"
            onClick={() =>
              downloadCsv("fonex-products", [
                ["Product", "Code", "Brand", "Category", "Price", "Availability", "In shop"],
                ...selected.map((p) => [
                  p.name,
                  p.code ?? "",
                  p.brand?.name ?? "",
                  p.category.name,
                  priceText(p),
                  `${stockText[p.stock]} (${switchesText(p)})`,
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
        <DeleteDialog
          label="Delete product"
          name={removing.name}
          tile={photoOf(removing)?.tile}
          picture={
            photoOf(removing) ? (
              <Pic src={photoOf(removing)!.images[0]} />
            ) : (
              <Icon name="box" size={22} />
            )
          }
          action="Delete product"
          busy={busy}
          extra={
            removing.visible && (
              <button
                type="button"
                className="btn pri"
                disabled={busy}
                onClick={() => {
                  void show(removing, false);
                  setRemoving(null);
                }}
              >
                Hide it
              </button>
            )
          }
          onDelete={() => void remove(removing)}
          onClose={() => setRemoving(null)}
        >
          <p className="mut">
            Its colours, photos, versions and prices go too, and this can’t be undone.
            {removing.visible && " To take it off the shop for now, hide it instead."}
          </p>
        </DeleteDialog>
      )}
    </>
  );
}

const photoOf = (p: AdminProduct) => p.colours.find((c) => c.images.length);

/** Sorts one way, then the other, then goes back to the usual order. */
function SortHeader({
  by,
  sort,
  onSort,
}: {
  by: SortKey;
  sort: string;
  onSort: (sort: string) => void;
}) {
  const { label, up, down } = sorts[by];
  const now = sort === by ? up : sort === `-${by}` ? down : "";
  return (
    <button
      type="button"
      className={now ? "sorter on" : "sorter"}
      aria-label={now ? `${label}, sorted: ${now}` : `Sort by ${label.toLowerCase()}`}
      title={now || undefined}
      onClick={() => onSort(sort === by ? `-${by}` : now ? "" : by)}
    >
      {label}
      <Icon
        name={!now ? "sort" : now === down ? "downArrow" : "up"}
        size={15}
        strokeWidth={now ? 2.6 : 1.7}
      />
    </button>
  );
}

/** "Main branch, MS2 and 2 more", or that no branch has it. */
function whereText(product: AdminProduct, branches: AdminBranch[]) {
  const names = branches.filter((b) => product.branchIds.includes(b.id)).map((b) => b.name);
  if (!names.length) return "Not in a branch yet";
  const more = names.length - 2;
  return names.slice(0, 2).join(", ") + (more > 0 ? ` and ${more} more` : "");
}

function Row({
  product: p,
  branches,
  selected,
  onSelect,
  onTyping,
  change,
  onDelete,
}: {
  product: AdminProduct;
  branches: AdminBranch[];
  selected: boolean;
  onSelect: () => void;
  onTyping: (on: boolean) => void;
  change: Change;
  onDelete: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const ref = useDismiss<HTMLDivElement>(menu, () => setMenu(false));
  const best = cheapest(p);
  const page = `/admin/products/${p.id}`;
  const photo = p.colours.find((c) => c.images.length) ?? p.colours[0];
  const anyOn = p.variants.some((v) => v.available);
  const toggleVisible = () =>
    void change(p, { visible: !p.visible }, "visibility", { visible: !p.visible });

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
        <span className="t" style={{ background: photo?.tile ?? "#F4F6FB" }}>
          {photo?.images[0] ? <Pic src={photo.images[0]} /> : <Icon name="box" size={22} />}
        </span>
        <div style={{ minWidth: 0 }}>
          <Link href={page} className="nm">
            {p.name}
          </Link>
          <p className="sm mut">{p.category.name}</p>
          {branches.length > 0 && <p className="sm mut">{whereText(p, branches)}</p>}
        </div>
      </div>
      <span className="row co" style={{ gap: 5 }}>
        {p.colours.map((c) => (
          <span key={c.id} title={c.name} className="mini-sw" style={{ background: c.swatch }} />
        ))}
      </span>
      <div className="pr2">
        {p.priceOnRequest ? (
          <span className="mut">On request</span>
        ) : p.sizes.length === 1 && !p.isOffer ? (
          <PriceInput product={p} onTyping={onTyping} change={change} />
        ) : (
          <Link href={`${page}#price`} className="pin-link" aria-label={`Prices of ${p.name}`}>
            {best ? priceText(p) : "Add prices"}
          </Link>
        )}
      </div>
      <div className="sk">
        <Link
          href={`${page}#price`}
          className="pin-link"
          aria-label={`${p.name}: ${switchesText(p)}. Change what can be ordered`}
        >
          {switchesText(p)}
        </Link>
      </div>
      <button
        type="button"
        className={p.visible ? "tgl on on2" : "tgl on2"}
        role="switch"
        aria-checked={p.visible}
        aria-label={`Show ${p.name} in the shop`}
        onClick={toggleVisible}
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
            <Link href={page}>
              <Icon name="edit" size={18} />
              Edit
            </Link>
            <button
              type="button"
              onClick={() => {
                setMenu(false);
                toggleVisible();
              }}
            >
              <Icon name="eye" size={18} />
              {p.visible ? "Hide from shop" : "Show in shop"}
            </button>
            {p.variants.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMenu(false);
                  void change(
                    p,
                    { variants: p.variants.map((v) => ({ ...v, available: !anyOn })) },
                    "availability",
                    { available: !anyOn },
                  );
                }}
              >
                <Icon name="bag" size={18} />
                {anyOn ? "Turn all off" : "Turn all on"}
              </button>
            )}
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

/** For products with one version and no offer. Saves when the typing is done. */
function PriceInput({
  product,
  onTyping,
  change,
}: {
  product: AdminProduct;
  onTyping: (on: boolean) => void;
  change: Change;
}) {
  const size = product.sizes[0];
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? toDollars(size.priceCents);

  function save() {
    onTyping(false);
    setDraft(null);
    const priceCents = toCents(value);
    if (priceCents === size.priceCents) return;
    void change(product, { sizes: [{ ...size, priceCents }] }, "price", {
      sizeId: size.id,
      priceCents,
    });
  }

  return (
    <span className="money">
      <input
        className={value ? "in pin" : "in pin none"}
        value={value}
        inputMode="decimal"
        aria-label={`Price of ${product.name} in dollars`}
        placeholder="Add price"
        onFocus={() => onTyping(true)}
        onChange={(e) => setDraft(cleanPrice(e.target.value))}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </span>
  );
}
