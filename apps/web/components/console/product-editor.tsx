"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MAX_PHOTOS,
  whyNotShowable,
  type AdminBranch,
  type AdminProduct,
  type ShopListItem,
} from "@fonex/shared";
import { toast } from "sonner";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { Pic } from "@/components/fx/pic";
import { apiClient, ApiError } from "@/lib/api-client";
import { centsText, cheapest, cleanPrice, isPhoneSlug, priceText, toCents } from "@/lib/catalogue";
import { colourName } from "@/lib/colour-name";
import { uploadPhoto } from "@/lib/upload-photo";
import { LeaveGuard } from "./leave-guard";
import { messageOf } from "./message-of";
import { PhotoGrid } from "./photo-grid";
import { PhotoStudio } from "./photo-studio";
import {
  blankPhoneSpecs,
  check,
  emptyDraft,
  newKey,
  newSize,
  photoSrc,
  pricesOf,
  sizeLabel,
  splitLabel,
  tidyMemory,
  toDraft,
  type ColourDraft,
  type PhotoDraft,
  type ProductDraft,
  type SizeDraft,
  type SpecDraft,
} from "./product-draft";

const PATH = "/api/admin/products";
const SUMMARY_LIMIT = 120;
const examples: Record<string, string> = { Screen: "6.88-inch HD", Battery: "5000mAh" };

const isPhone = (categories: ShopListItem[], id: string) =>
  isPhoneSlug(categories.find((c) => c.id === id)?.slug);

/** The photos being prepared, and the colour they are for. */
type Studio = { colour: string; files: Blob[]; replaces?: string };

type Loaded = {
  product: AdminProduct | null;
  categories: ShopListItem[];
  brands: ShopListItem[];
  branches: AdminBranch[];
};

