"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  DEFAULT_HEADLINE,
  homeSectionValues,
  MAX_BANNER,
  MAX_FEATURED,
  type AdminBranch,
  type AdminProduct,
  type BannerItem,
  type BannerTheme,
  type Homepage,
  type HomeSection,
} from "@fonex/shared";
import { toast } from "sonner";
import { Icon } from "@/components/fx/icon";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { apiClient, fetchAllPages } from "@/lib/api-client";
import { FALLBACK_TILE } from "@/lib/cart";
import { date } from "@/lib/format";
import {
  bannerPhoto,
  bannerSlides,
  bannerThemes,
  canFeature,
  homeSections,
  newArrivals,
  onOffer,
  themeOrder,
} from "@/lib/homepage";
import { MoreNav } from "./console-nav";
import { LeaveGuard } from "./leave-guard";
import { messageOf } from "./message-of";

const PATH = "/api/admin/homepage";
const positions = ["Shows first", "Second", "Third"];

/** Dates are whole days in Mogadishu, wherever the admin is. */
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Mogadishu" });

/** Why shoppers don't see this product on the homepage, or null when they do. */
function whyNotShowing(product: AdminProduct, item?: BannerItem) {
  if (!product.visible) return "Hidden from the shop";
  if (!product.colours.length) return "Has no photo";
  if (!canFeature(product)) return "Out of stock";
  if (item?.from && item.from > today()) return `Starts ${date(item.from)}`;
  if (item?.until && item.until < today()) return `Ended ${date(item.until)}`;
  return null;
}

type Data = { homepage: Homepage; products: AdminProduct[]; branches: AdminBranch[] };

