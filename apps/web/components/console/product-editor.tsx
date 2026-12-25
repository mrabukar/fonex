"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { Pic } from "@/components/fx/pic";
import { productPrice } from "@/components/shop/product-price";
import { useHydrated } from "@/lib/mock/create-store";
import { freeSlug, saveProduct, useCategories, useProducts } from "@/lib/mock/stores";
import { stockLabels, type Product, type ProductColour, type Stock } from "@/lib/mock/types";
import { PhotoButton } from "./photo-button";
import { cleanPrice, toPrice } from "./products";

const SUMMARY_LIMIT = 120;
const phoneSpecs = [
  "Screen",
  "Main camera",
  "Battery",
  "Processor",
  "SIM and network",
  "In the box",
];

/** Prices and units are kept as typed until the page is saved. */
type SizeDraft = { key: number; label: string; price: string; units: string };

const emptyProduct: Product = {
  id: "",
  name: "",
  brand: "",
  categoryId: "phones",
  summary: "",
  description: "",
  stock: "in_stock",
  priceOnRequest: false,
  visible: false,
  colours: [],
  sizes: [{ label: "", price: null, units: null }],
  specs: phoneSpecs.map((label) => ({ label, value: "" })),
  addedRank: 0,
};

export function ProductEditor({ id }: { id: string }) {
  const hydrated = useHydrated();
  const saved = useProducts().find((p) => p.id === id);
  if (!hydrated) return null;
  if (!saved && id !== "new") {
    return (
      <div className="empty">
        <h1 className="h2">We can’t find that product</h1>
        <Link href="/admin/products" className="btn pri">
          All products
        </Link>
      </div>
    );
  }
  return <Editor initial={saved ?? emptyProduct} />;
}