export function ProductEditor({ id }: { id: string }) {
  const isNew = id === "new";
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState("");
  const [missing, setMissing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [product, categories, brands, branches] = await Promise.all([
        isNew ? null : apiClient.get<AdminProduct>(`${PATH}/${id}`),
        apiClient.get<ShopListItem[]>("/api/admin/categories"),
        apiClient.get<ShopListItem[]>("/api/admin/brands"),
        apiClient.get<AdminBranch[]>("/api/admin/branches"),
      ]);
      setLoaded({ product, categories, brands, branches });
      setFailed("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return setMissing(true);
      setFailed(messageOf(err, "The product didn’t load. Check your connection and try again."));
    }
  }, [id, isNew]);

  useEffect(() => {
    // State is only set after the request comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // The list links to "#price", which isn't on the page until the product has loaded.
  useEffect(() => {
    if (loaded && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [loaded]);

  if (missing)
    return (
      <div className="empty">
        <h1 className="h2">We can’t find that product</h1>
        <Link href="/admin/products" className="btn pri">
          All products
        </Link>
      </div>
    );
  if (failed)
    return (
      <div className="empty" role="alert">
        <p className="hint e">{failed}</p>
        <button type="button" className="btn sec2" onClick={() => void load()}>
          Try again
        </button>
      </div>
    );
  if (!loaded)
    return (
      <p className="mut" role="status">
        Loading {isNew ? "the form" : "the product"}…
      </p>
    );
  if (!loaded.categories.length)
    return (
      <div className="empty">
        <h1 className="h2">Add a category first</h1>
        <p className="mut">Every product belongs to a category.</p>
        <Link href="/admin/categories" className="btn pri">
          Categories
        </Link>
      </div>
    );
  return <Editor {...loaded} />;
}

function Editor({ product, categories, brands, branches }: Loaded) {
  const router = useRouter();
  const [saved, setSaved] = useState(product);
  const [draft, setDraft] = useState<ProductDraft>(() =>
    product ? toDraft(product) : emptyDraft(categories[0].id),
  );
  const [picked, setPicked] = useState(draft.colours[0]?.key ?? "");
  const [status, setStatus] = useState<"" | "edited" | "saving" | "saved">("");
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [studio, setStudio] = useState<Studio | null>(null);
  const [colourForm, setColourForm] = useState<"" | "add" | "edit">("");
  const [removingColour, setRemovingColour] = useState(false);
  const page = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (Object.keys(problems).length)
      page.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [problems]);

  // The report links straight to the cost price, which isn't on the page until the product loads.
  useEffect(() => {
    if (window.location.hash === "#cost") document.getElementById("cost")?.scrollIntoView();
  }, []);

  function edit(change: Partial<ProductDraft> | ((d: ProductDraft) => Partial<ProductDraft>)) {
    setDraft((d) => ({ ...d, ...(typeof change === "function" ? change(d) : change) }));
    setStatus("edited");
    setProblems({});
  }
  const editSize = (key: string, change: Partial<SizeDraft>) =>
    edit({ sizes: draft.sizes.map((s) => (s.key === key ? { ...s, ...change } : s)) });
  const editColour = (key: string, change: Partial<ColourDraft>) =>
    edit((d) => ({ colours: d.colours.map((c) => (c.key === key ? { ...c, ...change } : c)) }));

  const editSpec = (key: string, change: Partial<SpecDraft>) =>
    edit({ specs: draft.specs.map((s) => (s.key === key ? { ...s, ...change } : s)) });

  /** Uploads run while other things are being edited, so this only touches that one photo. */
  function updatePhoto({ key, file }: PhotoDraft, change: Partial<PhotoDraft>) {
    setDraft((d) => ({
      ...d,
      colours: d.colours.map((c) => ({
        ...c,
        images: c.images.map((p) => (p.key === key && p.file === file ? { ...p, ...change } : p)),
      })),
    }));
  }
  async function upload(photo: PhotoDraft) {
    if (!photo.file) return;
    updatePhoto(photo, { failed: false });
    try {
      updatePhoto(photo, { url: await uploadPhoto(photo.file, "products") });
    } catch {
      updatePhoto(photo, { failed: true });
    }
  }
  function addPhotos(to: ColourDraft, files: File[]) {
    const room = MAX_PHOTOS - to.images.length;
    if (files.length > room)
      toast(`Only ${room} can be added. A colour can have ${MAX_PHOTOS} photos.`);
    setStudio({ colour: to.key, files: files.slice(0, room) });
  }
  async function reopenPhoto(to: ColourDraft, photo: PhotoDraft) {
    try {
      let file = photo.file;
      if (!file) {
        // The copy on the page was loaded without permission to edit it, so skip the browser's cache.
        const res = await fetch(photo.url, { cache: "no-store" });
        if (!res.ok) throw new Error("Not found");
        file = await res.blob();
      }
      setStudio({ colour: to.key, files: [file], replaces: photo.key });
    } catch {
      toast.error("The photo didn’t open. Check your connection and try again.");
    }
  }
  function addPrepared({ colour: to, replaces }: Studio, file: Blob) {
    const photo: PhotoDraft = {
      key: newKey(),
      url: "",
      preview: URL.createObjectURL(file),
      file,
    };
    const place = (images: PhotoDraft[]) =>
      replaces ? images.map((p) => (p.key === replaces ? photo : p)) : [...images, photo];
    edit((d) => ({
      colours: d.colours.map((c) => (c.key === to ? { ...c, images: place(c.images) } : c)),
    }));
    void upload(photo);
  }

  const colour = draft.colours.find((c) => c.key === picked) ?? draft.colours[0];
  const priced = {
    priceOnRequest: draft.priceOnRequest,
    colours: draft.colours,
    sizes: draft.sizes.map((s) => pricesOf(s, draft.onOffer)),
  };
  const lowest = draft.priceOnRequest ? null : cheapest(priced);
  const someOn = draft.colours.some((c) => draft.sizes.some((s) => !c.off.includes(s.key)));
  const noPhotos = draft.colours.filter((c) => !c.images.length);
  const checklist = [
    {
      label: "Name and short description",
      done: Boolean(draft.name.trim() && draft.summary.trim()),
    },
    { label: "At least one colour", done: draft.colours.length > 0 },
    { label: "At least one photo", done: draft.colours.some((c) => c.images.length > 0) },
    {
      label: "A price for each version",
      done: draft.priceOnRequest || priced.sizes.every((s) => s.priceCents !== null),
    },
    { label: "Something switched on to order", done: someOn },
  ];

  const phone = isPhone(categories, draft.categoryId);
  const labelOf = (s: SizeDraft) => sizeLabel(s, phone);

  /** A new product starts with the phone list, which only makes sense for phones. */
  function changeCategory(categoryId: string) {
    const untouched = !saved && draft.specs.every((s) => !s.value.trim() && !s.custom);
    const nextIsPhone = isPhone(categories, categoryId);
    edit({
      categoryId,
      ...(nextIsPhone === phone
        ? {}
        : {
            sizes: draft.sizes.map((s) => ({ ...s, ...splitLabel(labelOf(s), nextIsPhone) })),
          }),
      ...(untouched ? { specs: nextIsPhone ? blankPhoneSpecs() : [] } : {}),
    });
  }

  async function save() {
    if (status === "saving") return;
    const waiting = draft.colours.find((c) => c.images.some((p) => !p.url));
    if (waiting) {
      setPicked(waiting.key);
      toast.error(
        waiting.images.some((p) => p.failed)
          ? `A photo of ${waiting.name} didn’t upload. Try it again or remove it, then save.`
          : "Photos are still uploading. Save when they’re done.",
      );
      return;
    }
    // An unfinished product is still saved, but stays out of the shop.
    const notReady = draft.visible ? whyNotShowable(priced) : null;
    const result = check(notReady ? { ...draft, visible: false } : draft, phone);
    if ("problems" in result) return setProblems(result.problems);
    setStatus("saving");
    try {
      const next = saved
        ? await apiClient.put<AdminProduct>(`${PATH}/${saved.id}`, result.input)
        : await apiClient.post<AdminProduct>(PATH, result.input);
      const nextDraft = toDraft(next);
      const at = draft.colours.findIndex((c) => c.key === colour?.key);
      setSaved(next);
      setDraft(nextDraft);
      setPicked(nextDraft.colours[at]?.key ?? "");
      setStatus("saved");
      if (notReady) toast(`Saved, but kept out of the shop. ${notReady}.`);
      else toast.success(`${next.name} saved`);
      if (!saved) router.replace(`/admin/products/${next.id}`);
    } catch (err) {
      setStatus("edited");
      toast.error(messageOf(err, "The product wasn’t saved. Try again."));
    }
  }

  const problem = (path: string) =>
    problems[path] && (
      <span className="hint e" id={`problem-${path}`} key={path}>
        {problems[path]}
      </span>
    );
  /** Marks a field that has a problem, and links it to the message. */
  const field = (path: string, className = "in") => ({
    className: problems[path] ? `${className} err` : className,
    "aria-invalid": Boolean(problems[path]),
    "aria-describedby": problems[path] ? `problem-${path}` : undefined,
  });
  const text = (key: "code" | "warranty" | "tag", label: string, hint: string, max: number) => (
    <div className="fld">
      <label htmlFor={`product-${key}`}>{label}</label>
      <input
        id={`product-${key}`}
        {...field(key)}
        maxLength={max}
        value={draft[key]}
        onChange={(e) => edit({ [key]: e.target.value })}
      />
      {problem(key) || <span className="hint">{hint}</span>}
    </div>
  );
  const tick = (key: "priceOnRequest" | "preOrder", label: string) => (
    <button
      type="button"
      className={draft[key] ? "tick on" : "tick"}
      role="checkbox"
      aria-checked={draft[key]}
      onClick={() => edit({ [key]: !draft[key] })}
    >
      <span className={draft[key] ? "cb on" : "cb"}>
        <Icon name="check" size={14} strokeWidth={2.8} />
      </span>
      {label}
    </button>
  );

  return (
    <div ref={page} inert={status === "saving"}>
      <LeaveGuard active={status === "edited"} />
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
          <span className={`no-m ${saved?.visible ? "tag g" : "tag m"}`}>
            {saved?.visible ? "In shop" : "Hidden"}
          </span>
        </div>
        <div className="row">
          <span className="sm mut no-m" role="status">
            {status === "edited" ? "Not saved yet" : status === "saved" ? "Saved" : ""}
          </span>
          <button type="button" className="btn pri" onClick={() => void save()}>
            {status === "saving" ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>

      {Object.keys(problems).length > 0 && (
        <p className="hint e" role="alert" style={{ marginBottom: 20 }}>
          Not saved yet. {[...new Set(Object.values(problems))].join(". ")}.
        </p>
      )}

      <div className="editor">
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
                  {...field("name")}
                  maxLength={120}
                  value={draft.name}
                  onChange={(e) => edit({ name: e.target.value })}
                />
                {problem("name")}
              </div>
              <div className="g2">
                <div className="fld">
                  <label htmlFor="product-category">Category</label>
                  <select
                    id="product-category"
                    {...field("categoryId")}
                    value={draft.categoryId}
                    onChange={(e) => changeCategory(e.target.value)}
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
                  <select
                    id="product-brand"
                    {...field("brandId")}
                    value={draft.brandId}
                    onChange={(e) => edit({ brandId: e.target.value })}
                  >
                    <option value="">No brand</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="fld">
                <label htmlFor="product-summary">Short description</label>
                <input
                  id="product-summary"
                  {...field("summary")}
                  maxLength={SUMMARY_LIMIT}
                  value={draft.summary}
                  onChange={(e) => edit({ summary: e.target.value })}
                />
                <span className="hint">
                  Shown under the name. {Math.max(0, SUMMARY_LIMIT - draft.summary.length)}{" "}
                  characters left.
                </span>
              </div>
              <div className="fld">
                <label htmlFor="product-description">Full description</label>
                <textarea
                  id="product-description"
                  {...field("description")}
                  maxLength={5000}
                  value={draft.description}
                  onChange={(e) => edit({ description: e.target.value })}
                />
              </div>
              <div className="g2">
                {text("warranty", "Warranty", "Such as “12 months”. Shoppers see this.", 120)}
                {text("code", "Product code", "Your own code. Shoppers never see it.", 60)}
              </div>
              <div className="g2">
                {phone && (
                  <div className="fld">
                    <label htmlFor="product-tier">Phone range</label>
                    <select
                      id="product-tier"
                      className="in"
                      value={draft.tier}
                      onChange={(e) => edit({ tier: e.target.value as ProductDraft["tier"] })}
                    >
                      <option value="">None</option>
                      <option value="flagship">Flagship</option>
                      <option value="mid_range">Mid-range</option>
                    </select>
                    <span className="hint">Lists it under that link in the shop menu.</span>
                  </div>
                )}
                {text("tag", "Label on the photo", "Optional, such as “New”.", 40)}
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
                Shoppers see them in this order.
              </p>
            </div>
            <div>
              <div className="chips wrap-chips">
                {draft.colours.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    className={c === colour ? "chip ln on" : "chip"}
                    style={{ minHeight: 42 }}
                    aria-pressed={c === colour}
                    onClick={() => setPicked(c.key)}
                  >
                    <span className="mini-sw" style={{ background: c.swatch }} />
                    {c.name}
                  </button>
                ))}
                <button
                  type="button"
                  className="chip"
                  style={{ minHeight: 42, color: "#1A1C74" }}
                  onClick={() => setColourForm("add")}
                >
                  <Icon name="plus" size={16} />
                  Colour
                </button>
              </div>
              {colour && (
                <PhotoGrid
                  key={colour.key}
                  colour={colour}
                  onAdd={(files) => addPhotos(colour, files)}
                  onEdit={(photo) => void reopenPhoto(colour, photo)}
                  onChange={(images) => editColour(colour.key, { images })}
                  onRetry={(photo) => void upload(photo)}
                />
              )}
              {noPhotos.length > 0 && noPhotos.length < draft.colours.length && (
                <p className="hint" style={{ marginTop: 6 }}>
                  No photo yet: {noPhotos.map((c) => c.name).join(", ")}.
                </p>
              )}
              {colour ? (
                <div className="row wr" style={{ marginTop: 10, gap: 20 }}>
                  <button
                    type="button"
                    className="link sm"
                    style={{ minHeight: 32 }}
                    onClick={() => setColourForm("edit")}
                  >
                    Edit {colour.name}
                  </button>
                  <button
                    type="button"
                    className="link sm"
                    style={{ minHeight: 32 }}
                    onClick={() => setRemovingColour(true)}
                  >
                    Remove {colour.name}
                  </button>
                </div>
              ) : (
                <p className="mut" style={{ marginTop: 14 }}>
                  Add at least one, even when the product comes in a single colour.
                </p>
              )}
            </div>
          </section>

          <section className="sec-a" id="price" style={{ scrollMarginTop: 90 }}>
            <div>
              <h2 className="h3">Price and availability</h2>
              <p className="sm mut" style={{ marginTop: 6 }}>
                {phone
                  ? "One row for each version you sell, such as 4GB with 64GB."
                  : "One row for each version, such as 20W and 33W."}
              </p>
            </div>
            <div>
              <div className={phone ? "ar size-row phone hdr" : "ar size-row hdr"}>
                {phone && <span>RAM</span>}
                <span>{phone ? "Storage" : "Version"}</span>
                <span>Price</span>
                <span />
              </div>
              {draft.sizes.map((s, i) => {
                const text = (key: "ram" | "storage", label: string, example: string) => (
                  <input
                    {...(key === "storage" ? field(`sizes.${i}.label`) : { className: "in" })}
                    aria-label={label}
                    placeholder={example}
                    maxLength={30}
                    value={s[key]}
                    onChange={(e) => editSize(s.key, { [key]: e.target.value })}
                    onBlur={() => {
                      const tidy = tidyMemory(s[key]);
                      if (phone && tidy !== s[key]) editSize(s.key, { [key]: tidy });
                    }}
                  />
                );
                return (
                  <div key={s.key}>
                    <div className={phone ? "ar size-row phone" : "ar size-row"}>
                      {phone && text("ram", "RAM", "4GB")}
                      {phone
                        ? text("storage", "Storage", "64GB")
                        : text(
                            "storage",
                            "Version",
                            draft.sizes.length === 1 ? "Only one version" : "20W",
                          )}
                      <input
                        {...field(
                          `sizes.${i}.priceCents`,
                          !s.price && !draft.priceOnRequest ? "in pin none" : "in",
                        )}
                        aria-label="Price in dollars"
                        placeholder={draft.priceOnRequest ? "On request" : "$"}
                        disabled={draft.priceOnRequest}
                        value={draft.priceOnRequest ? "" : s.price}
                        onChange={(e) => editSize(s.key, { price: cleanPrice(e.target.value) })}
                        inputMode="decimal"
                      />
                      {draft.sizes.length > 1 ? (
                        <button
                          type="button"
                          className="ib"
                          style={{ width: 40 }}
                          aria-label={`Remove ${labelOf(s) || "this version"}`}
                          onClick={() => edit({ sizes: draft.sizes.filter((x) => x !== s) })}
                        >
                          <Icon name="x" size={18} />
                        </button>
                      ) : (
                        <span />
                      )}
                    </div>
                    {problem(`sizes.${i}.label`)}
                    {problem(`sizes.${i}.priceCents`)}
                  </div>
                );
              })}
              <button
                type="button"
                className="btn sec2 s"
                style={{ marginTop: 14 }}
                onClick={() => edit({ sizes: [...draft.sizes, newSize()] })}
              >
                <Icon name="plus" size={16} />
                Add a version
              </button>
              <div style={{ marginTop: 14 }}>
                {tick("priceOnRequest", "No public price, shoppers ask")}
                {tick("preOrder", "Arriving soon: customers can order it before you have it")}
              </div>

              <div className="row between wr" style={{ marginTop: 24 }}>
                <h3 className="b">What shoppers can order now</h3>
                {draft.colours.length > 0 && (
                  <button
                    type="button"
                    className="btn sec2 s"
                    onClick={() =>
                      edit({
                        colours: draft.colours.map((c) => ({
                          ...c,
                          off: someOn ? draft.sizes.map((s) => s.key) : [],
                        })),
                      })
                    }
                  >
                    {someOn ? "Turn all off" : "Turn all on"}
                  </button>
                )}
              </div>
              {draft.colours.length === 0 && (
                <p className="mut" style={{ marginTop: 8 }}>
                  Add a colour first.
                </p>
              )}
              {draft.colours.map((c) => (
                <div className="ar switch-row" key={c.key}>
                  <span className="row b sm" style={{ gap: 10, minWidth: 0 }}>
                    <span className="mini-sw" style={{ background: c.swatch }} />
                    {c.name}
                  </span>
                  <div className="switches">
                    {draft.sizes.map((s) => {
                      const on = !c.off.includes(s.key);
                      const size = labelOf(s) || (draft.sizes.length > 1 ? "Unnamed version" : "");
                      return (
                        <label key={s.key} className="row sm" style={{ gap: 10 }}>
                          <button
                            type="button"
                            className={on ? "tgl on" : "tgl"}
                            role="switch"
                            aria-checked={on}
                            aria-label={`${c.name}${size && ` ${size}`} can be ordered`}
                            onClick={() =>
                              editColour(c.key, {
                                off: on ? [...c.off, s.key] : c.off.filter((k) => k !== s.key),
                              })
                            }
                          />
                          {size || (on ? "On" : "Off")}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {!draft.priceOnRequest && (
            <section className="sec-a">
              <div>
                <h2 className="h3">Offer</h2>
                <p className="sm mut" style={{ marginTop: 6 }}>
                  A lower price until you turn it off.
                </p>
              </div>
              <div>
                <div className="row between">
                  <span>
                    <b>Put this product on offer</b>
                    <br />
                    <span className="sm mut">Shoppers see the normal price crossed out.</span>
                  </span>
                  <button
                    type="button"
                    className={draft.onOffer ? "tgl on" : "tgl"}
                    role="switch"
                    aria-checked={draft.onOffer}
                    aria-label="Put this product on offer"
                    onClick={() => edit({ onOffer: !draft.onOffer })}
                  />
                </div>
                {draft.onOffer && (
                  <div style={{ marginTop: 14 }}>
                    <div className="ar offer-row hdr">
                      <span>Version</span>
                      <span>Normal price</span>
                      <span>Offer price</span>
                    </div>
                    {draft.sizes.map((s, i) => {
                      const name =
                        labelOf(s) || (draft.sizes.length > 1 ? "Unnamed version" : "Only one");
                      const normal = toCents(s.price);
                      return (
                        <div key={s.key}>
                          <div className="ar offer-row">
                            <b className="sm">{name}</b>
                            <span className={normal ? undefined : "mut"}>
                              {normal ? centsText(normal) : "Not set"}
                            </span>
                            <input
                              {...field(`sizes.${i}.offer`)}
                              aria-label={`Offer price of ${name} in dollars`}
                              placeholder="$"
                              inputMode="decimal"
                              value={s.offer}
                              onChange={(e) =>
                                editSize(s.key, { offer: cleanPrice(e.target.value) })
                              }
                            />
                          </div>
                          {problem(`sizes.${i}.offer`)}
                        </div>
                      );
                    })}
                    {draft.sizes.length > 1 && (
                      <p className="hint" style={{ marginTop: 12 }}>
                        Leave one empty to keep its normal price.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          {!draft.priceOnRequest && (
            <section className="sec-a" id="cost" style={{ scrollMarginTop: 90 }}>
              <div>
                <h2 className="h3">Cost and profit</h2>
                <p className="sm mut" style={{ marginTop: 6 }}>
                  What you pay for one. Only your team sees this, and it fills in the profit in your
                  reports.
                </p>
              </div>
              <div>
                <div className="ar offer-row hdr">
                  <span>Version</span>
                  <span>Cost price</span>
                  <span>You earn</span>
                </div>
                {draft.sizes.map((s, i) => {
                  const name =
                    labelOf(s) || (draft.sizes.length > 1 ? "Unnamed version" : "Only one");
                  const sold = pricesOf(s, draft.onOffer).priceCents;
                  const cost = toCents(s.cost);
                  const earn = sold !== null && cost !== null ? sold - cost : null;
                  return (
                    <div key={s.key}>
                      <div className="ar offer-row">
                        <b className="sm">{name}</b>
                        <input
                          {...field(`sizes.${i}.costCents`)}
                          aria-label={`Cost price of ${name} in dollars`}
                          placeholder="$"
                          inputMode="decimal"
                          value={s.cost}
                          onChange={(e) => editSize(s.key, { cost: cleanPrice(e.target.value) })}
                        />
                        <span className={earn === null ? "mut" : earn > 0 ? "earn up" : "earn dn"}>
                          {earn === null
                            ? cost === null
                              ? "Not set"
                              : "Add a price"
                            : earn >= 0
                              ? `${centsText(earn)}, ${Math.round((earn / sold!) * 100)}%`
                              : `You lose ${centsText(-earn)}`}
                        </span>
                      </div>
                      {problem(`sizes.${i}.costCents`)}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="sec-a">
            <div>
              <h2 className="h3">Where can people find it?</h2>
              <p className="sm mut" style={{ marginTop: 6 }}>
                Tap every branch that has it. Shoppers see them on its page.
              </p>
            </div>
            <div>
              <div className="places-pick">
                {branches.map((b) => {
                  const on = draft.branchIds.includes(b.id);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className={on ? "on" : undefined}
                      aria-pressed={on}
                      onClick={() =>
                        edit((d) => ({
                          branchIds: on
                            ? d.branchIds.filter((x) => x !== b.id)
                            : [...d.branchIds, b.id],
                        }))
                      }
                    >
                      <Icon name="store" size={22} />
                      <span>
                        <b>{b.name}</b>
                        <span className="sm">{b.city}</span>
                        {!b.active && (
                          <span className="sm">Shoppers don’t see this branch yet</span>
                        )}
                      </span>
                      <span className="sm say">
                        <Icon name={on ? "check" : "plus"} size={16} strokeWidth={2.4} />
                        {on ? "It’s here" : "Put it here"}
                      </span>
                    </button>
                  );
                })}
              </div>
              {branches.length === 0 && (
                <p className="mut">
                  No branches yet. <Link href="/admin/branches/new">Add your first one</Link>
                </p>
              )}
              {branches.length > 0 && draft.branchIds.length === 0 && (
                <p className="hint" style={{ marginTop: 12 }}>
                  Not in a branch yet. Shoppers can still order it, but won’t see where it is.
                </p>
              )}
            </div>
          </section>

          <section className="sec-a">
            <div>
              <h2 className="h3">Specifications</h2>
              <p className="sm mut" style={{ marginTop: 6 }}>
                Empty ones stay out of the shop. Shoppers can sort by screen and battery.
              </p>
            </div>
            <div>
              {draft.specs.map((s) => (
                <div className="ar spec-row" key={s.key}>
                  {s.custom ? (
                    <input
                      className="in"
                      aria-label="Specification name"
                      placeholder="Name, such as “Weight”"
                      maxLength={60}
                      value={s.label}
                      onChange={(e) => editSpec(s.key, { label: e.target.value })}
                    />
                  ) : (
                    <label className="b sm" htmlFor={`spec-${s.key}`}>
                      {s.label}
                    </label>
                  )}
                  <input
                    id={`spec-${s.key}`}
                    className="in"
                    aria-label={s.custom ? "Specification" : undefined}
                    placeholder={examples[s.label] ?? "Add"}
                    maxLength={300}
                    value={s.value}
                    onChange={(e) => editSpec(s.key, { value: e.target.value })}
                  />
                  <button
                    type="button"
                    className="ib"
                    style={{ width: 40 }}
                    aria-label={`Remove ${s.label || "this specification"}`}
                    onClick={() => edit({ specs: draft.specs.filter((x) => x !== s) })}
                  >
                    <Icon name="x" size={18} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="btn sec2 s"
                style={{ marginTop: 14 }}
                onClick={() =>
                  edit({
                    specs: [...draft.specs, { key: newKey(), label: "", value: "", custom: true }],
                  })
                }
              >
                <Icon name="plus" size={16} />
                Add a specification
              </button>
            </div>
          </section>
        </div>

        <aside>
          <div className="side">
            <h2 className="h3">How shoppers see it</h2>
            <div>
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
                {colour?.images[0] ? (
                  <Pic
                    src={photoSrc(colour.images[0])}
                    style={{ height: "100%", objectFit: "contain" }}
                  />
                ) : (
                  <span className="mut">No photo yet</span>
                )}
              </div>
              <h3 style={{ fontSize: 18, margin: "16px 0 4px" }}>{draft.name || "Name"}</h3>
              <p className="sm mut">{draft.summary}</p>
              <p className="disp" style={{ fontSize: 18, marginTop: 12 }}>
                {priceText(priced)}
                {lowest?.oldPriceCents && lowest.oldPriceCents > lowest.priceCents! && (
                  <s className="mut" style={{ marginLeft: 10, fontSize: 15 }}>
                    <span className="sr">Old price </span>
                    {centsText(lowest.oldPriceCents)}
                  </s>
                )}
              </p>
            </div>
            <div className="abox">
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

      {studio && (
        <PhotoStudio
          photos={studio.files}
          tile={draft.colours.find((c) => c.key === studio.colour)?.tile ?? null}
          onUse={(photo) => addPrepared(studio, photo)}
          onClose={() => setStudio(null)}
        />
      )}
      {removingColour && colour && (
        <Overlay label="Remove colour" className="dlg" onClose={() => setRemovingColour(false)}>
          <h2 className="h2">Remove {colour.name}?</h2>
          <p className="mut" style={{ margin: "12px 0 22px" }}>
            {colour.images.length === 0
              ? "It’s deleted for good when you save the product."
              : `${colour.name} and its ${colour.images.length === 1 ? "photo" : `${colour.images.length} photos`} are deleted for good when you save the product.`}
          </p>
          <div className="row wr">
            <button
              type="button"
              className="btn sec2"
              style={{ color: "#B3261E" }}
              onClick={() => {
                edit((d) => ({ colours: d.colours.filter((c) => c.key !== colour.key) }));
                setRemovingColour(false);
              }}
            >
              Remove colour
            </button>
            <button type="button" className="btn" onClick={() => setRemovingColour(false)}>
              Keep it
            </button>
          </div>
        </Overlay>
      )}
      {colourForm && (
        <ColourForm
          initial={colourForm === "edit" ? colour : undefined}
          others={draft.colours.filter((c) => colourForm === "add" || c !== colour)}
          onClose={() => setColourForm("")}
          onSave={(change) => {
            if (colourForm === "edit" && colour) editColour(colour.key, change);
            else {
              const added = { key: newKey(), images: [], off: [], ...change };
              edit({ colours: [...draft.colours, added] });
              setPicked(added.key);
            }
            setColourForm("");
          }}
        />
      )}
    </div>
  );
}

/** "262a5c", "#262A5C" and "#fff" all work. Gives "#262A5C", or null when it isn't a hex code. */
function toHex(value: string) {
  const digits = value.trim().replace(/^#/, "").toUpperCase();
  if (/^[\dA-F]{6}$/.test(digits)) return `#${digits}`;
  return /^[\dA-F]{3}$/.test(digits) ? `#${digits.replace(/./g, "$&$&")}` : null;
}

/** A soft version of the colour, for the tile behind the photo. */
function tint(hex: string) {
  const soft = [1, 3, 5].map((i) =>
    Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.18 + 244 * 0.82),
  );
  return `#${soft.map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

function ColourForm({
  initial,
  others,
  onSave,
  onClose,
}: {
  initial?: ColourDraft;
  others: ColourDraft[];
  onSave: (colour: Pick<ColourDraft, "name" | "swatch" | "tile">) => void;
  onClose: () => void;
}) {
  const [code, setCode] = useState(initial?.swatch ?? "#262A5C");
  const [problem, setProblem] = useState("");
  const title = initial ? "Edit colour" : "Add a colour";
  const hex = toHex(code);
  const name =
    initial && code === initial.swatch
      ? initial.name
      : hex &&
        colourName(
          hex,
          others.map((c) => c.name),
        );

  function change(value: string) {
    setCode(value);
    setProblem("");
  }

  return (
    <Overlay label={title} className="dlg" onClose={onClose}>
      <form
        className="stack"
        style={{ gap: 18 }}
        onSubmit={(e) => {
          e.preventDefault();
          if (initial && code === initial.swatch) return onClose();
          if (!hex || !name) return setProblem("Enter a hex code, such as #262A5C.");
          if (others.some((c) => toHex(c.swatch) === hex))
            return setProblem("This product already has that colour.");
          onSave({ name, swatch: hex, tile: tint(hex) });
        }}
      >
        <h2 className="h2">{title}</h2>
        <div className="fld">
          <label htmlFor="colour-code">Hex code</label>
          <div className="row" style={{ gap: 10 }}>
            <input
              type="color"
              aria-label="Pick a colour"
              value={(hex ?? "#888888").toLowerCase()}
              onChange={(e) => change(e.target.value.toUpperCase())}
              className="in"
              style={{ padding: 6, width: 64, flex: "none" }}
            />
            <input
              id="colour-code"
              className={problem ? "in err" : "in"}
              aria-invalid={Boolean(problem)}
              aria-describedby={problem ? "colour-problem" : "colour-hint"}
              placeholder="#262A5C"
              autoComplete="off"
              spellCheck={false}
              value={code}
              onChange={(e) => change(e.target.value)}
            />
          </div>
          {problem ? (
            <span className="hint e" id="colour-problem" role="alert">
              {problem}
            </span>
          ) : (
            <span className="hint" id="colour-hint">
              {name ? `Shoppers will see “${name}”.` : "Pick a colour, or type its code."}
            </span>
          )}
        </div>
        <div className="row wr">
          <button type="submit" className="btn pri">
            {initial ? "Save colour" : "Add colour"}
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Overlay>
  );
}