export function HomepageEditor() {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState("");

  const load = useCallback(async () => {
    try {
      const [homepage, products, branches] = await Promise.all([
        apiClient.get<Homepage>(PATH),
        fetchAllPages<AdminProduct>("/api/admin/products", {}),
        apiClient.get<AdminBranch[]>("/api/admin/branches"),
      ]);
      setData({
        homepage,
        products: products
          // Shoppers never see a colour without a photo.
          .map((p) => ({ ...p, colours: p.colours.filter((c) => c.images.length) }))
          .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)),
        branches,
      });
      setFailed("");
    } catch (err) {
      setFailed(messageOf(err, "The homepage didn’t load. Check your connection and try again."));
    }
  }, []);

  useEffect(() => {
    // State is only set after the request comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (data) return <Editor {...data} />;
  return (
    <>
      <MoreNav />
      <div className="ahd">
        <h1 className="h1">Homepage</h1>
      </div>
      {failed ? (
        <div className="row wr" role="alert">
          <p className="hint e">{failed}</p>
          <button type="button" className="btn sec2 s" onClick={() => void load()}>
            Try again
          </button>
        </div>
      ) : (
        <p className="mut" role="status">
          Loading the homepage…
        </p>
      )}
    </>
  );
}

function Editor({ homepage, products, branches }: Data) {
  const [draft, setDraft] = useState(homepage);
  const [picked, setPicked] = useState(0);
  const [status, setStatus] = useState<"" | "edited" | "saving" | "saved">("");

  const productOf = (id: string) => products.find((p) => p.id === id);
  const items = draft.banner.flatMap((item) => {
    const product = productOf(item.productId);
    return product ? [{ item, product, problem: whyNotShowing(product, item) }] : [];
  });
  const current = items[picked] ?? items[0];
  const datesWrong = (item: BannerItem) =>
    Boolean(item.from && item.until && item.until < item.from);

  const visible = products.filter((p) => p.visible && p.colours.length);
  /** What the banner shows by itself while nothing chosen can show. */
  const automatic = bannerSlides([], visible);
  const automaticNames = automatic.map((s) => s.product.name).join(", ");
  const showing = items.some((i) => !i.problem);
  const preview = current
    ? {
        product: current.product,
        photo: current.product.colours.length
          ? bannerPhoto(current.product, current.item.colourId)
          : null,
        line: current.item.line ?? current.product.summary,
        theme: current.item.theme,
      }
    : (automatic[picked] ?? automatic[0]);
  const theme = bannerThemes[preview?.theme ?? "navy"];

  function edit(change: Partial<Homepage>) {
    setDraft((d) => ({ ...d, ...change }));
    setStatus("edited");
  }
  const editItem = (change: Partial<BannerItem>) =>
    edit({
      banner: draft.banner.map((b) =>
        b.productId === current.product.id ? { ...b, ...change } : b,
      ),
    });

  /** Turns the automatic products into chosen ones, so they can be changed like any other. */
  function takeOver() {
    edit({
      banner: automatic.map(({ product, theme }) => ({
        productId: product.id,
        colourId: null,
        line: null,
        theme,
        from: null,
        until: null,
      })),
    });
  }
  function addToBanner(productId: string) {
    const used = draft.banner.map((b) => b.theme);
    const free = themeOrder.find((t) => !used.includes(t)) ?? "navy";
    edit({
      banner: [
        ...draft.banner,
        { productId, colourId: null, line: null, theme: free, from: null, until: null },
      ],
    });
    setPicked(draft.banner.length);
  }
  function moveItem(by: -1 | 1) {
    edit({ banner: swap(draft.banner, picked, by) });
    setPicked(picked + by);
  }
  function removeItem() {
    edit({ banner: draft.banner.filter((b) => b.productId !== current.product.id) });
    setPicked(Math.max(0, picked - 1));
  }

  async function save() {
    const wrong = items.findIndex(({ item }) => datesWrong(item));
    if (wrong !== -1) {
      setPicked(wrong);
      toast.error(`Check the dates of ${items[wrong].product.name}.`);
      return;
    }
    setStatus("saving");
    try {
      setDraft(await apiClient.put<Homepage>(PATH, draft));
      setStatus("saved");
      toast.success("Homepage saved");
    } catch (err) {
      setStatus("edited");
      toast.error(messageOf(err, "The homepage wasn’t saved. Try again."));
    }
  }

  const names = (list: AdminProduct[]) => list.map((p) => p.name).join(", ");
  /** What the rows that fill themselves show now. */
  const filled: Partial<Record<HomeSection, string>> = {
    arrivals: names(newArrivals(visible)),
    offers: names(onOffer(visible)),
  };
  /** A section can be switched on and still have nothing to show. */
  const emptySection: Partial<Record<HomeSection, string | false>> = {
    featured: !draft.featured.length && "Choose products first",
    offers: !filled.offers && "No offers right now",
    branches: !branches.some((b) => b.active) && "No branches are switched on",
    brands:
      new Set(visible.flatMap((p) => p.brand?.slug ?? [])).size < 2 &&
      "Needs products from 2 brands",
  };

  return (
    <div inert={status === "saving"}>
      <LeaveGuard active={status === "edited"} />
      <MoreNav />
      <div className="ahd">
        <h1 className="h1">Homepage</h1>
        <div className="row">
          <span className="sm mut no-m" role="status">
            {status === "edited" ? "Not saved yet" : status === "saved" ? "Saved" : ""}
          </span>
          <Link href="/" className="btn sec2">
            <Icon name="ext" size={18} />
            View
          </Link>
          <button type="button" className="btn pri" onClick={() => void save()}>
            {status === "saving" ? (
              "Saving…"
            ) : (
              <span>
                Save<span className="no-m"> changes</span>
              </span>
            )}
          </button>
        </div>
      </div>

      <section className="ablk" aria-label="Banner">
        <div className="prev" style={{ background: theme.background, color: theme.text }}>
          <Orbit style={{ color: theme.orbit, left: "74%" }} />
          <div style={{ position: "relative" }}>
            <p className="disp" style={{ fontSize: "clamp(28px, 3.2vw, 44px)", lineHeight: 1.04 }}>
              {draft.headline?.trim() || DEFAULT_HEADLINE}
            </p>
            {preview && (
              <p style={{ margin: "14px 0 0", maxWidth: 340 }}>
                <b>{preview.product.name}.</b> {preview.line}
              </p>
            )}
          </div>
          <div className="im">
            {preview?.photo && (
              <Pic key={preview.photo} src={preview.photo} alt={preview.product.name} eager />
            )}
          </div>
        </div>
        {!showing && (
          <p className="hint" style={{ marginTop: 14 }}>
            {items.length
              ? "None of these can show today, so shoppers see "
              : "You haven’t chosen any products, so shoppers see "}
            {!automatic.length
              ? "only the headline."
              : items.length
                ? `your newest phones: ${automaticNames}.`
                : "your newest phones. They change by themselves when you add a phone."}
          </p>
        )}
        {!items.length && automatic.length > 0 && (
          <>
            <div
              className="slots"
              role="group"
              aria-label="Products in the banner, added automatically"
              style={{ marginTop: 18 }}
            >
              {automatic.map(({ product, photo, theme: key }, i) => (
                <Slot
                  key={product.id}
                  name={product.name}
                  note="Added automatically"
                  photo={photo}
                  theme={key}
                  on={product === preview?.product}
                  onClick={() => setPicked(i)}
                />
              ))}
            </div>
            <button type="button" className="btn sec2" style={{ marginTop: 18 }} onClick={takeOver}>
              <Icon name="edit" size={18} />
              Edit {automatic.length > 1 ? "these products" : "this product"}
            </button>
          </>
        )}
        {items.length > 0 && (
          <div
            className="slots"
            role="group"
            aria-label="Products in the banner"
            style={{ marginTop: 18 }}
          >
            {items.map(({ item, product, problem }, i) => (
              <Slot
                key={product.id}
                name={product.name}
                note={problem ?? positions[i]}
                photo={product.colours.length ? bannerPhoto(product, item.colourId) : null}
                theme={item.theme}
                on={product === current.product}
                onClick={() => setPicked(i)}
              />
            ))}
          </div>
        )}
        {items.length < MAX_BANNER && (
          <ProductPicker
            id="add-banner"
            label="Add a product to the banner"
            products={visible.filter((p) => canFeature(p) && !items.some((i) => i.product === p))}
            onAdd={addToBanner}
          />
        )}
        {!items.length && automatic.length > 0 && (
          <p className="hint" style={{ marginTop: 10 }}>
            If you add a product here, only the products you add will show. To keep the ones above
            too, choose “Edit {automatic.length > 1 ? "these products" : "this product"}” first.
          </p>
        )}
      </section>

      <div className="acol">
        <div>
          {current && (
            <section className="ablk">
              <h2 className="h2" style={{ marginBottom: 18 }}>
                {current.product.name} in the banner
              </h2>
              <BannerItemForm
                key={current.product.id}
                item={current.item}
                product={current.product}
                datesWrong={datesWrong(current.item)}
                onEdit={editItem}
              />
              <div className="row wr" style={{ marginTop: 18 }}>
                <button
                  type="button"
                  className="btn sec2 s"
                  disabled={current === items[0]}
                  onClick={() => moveItem(-1)}
                >
                  Move earlier
                </button>
                <button
                  type="button"
                  className="btn sec2 s"
                  disabled={current === items.at(-1)}
                  onClick={() => moveItem(1)}
                >
                  Move later
                </button>
                <button type="button" className="btn sec2 s" onClick={removeItem}>
                  <Icon name="trash" size={17} />
                  Take out of the banner
                </button>
              </div>
            </section>
          )}
          <Featured
            ids={draft.featured}
            products={products}
            onChange={(featured) => edit({ featured })}
          />
        </div>
        <aside>
          <section className="ablk">
            <h2 className="h2" style={{ marginBottom: 8 }}>
              Page headline
            </h2>
            <label className="sr" htmlFor="headline">
              Headline
            </label>
            <textarea
              id="headline"
              className="in"
              maxLength={90}
              placeholder={DEFAULT_HEADLINE}
              value={draft.headline ?? ""}
              onChange={(e) => edit({ headline: e.target.value })}
            />
          </section>
          <section className="ablk">
            <h2 className="h2" style={{ marginBottom: 4 }}>
              Sections below
            </h2>
            <ul>
              {homeSectionValues.map((key) => {
                const on = !draft.hidden.includes(key);
                return (
                  <li
                    key={key}
                    className="ar"
                    style={{ gridTemplateColumns: "minmax(0,1fr) auto", padding: "10px 0" }}
                  >
                    <span>
                      <b style={{ fontWeight: 600 }}>{homeSections[key]}</b>
                      {on && (emptySection[key] || filled[key]) && (
                        <span className="sm mut" style={{ display: "block" }}>
                          {emptySection[key] || `Showing ${filled[key]}`}
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      className={on ? "tgl on" : "tgl"}
                      role="switch"
                      aria-checked={on}
                      aria-label={`Show ${homeSections[key]}`}
                      onClick={() =>
                        edit({
                          hidden: on
                            ? [...draft.hidden, key]
                            : draft.hidden.filter((h) => h !== key),
                        })
                      }
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

/** One product in the banner. Choosing it shows it in the preview above. */
function Slot({
  name,
  note,
  photo,
  theme,
  on,
  onClick,
}: {
  name: string;
  note: string;
  photo: string | null;
  theme: BannerTheme;
  on: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={on ? "slot on" : "slot"}
      style={{ background: bannerThemes[theme].background, color: bannerThemes[theme].text }}
      aria-pressed={on}
      onClick={onClick}
    >
      {photo ? <Pic src={photo} eager /> : <span />}
      <span style={{ minWidth: 0 }}>
        <b style={{ display: "block", fontSize: 16, overflowWrap: "anywhere" }}>{name}</b>
        <span className="sm">{note}</span>
      </span>
    </button>
  );
}

function BannerItemForm({
  item,
  product,
  datesWrong,
  onEdit,
}: {
  item: BannerItem;
  product: AdminProduct;
  datesWrong: boolean;
  onEdit: (change: Partial<BannerItem>) => void;
}) {
  const shown = product.colours.length ? bannerPhoto(product, item.colourId) : null;
  return (
    <div className="stack" style={{ gap: 18 }}>
      {product.colours.length > 1 && (
        <div className="fld" role="group" aria-label="Photo">
          <span className="lab">Photo</span>
          <div className="row wr" style={{ gap: 12 }}>
            {product.colours.map((c) => (
              <button
                key={c.id}
                type="button"
                className={c.images[0] === shown ? "t bphoto on" : "t bphoto"}
                style={{ background: c.tile ?? FALLBACK_TILE }}
                aria-label={c.name}
                title={c.name}
                aria-pressed={c.images[0] === shown}
                onClick={() => onEdit({ colourId: c.id })}
              >
                <Pic src={c.images[0]} />
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="fld" role="group" aria-label="Background">
        <span className="lab">Background</span>
        <div className="row" style={{ minHeight: 44, gap: 12 }}>
          {(Object.keys(bannerThemes) as BannerTheme[]).map((key) => (
            <button
              key={key}
              type="button"
              className={item.theme === key ? "sw l on" : "sw l"}
              style={{ background: bannerThemes[key].background }}
              aria-label={bannerThemes[key].name}
              aria-pressed={item.theme === key}
              onClick={() => onEdit({ theme: key })}
            />
          ))}
        </div>
      </div>
      <div className="fld">
        <label htmlFor="banner-line">Line under the headline</label>
        <input
          id="banner-line"
          className="in"
          maxLength={160}
          placeholder={product.summary ?? ""}
          value={item.line ?? ""}
          onChange={(e) => onEdit({ line: e.target.value || null })}
        />
        <p className="hint">Leave it empty to use the product’s own short line.</p>
      </div>
      <div className="g2">
        <div className="fld">
          <label htmlFor="banner-from">Show from</label>
          <input
            id="banner-from"
            className="in"
            type="date"
            value={item.from ?? ""}
            onChange={(e) => onEdit({ from: e.target.value || null })}
          />
        </div>
        <div className="fld">
          <label htmlFor="banner-until">Last day</label>
          <input
            id="banner-until"
            className={datesWrong ? "in err" : "in"}
            type="date"
            value={item.until ?? ""}
            aria-invalid={datesWrong}
            aria-describedby="banner-dates"
            onChange={(e) => onEdit({ until: e.target.value || null })}
          />
        </div>
      </div>
      <p id="banner-dates" className={datesWrong ? "hint e" : "hint"}>
        {datesWrong
          ? "The last day is before the first one."
          : "Leave both dates empty to keep it up."}
      </p>
    </div>
  );
}

/** The hand-picked row under the banner. */
function Featured({
  ids,
  products,
  onChange,
}: {
  ids: string[];
  products: AdminProduct[];
  onChange: (ids: string[]) => void;
}) {
  const chosen = ids.flatMap((id) => products.find((p) => p.id === id) ?? []);
  return (
    <section className="ablk">
      <h2 className="h2">Featured products</h2>
      <p className="mut" style={{ margin: "6px 0 10px" }}>
        {chosen.length
          ? "They show in this order, in their own row."
          : `Choose up to ${MAX_FEATURED} products for their own row. It stays hidden while it’s empty.`}
      </p>
      {chosen.map((p, i) => {
        const problem = whyNotShowing(p);
        const photo = p.colours[0];
        return (
          <div className="ar list-row" key={p.id}>
            <span className="t" style={{ background: photo?.tile ?? FALLBACK_TILE }}>
              {photo ? <Pic src={photo.images[0]} /> : <Icon name="box" size={22} />}
            </span>
            <div style={{ minWidth: 0 }}>
              <b className="nm">{p.name}</b>
              <p className="sm mut">{problem ? `Not showing: ${problem}` : p.category.name}</p>
            </div>
            <span className="row moves" style={{ gap: 0 }}>
              <button
                type="button"
                className="ib"
                aria-label={`Move ${p.name} up`}
                disabled={i === 0}
                onClick={() => onChange(swap(ids, i, -1))}
              >
                <Icon name="up" size={19} />
              </button>
              <button
                type="button"
                className="ib"
                aria-label={`Move ${p.name} down`}
                disabled={i === chosen.length - 1}
                onClick={() => onChange(swap(ids, i, 1))}
              >
                <Icon name="downArrow" size={19} />
              </button>
              <button
                type="button"
                className="ib"
                aria-label={`Take ${p.name} out of the featured products`}
                onClick={() => onChange(ids.filter((id) => id !== p.id))}
              >
                <Icon name="x" size={19} />
              </button>
            </span>
          </div>
        );
      })}
      {chosen.length < MAX_FEATURED && (
        <ProductPicker
          id="add-featured"
          label="Add a featured product"
          products={products.filter((p) => !whyNotShowing(p) && !ids.includes(p.id))}
          onAdd={(id) => onChange([...ids, id])}
        />
      )}
    </section>
  );
}

function ProductPicker({
  id,
  label,
  products,
  onAdd,
}: {
  id: string;
  label: string;
  products: AdminProduct[];
  onAdd: (productId: string) => void;
}) {
  const [value, setValue] = useState("");
  if (!products.length)
    return (
      <p className="hint" style={{ marginTop: 14 }}>
        No other products can be added. A product needs a photo and must be on sale in the shop.
      </p>
    );
  return (
    <form
      className="row"
      style={{ marginTop: 18, maxWidth: 560 }}
      onSubmit={(e) => {
        e.preventDefault();
        if (!value) return;
        onAdd(value);
        setValue("");
      }}
    >
      <label className="sr" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="in"
        style={{ flex: 1, minWidth: 0 }}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      >
        <option value="">{label}…</option>
        {[...products]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
      </select>
      <button type="submit" className="btn sec2" disabled={!value}>
        Add
      </button>
    </form>
  );
}

function swap<T>(list: T[], from: number, by: -1 | 1) {
  const next = [...list];
  [next[from], next[from + by]] = [next[from + by], next[from]];
  return next;
}