function Editor({ initial }: { initial: Product }) {
  const router = useRouter();
  const products = useProducts();
  const categories = useCategories();
  const isNew = !initial.id;
  const [draft, setDraft] = useState(initial);
  const [sizes, setSizes] = useState<SizeDraft[]>(() =>
    initial.sizes.map((s, key) => ({
      key,
      label: s.label,
      price: s.price === null ? "" : String(s.price),
      units: s.units === null ? "" : String(s.units),
    })),
  );
  const [picked, setPicked] = useState(0);
  const [status, setStatus] = useState<"" | "edited" | "saved">("");
  const [nameMissing, setNameMissing] = useState(false);
  const [addingColour, setAddingColour] = useState(false);

  function edit(change: Partial<Product>) {
    setDraft((d) => ({ ...d, ...change }));
    setStatus("edited");
  }
  function editSize(key: number, change: Partial<SizeDraft>) {
    setSizes((all) => all.map((s) => (s.key === key ? { ...s, ...change } : s)));
    setStatus("edited");
  }

  const colour = draft.colours[picked] as ProductColour | undefined;
  const editColour = (change: Partial<ProductColour>) =>
    edit({ colours: draft.colours.map((c, i) => (i === picked ? { ...c, ...change } : c)) });

  const current: Product = {
    ...draft,
    sizes: sizes.map((s) => ({
      label: s.label.trim(),
      price: toPrice(s.price),
      units: s.units === "" ? null : Number(s.units),
    })),
  };
  const hasPhoto = current.colours.some((c) => c.image);
  const checklist = [
    {
      label: "Name and short description",
      done: Boolean(current.name.trim() && current.summary.trim()),
    },
    { label: "At least one photo", done: hasPhoto },
    {
      label: "A price for each size",
      done:
        current.priceOnRequest ||
        (current.sizes.length > 0 && current.sizes.every((s) => s.price !== null)),
    },
    { label: "Units in stock", done: current.sizes.some((s) => (s.units ?? 0) > 0) },
    { label: "All specifications", done: current.specs.every((s) => s.value.trim()) },
  ];

  function save() {
    if (!current.name.trim()) {
      setNameMissing(true);
      document.getElementById("product-name")?.focus();
      return;
    }
    const id = current.id || freeSlug(current.name, [...products.map((p) => p.id), "new"]);
    const next: Product = {
      ...current,
      id,
      name: current.name.trim(),
      brand: current.brand.trim() || "Other",
      description: current.description.trim() || current.summary.trim(),
      visible: current.visible && hasPhoto,
      addedRank: current.addedRank || Math.max(0, ...products.map((p) => p.addedRank)) + 1,
    };
    saveProduct(next);
    setDraft(next);
    setStatus("saved");
    if (current.visible && !hasPhoto)
      toast("Saved, but kept out of the shop until it has a photo.");
    else toast.success(`${next.name} saved`);
    if (isNew) router.replace(`/admin/products/${id}`);
  }

  return (
    <>
      <div className="savebar">
        <div className="row" style={{ gap: 10, minWidth: 0 }}>
          <Link
            href="/admin/products"
            className="ib"
            aria-label="Back to products"
            style={{ marginLeft: -10 }}
          >
            <Icon name="back" />
          </Link>
          <h1 className="h2">{draft.name || "New product"}</h1>
          <span className={`no-m ${draft.visible ? "tag g" : "tag m"}`}>
            {draft.visible ? "In shop" : "Hidden"}
          </span>
        </div>
        <div className="row">
          <span className="sm mut no-m" role="status">
            {status === "edited" ? "Not saved yet" : status === "saved" ? "Saved" : ""}
          </span>
          {!isNew && initial.visible && (
            <Link href={`/products/${draft.id}`} className="btn sec2 no-m">
              View in shop
            </Link>
          )}
          <button type="button" className="btn pri" onClick={save}>
            Save changes
          </button>
        </div>
      </div>

      <div className="acol">
        <div>
          <section className="sec-a">
            <div>
              <h2 className="h3">Basics</h2>
            </div>
            <div className="stack" style={{ gap: 18 }}>
              <div className="fld">
                <label htmlFor="product-name">Name</label>
                <input
                  id="product-name"
                  className={nameMissing ? "in err" : "in"}
                  value={draft.name}
                  onChange={(e) => {
                    edit({ name: e.target.value });
                    setNameMissing(false);
                  }}
                />
                {nameMissing && <span className="hint e">Add a name first.</span>}
              </div>
              <div className="g2">
                <div className="fld">
                  <label htmlFor="product-category">Category</label>
                  <select
                    id="product-category"
                    className="in"
                    value={draft.categoryId}
                    onChange={(e) => edit({ categoryId: e.target.value })}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="fld">
                  <label htmlFor="product-brand">Brand</label>
                  <input
                    id="product-brand"
                    className="in"
                    list="brands"
                    value={draft.brand}
                    onChange={(e) => edit({ brand: e.target.value })}
                  />
                  <datalist id="brands">
                    {[...new Set(products.map((p) => p.brand))].map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </div>
              </div>
              <div className="fld">
                <label htmlFor="product-summary">Short description</label>
                <input
                  id="product-summary"
                  className="in"
                  maxLength={SUMMARY_LIMIT}
                  value={draft.summary}
                  onChange={(e) => edit({ summary: e.target.value })}
                />
                <span className="hint">
                  Shown under the name. {SUMMARY_LIMIT - draft.summary.length} characters left.
                </span>
              </div>
              <div className="fld">
                <label htmlFor="product-description">Full description</label>
                <textarea
                  id="product-description"
                  className="in"
                  value={draft.description}
                  onChange={(e) => edit({ description: e.target.value })}
                />
              </div>
              <div className="row between">
                <span>
                  <b>Show in the shop</b>
                  <br />
                  <span className="sm mut">Off keeps it here, hidden from shoppers.</span>
                </span>
                <button
                  type="button"
                  className={draft.visible ? "tgl on" : "tgl"}
                  role="switch"
                  aria-checked={draft.visible}
                  aria-label="Show in the shop"
                  onClick={() => edit({ visible: !draft.visible })}
                />
              </div>
            </div>
          </section>

          <section className="sec-a">
            <div>
              <h2 className="h3">Colours and photos</h2>
              <p className="sm mut" style={{ marginTop: 6 }}>
                The first photo is the one shoppers see in the shop.
              </p>
            </div>
            <div>
              <div className="chips wrap-chips" style={{ marginBottom: 16 }}>
                {draft.colours.map((c, i) => (
                  <button
                    key={`${c.name}${i}`}
                    type="button"
                    className={i === picked ? "chip ln on" : "chip"}
                    style={{ minHeight: 42 }}
                    aria-pressed={i === picked}
                    onClick={() => setPicked(i)}
                  >
                    <span className="mini-sw" style={{ background: c.swatch }} />
                    {c.name}
                  </button>
                ))}
                <button
                  type="button"
                  className="chip"
                  style={{ minHeight: 42, color: "#1A1C74" }}
                  onClick={() => setAddingColour(true)}
                >
                  <Icon name="plus" size={16} />
                  Colour
                </button>
              </div>
              {colour ? (
                <>
                  <div className="phg">
                    {[colour.image, ...(colour.moreImages ?? [])]
                      .filter(Boolean)
                      .map((image, i) => (
                        <div key={image} style={{ background: colour.tile }}>
                          <Pic src={image} alt={`${colour.name}, photo ${i + 1}`} />
                          <button
                            type="button"
                            className="ib drop"
                            aria-label={`Remove photo ${i + 1}`}
                            onClick={() => {
                              const left = [colour.image, ...(colour.moreImages ?? [])].filter(
                                (x) => x && x !== image,
                              );
                              editColour({ image: left[0] ?? "", moreImages: left.slice(1) });
                            }}
                          >
                            <Icon name="x" size={16} />
                          </button>
                        </div>
                      ))}
                    <PhotoButton
                      multiple
                      className="add2"
                      onPick={(images) => {
                        const all = [colour.image, ...(colour.moreImages ?? []), ...images].filter(
                          Boolean,
                        );
                        editColour({ image: all[0], moreImages: all.slice(1) });
                      }}
                    >
                      <Icon name="image" size={24} />
                      Add photos
                    </PhotoButton>
                  </div>
                  <div className="row between wr" style={{ marginTop: 10 }}>
                    <p className="hint">JPG, PNG or WebP. Drop several at once.</p>
                    <button
                      type="button"
                      className="link sm"
                      style={{ minHeight: 32 }}
                      onClick={() => {
                        edit({ colours: draft.colours.filter((_, i) => i !== picked) });
                        setPicked(0);
                      }}
                    >
                      Remove {colour.name.toLowerCase()}
                    </button>
                  </div>
                </>
              ) : (
                <p className="mut">Add a colour first, then its photos.</p>
              )}
            </div>
          </section>

          <section className="sec-a" id="price">
            <div>
              <h2 className="h3">Price and stock</h2>
              <p className="sm mut" style={{ marginTop: 6 }}>
                One row for each memory and storage size.
              </p>
            </div>
            <div>
              <div className="ar size-row hdr">
                <span>Size</span>
                <span>Price</span>
                <span>Units</span>
                <span />
              </div>
              {sizes.map((s) => (
                <div className="ar size-row" key={s.key}>
                  <input
                    className="in"
                    aria-label="Memory and storage"
                    placeholder={sizes.length > 1 ? "4+64GB" : "One size"}
                    value={s.label}
                    onChange={(e) => editSize(s.key, { label: e.target.value })}
                  />
                  <input
                    className={s.price || draft.priceOnRequest ? "in" : "in pin none"}
                    aria-label="Price in dollars"
                    placeholder={draft.priceOnRequest ? "On request" : "$"}
                    disabled={draft.priceOnRequest}
                    value={draft.priceOnRequest ? "" : s.price}
                    onChange={(e) => editSize(s.key, { price: cleanPrice(e.target.value) })}
                    inputMode="decimal"
                  />
                  <input
                    className="in"
                    aria-label="Units in stock"
                    placeholder="Units"
                    value={s.units}
                    onChange={(e) => editSize(s.key, { units: e.target.value.replace(/\D/g, "") })}
                    inputMode="numeric"
                  />
                  {sizes.length > 1 ? (
                    <button
                      type="button"
                      className="ib"
                      style={{ width: 40 }}
                      aria-label={`Remove ${s.label || "this size"}`}
                      onClick={() => {
                        setSizes(sizes.filter((x) => x.key !== s.key));
                        setStatus("edited");
                      }}
                    >
                      <Icon name="x" size={18} />
                    </button>
                  ) : (
                    <span />
                  )}
                </div>
              ))}
              <button
                type="button"
                className="btn sec2 s"
                style={{ marginTop: 14 }}
                onClick={() => {
                  setSizes([
                    ...sizes,
                    {
                      key: Math.max(0, ...sizes.map((s) => s.key)) + 1,
                      label: "",
                      price: "",
                      units: "",
                    },
                  ]);
                  setStatus("edited");
                }}
              >
                <Icon name="plus" size={16} />
                Add a size
              </button>
              <div className="g2" style={{ marginTop: 24, alignItems: "end" }}>
                <div className="fld">
                  <label htmlFor="product-stock">Stock label</label>
                  <select
                    id="product-stock"
                    className="in"
                    value={draft.stock}
                    onChange={(e) => edit({ stock: e.target.value as Stock })}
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
                  className={draft.priceOnRequest ? "tick on" : "tick"}
                  role="checkbox"
                  aria-checked={draft.priceOnRequest}
                  onClick={() => edit({ priceOnRequest: !draft.priceOnRequest })}
                >
                  <span className="cb">
                    <Icon name="check" size={14} strokeWidth={2.8} />
                  </span>
                  No public price, shoppers ask
                </button>
              </div>
            </div>
          </section>

          <section className="sec-a">
            <div>
              <h2 className="h3">Specifications</h2>
              <p className="sm mut" style={{ marginTop: 6 }}>
                Empty ones stay out of the shop.
              </p>
            </div>
            <div>
              {draft.specs.map((s, i) => (
                <div
                  className="ar"
                  key={s.label}
                  style={{
                    gridTemplateColumns: "minmax(0,1fr) minmax(0,1.4fr)",
                    gap: 12,
                    padding: "8px 0",
                  }}
                >
                  <label className="b sm" htmlFor={`spec-${i}`}>
                    {s.label}
                  </label>
                  <input
                    id={`spec-${i}`}
                    className="in"
                    placeholder="Add"
                    value={s.value}
                    onChange={(e) =>
                      edit({
                        specs: draft.specs.map((x, j) =>
                          j === i ? { ...x, value: e.target.value } : x,
                        ),
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside>
          <div style={{ position: "sticky", top: 90 }}>
            <h2 className="h3" style={{ marginBottom: 14 }}>
              How shoppers see it
            </h2>
            <div style={{ maxWidth: 280 }}>
              <div
                style={{
                  background: colour?.tile ?? "#F4F6FB",
                  borderRadius: 20,
                  aspectRatio: "1/1.08",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 28,
                  transition: "background .35s",
                }}
              >
                {colour?.image ? (
                  <Pic src={colour.image} style={{ height: "100%", objectFit: "contain" }} />
                ) : (
                  <span className="mut">No photo yet</span>
                )}
              </div>
              <h3 style={{ fontSize: 18, margin: "16px 0 4px" }}>{draft.name || "Name"}</h3>
              <p className="sm mut">{draft.summary}</p>
              <p className="disp" style={{ fontSize: 18, marginTop: 12 }}>
                {!current.priceOnRequest && current.sizes.every((s) => s.price === null)
                  ? "No price yet"
                  : productPrice(current)}
              </p>
            </div>
            <div className="abox" style={{ marginTop: 26 }}>
              <h2 className="h3" style={{ marginBottom: 8 }}>
                Before shoppers can buy
              </h2>
              <ul>
                {checklist.map((c) => (
                  <li className="row" style={{ minHeight: 36, gap: 10 }} key={c.label}>
                    <span className={c.done ? "cb on" : "cb"} style={{ borderRadius: "50%" }}>
                      <Icon name="check" size={13} strokeWidth={2.8} />
                    </span>
                    {c.label}
                    <span className="sr">{c.done ? ", done" : ", to do"}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>
      </div>

      {addingColour && (
        <ColourForm
          taken={draft.colours.map((c) => c.name.toLowerCase())}
          onClose={() => setAddingColour(false)}
          onAdd={(c) => {
            edit({ colours: [...draft.colours, c] });
            setPicked(draft.colours.length);
            setAddingColour(false);
          }}
        />
      )}
    </>
  );
}

/** A soft version of the colour, for the tile behind the photo. */
function tint(hex: string) {
  const soft = [1, 3, 5].map((i) =>
    Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.18 + 244 * 0.82),
  );
  return `#${soft.map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

function ColourForm({
  taken,
  onAdd,
  onClose,
}: {
  taken: string[];
  onAdd: (colour: ProductColour) => void;
  onClose: () => void;
}) {
  const [problem, setProblem] = useState("");
  return (
    <Overlay label="Add a colour" className="dlg" onClose={onClose}>
      <form
        className="stack"
        style={{ gap: 18 }}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const name = String(data.get("name")).trim();
          const swatch = String(data.get("swatch"));
          if (!name) return setProblem("Add a name.");
          if (taken.includes(name.toLowerCase()))
            return setProblem("This product already has that colour.");
          onAdd({ name, swatch, tile: tint(swatch), image: "" });
        }}
      >
        <h2 className="h2">Add a colour</h2>
        <div className="fld">
          <label htmlFor="colour-name">Name</label>
          <input
            id="colour-name"
            name="name"
            className={problem ? "in err" : "in"}
            placeholder="Navy"
            onChange={() => setProblem("")}
          />
          {problem && <span className="hint e">{problem}</span>}
        </div>
        <div className="fld">
          <label htmlFor="colour-swatch">Shade</label>
          <input
            id="colour-swatch"
            name="swatch"
            type="color"
            defaultValue="#262A5C"
            className="in"
            style={{ padding: 6 }}
          />
        </div>
        <div className="row wr">
          <button type="submit" className="btn pri">
            Add colour
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Overlay>
  );
}
