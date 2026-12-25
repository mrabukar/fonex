"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/fx/icon";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { Quantity } from "@/components/fx/quantity";
import { addWithNotice } from "@/components/shop/add-to-cart";
import { ProductCard } from "@/components/shop/product-card";
import { StockLabel } from "@/components/shop/stock-label";
import { WhatsAppLink } from "@/components/shop/whatsapp-link";
import { price } from "@/lib/format";
import { useHydrated } from "@/lib/mock/create-store";
import { deliveryOptions } from "@/lib/mock/settings";
import {
  canBuy,
  lowestPrice,
  toggleWishlist,
  unitLimit,
  useCategories,
  useReviews,
  useShopProducts,
  useWishlist,
} from "@/lib/mock/stores";
import type { Product } from "@/lib/mock/types";
import { AddedDrawer } from "./added-drawer";
import { CompareTable } from "./compare-table";
import { Reviews, Stars } from "./reviews";

export function ProductPage({ id }: { id: string }) {
  const products = useShopProducts();
  const hydrated = useHydrated();
  const product = products.find((p) => p.id === id);

  if (!product) {
    // A product made in the admin only exists in this browser, so wait for it before saying no.
    if (!hydrated) return <div style={{ minHeight: "80vh" }} />;
    return (
      <div className="wrap empty" style={{ paddingBlock: 96 }}>
        <Orbit style={{ width: 150, color: "#C6CEE4" }} />
        <h1 className="h2">We can’t find that product</h1>
        <p className="mut">It may have been taken off the shop.</p>
        <Link href="/products" className="btn pri">
          See all products
        </Link>
      </div>
    );
  }
  return <Details product={product} products={products} />;
}

function Details({ product, products }: { product: Product; products: Product[] }) {
  const router = useRouter();
  const category = useCategories().find((c) => c.id === product.categoryId);
  const saved = useWishlist().includes(product.id);
  const reviews = useReviews().filter((r) => r.productId === product.id);
  const [colourIndex, setColourIndex] = useState(0);
  const [photo, setPhoto] = useState<string | null>(null);
  const [sizeLabel, setSizeLabel] = useState(product.sizes[0]?.label ?? "");
  const [wanted, setWanted] = useState(1);
  const [added, setAdded] = useState(0);

  const colour = product.colours[colourIndex] ?? product.colours[0];
  const size = product.sizes.find((s) => s.label === sizeLabel) ?? product.sizes[0];
  const cost = product.priceOnRequest ? null : (size?.price ?? null);
  const limit = unitLimit(product, size?.label ?? "");
  const quantity = Math.max(1, Math.min(wanted, limit));
  const buyable = canBuy(product) && cost !== null;
  const soldOut = buyable && limit < 1;
  const addLabel = soldOut
    ? size?.label
      ? `${size.label} is sold out`
      : "Sold out"
    : product.stock === "pre_order"
      ? "Pre-order"
      : "Add to cart";
  const shownPrice =
    cost === null
      ? lowestPrice(product) === null
        ? "Price on request"
        : "Not priced yet"
      : price(cost);

  // One thumbnail per photo. Colours that share a group photo share a thumbnail.
  const thumbs = product.colours.flatMap((c, i) =>
    [c.image, ...(c.moreImages ?? [])].map((image) => ({
      image,
      tile: c.tile,
      colour: i,
      name: c.name,
    })),
  );
  const photos = thumbs.filter((t, i) => thumbs.findIndex((x) => x.image === t.image) === i);
  const shown = photo ?? colour.image;

  const line = { productId: product.id, colour: colour.name, size: size?.label ?? "", quantity };
  const add = () => setAdded(addWithNotice(line));
  const question = `Hi Fonex, I have a question about the ${product.name} (${[colour.name, size?.label].filter(Boolean).join(", ")}).`;

  const specs = product.specs.filter((s) => s.value);
  const highlights = [
    product.screenInches && { value: `${product.screenInches}″`, unit: "", label: "Screen" },
    {
      value: product.specs.find((s) => s.label === "Main camera")?.value.split(" ")[0] ?? "",
      unit: "",
      label: "Main camera",
    },
    product.batteryMah && { value: String(product.batteryMah), unit: "mAh", label: "Battery" },
  ].filter((h): h is { value: string; unit: string; label: string } => Boolean(h && h.value));

  const related = [
    ...products.filter((p) => p.categoryId === "audio"),
    ...products.filter((p) => p.categoryId === product.categoryId),
    ...products,
  ]
    .filter((p, i, all) => p.id !== product.id && all.indexOf(p) === i && canBuy(p))
    .slice(0, 4);

  return (
    <>
      <section className="wrap pdpsec" style={{ paddingBlock: "28px 64px" }}>
        <nav aria-label="Breadcrumb" className="sm mut no-m" style={{ marginBottom: 20 }}>
          <Link href="/">Home</Link> /{" "}
          <Link href={`/products?category=${product.categoryId}`}>{category?.name ?? "Shop"}</Link>{" "}
          / {product.name}
        </nav>
        <div className="pdp">
          <div>
            <div className="stagep" style={{ background: colour.tile }}>
              {!product.bleed && <Orbit />}
              <Pic src={shown} alt={`${product.name} in ${colour.name.toLowerCase()}`} eager />
            </div>
            {photos.length > 1 && (
              <div className="ths" role="group" aria-label="Product photos">
                {photos.map((t) => (
                  <button
                    key={t.image}
                    type="button"
                    className={t.image === shown ? "on" : undefined}
                    style={{ background: t.tile }}
                    aria-label={`Photo, ${t.name.toLowerCase()}`}
                    aria-pressed={t.image === shown}
                    onClick={() => {
                      if (colour.image !== t.image) setColourIndex(t.colour);
                      setPhoto(t.image);
                    }}
                  >
                    <Pic src={t.image} />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="stack" style={{ gap: 22 }}>
            <div className="row between">
              {product.brand === "KXD" ? (
                <Pic src="/shop/kxd.webp" alt="KXD" style={{ height: 17 }} />
              ) : (
                <span className="b mut">
                  {product.brand === "Other" ? category?.name : product.brand}
                </span>
              )}
              <button
                type="button"
                className="ib"
                aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
                aria-pressed={saved}
                onClick={() => toggleWishlist(product.id)}
              >
                <Icon name="heart" size={24} strokeWidth={2} filled={saved} />
              </button>
            </div>
            <h1 className="h1" style={{ marginTop: -14 }}>
              {product.name}
            </h1>
            <div className="row wr" style={{ gap: "8px 14px" }}>
              {reviews.length > 0 && (
                <Stars value={reviews.reduce((n, r) => n + r.stars, 0) / reviews.length} />
              )}
              <a href="#reviews" className="sm link">
                {reviews.length
                  ? `${reviews.length} ${reviews.length === 1 ? "review" : "reviews"}`
                  : "No reviews yet"}
              </a>
            </div>
            <p className="lead">{product.description}</p>
            <div className="row between wr">
              <strong className="disp" style={{ fontSize: cost === null ? 24 : 34 }}>
                {shownPrice}
              </strong>
              <StockLabel stock={product.stock} />
            </div>
            <div>
              <p className="lab" style={{ marginBottom: 12 }}>
                Colour: <span style={{ fontWeight: 500 }}>{colour.name}</span>
              </p>
              <div className="row wr" style={{ gap: 16, paddingLeft: 4 }}>
                {product.colours.map((c, i) => (
                  <button
                    key={c.name}
                    type="button"
                    className={i === colourIndex ? "sw l on" : "sw l"}
                    style={{ background: c.swatch }}
                    aria-label={c.name}
                    aria-pressed={i === colourIndex}
                    onClick={() => {
                      setColourIndex(i);
                      setPhoto(null);
                    }}
                  />
                ))}
              </div>
            </div>
            {product.sizes.length > 0 && product.sizes.some((s) => s.label) && (
              <div>
                <p className="lab" style={{ marginBottom: 10 }}>
                  Memory and storage
                </p>
                <div className="row wr" style={{ gap: 10 }}>
                  {product.sizes.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      className={s === size ? "chip ln on" : "chip ln"}
                      aria-pressed={s === size}
                      onClick={() => setSizeLabel(s.label)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {buyable ? (
              <>
                <div className="row" style={{ alignItems: "stretch" }}>
                  <Quantity value={quantity} onChange={setWanted} max={limit} tall />
                  <button
                    type="button"
                    className="btn pri"
                    style={{ flex: 1 }}
                    disabled={soldOut}
                    onClick={add}
                  >
                    {addLabel}
                  </button>
                </div>
                {!soldOut && limit <= 5 && (
                  <p className="sm b" style={{ color: "var(--warn)", marginTop: -10 }}>
                    Only {limit} left{size?.label ? ` in ${size.label}` : ""}
                  </p>
                )}
                <button
                  type="button"
                  className="btn amb"
                  disabled={soldOut}
                  onClick={() => {
                    addWithNotice(line);
                    router.push("/checkout");
                  }}
                >
                  Buy now
                </button>
              </>
            ) : (
              <Link href={`/contact?product=${product.id}`} className="btn pri">
                {product.stock === "out_of_stock" ? "Ask when it’s back" : "Ask for the price"}
              </Link>
            )}
            <WhatsAppLink message={question}>Ask about it on WhatsApp</WhatsAppLink>
            <ul
              className="stack sm"
              style={{ gap: 14, borderTop: "1px solid #DDE2EE", paddingTop: 22 }}
            >
              <li className="row" style={{ alignItems: "flex-start" }}>
                <Icon name="shield" />
                <span>
                  <b>Genuine.</b> Sourced directly and quality-checked.
                </span>
              </li>
              <li className="row" style={{ alignItems: "flex-start" }}>
                <Icon name="truck" />
                <span>
                  <b>Delivery.</b> {deliveryOptions.deliver.note}
                </span>
              </li>
              <li className="row" style={{ alignItems: "flex-start" }}>
                <Icon name="wrench" />
                <span>
                  <b>After-sales support.</b> Spare parts and service after you buy.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {highlights.length === 3 && (
        <section className="wrap">
          <div className="big3">
            {highlights.map((h) => (
              <div key={h.label}>
                <strong className="disp">
                  {h.value}
                  <span style={{ fontSize: ".5em" }}>{h.unit}</span>
                </strong>
                <p className="mut">{h.label}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="wrap sec">
        <div className="why">
          {product.id === "kxd-a5" ? (
            <div className="stack" style={{ gap: 18 }}>
              <h2 className="h2">Built for full days</h2>
              <p className="lead">
                The KXD A5 pairs a large HD display with a high-capacity battery, so calls, video
                and messages keep going. The flat back and wide camera deck come in black, white,
                navy and orange.
              </p>
              <Pic
                src="/shop/a5-group.webp"
                alt="KXD A5 in four colours"
                style={{ marginTop: 16, width: "100%", maxWidth: 560 }}
              />
            </div>
          ) : (
            <div className="stack" style={{ gap: 18 }}>
              <h2 className="h2">About the {product.name}</h2>
              <p className="lead">{product.description}</p>
            </div>
          )}
          <div>
            <h2 className="h3" style={{ marginBottom: 14 }}>
              Specifications
            </h2>
            <table className="tb">
              <tbody>
                {[
                  ...specs,
                  { label: "Colours", value: product.colours.map((c) => c.name).join(", ") },
                  ...(product.sizes.some((s) => s.label)
                    ? [
                        {
                          label: "Memory and storage",
                          value: product.sizes.map((s) => s.label).join(", "),
                        },
                      ]
                    : []),
                ].map((s) => (
                  <tr key={s.label}>
                    <th scope="row">{s.label}</th>
                    <td>{s.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {product.categoryId === "phones" && <CompareTable product={product} products={products} />}
      <Reviews product={product} reviews={reviews} />

      {related.length > 0 && (
        <section className="wrap sec" style={{ paddingBottom: 80 }}>
          <div className="head">
            <h2 className="h2">Goes well with it</h2>
          </div>
          <div className="rail">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {buyable && (
        <div className="buybar">
          <div>
            <strong className="disp" style={{ fontSize: 20 }}>
              {shownPrice}
            </strong>
            <p className="sm mut">{colour.name}</p>
          </div>
          <button
            type="button"
            className="btn pri"
            style={{ flex: 1 }}
            disabled={soldOut}
            onClick={add}
          >
            {addLabel}
          </button>
        </div>
      )}
      {added > 0 && (
        <AddedDrawer
          item={{
            ...line,
            quantity: added,
            name: product.name,
            image: colour.image,
            tile: colour.tile,
            unitPrice: cost ?? 0,
          }}
          products={products}
          onClose={() => setAdded(0)}
        />
      )}
    </>
  );
}
