"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MAX_QUANTITY, type ShopProductDetails } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { Quantity } from "@/components/fx/quantity";
import { addWithNotice } from "@/components/shop/add-to-cart";
import { ProductCard } from "@/components/shop/product-card";
import { OldPrice } from "@/components/shop/product-price";
import { useShop } from "@/components/shop/shop-data";
import { StockLabel } from "@/components/shop/stock-label";
import { WhatsAppLink } from "@/components/shop/whatsapp-link";
import {
  FALLBACK_TILE,
  removeFromCart,
  setCartQuantity,
  toggleWishlist,
  useInCart,
  useIsSaved,
} from "@/lib/cart";
import {
  canOrder,
  centsText,
  colourStock,
  firstColour,
  isPhoneSlug,
  oldPriceOf,
  quickVariant,
  variantOf,
} from "@/lib/catalogue";
import { AddedDrawer } from "./added-drawer";
import { AvailableAt } from "./available-at";
import { CompareTable } from "./compare-table";

export function ProductPage({ product }: { product: ShopProductDetails }) {
  const router = useRouter();
  const { products } = useShop();
  const saved = useIsSaved(product.id);
  const [colour, setColour] = useState(() => firstColour(product));
  const [photo, setPhoto] = useState(0);
  const [sizeId, setSizeId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(0);

  // The picked version stays while it can be ordered in this colour. Otherwise the cheapest one.
  const isOn = (id: string) => Boolean(variantOf(product, colour.id, id)?.available);
  const size =
    product.sizes.find((s) => s.id === sizeId && isOn(s.id)) ??
    product.sizes.find((s) => s.id === quickVariant(product, colour.id)?.sizeId) ??
    product.sizes.find((s) => isOn(s.id)) ??
    product.sizes[0];
  const cents = size?.priceCents ?? null;
  const oldPrice = oldPriceOf(size);
  const stock = colourStock(product, colour.id);
  const variant =
    size && cents !== null && isOn(size.id) ? variantOf(product, colour.id, size.id) : null;
  const shownPrice = cents !== null ? centsText(cents) : "Price on request";
  const tile = colour.tile ?? FALLBACK_TILE;
  const memory = isPhoneSlug(product.category.slug);
  const labels = product.sizes.map((s) => s.label).filter(Boolean);
  const intro = product.summary || product.description;
  const about = product.summary && product.description;

  const inCart = useInCart(variant?.id);

  function add() {
    if (!variant) return;
    setAdded(addWithNotice(variant.id, quantity));
    setQuantity(1);
  }
  /** Once it's in the cart, the same button is the way to the checkout. */
  const mainButton = (
    <button
      type="button"
      className={inCart ? "btn amb" : "btn pri"}
      style={{ flex: 1 }}
      onClick={inCart ? () => router.push("/checkout") : add}
    >
      {inCart ? "Go to checkout" : "Add to cart"}
    </button>
  );
  const question = `Hi Fonex, I have a question about the ${product.name} (${[colour.name, size?.label].filter(Boolean).join(", ")}).`;

  const highlights = [
    product.screenInches && {
      value: `${product.screenInches}″`,
      unit: "",
      label: "Screen",
    },
    {
      value: product.specs.find((s) => s.label === "Main camera")?.value.split(" ")[0] ?? "",
      unit: "",
      label: "Main camera",
    },
    product.batteryMah && {
      value: String(product.batteryMah),
      unit: "mAh",
      label: "Battery",
    },
  ].filter((h): h is { value: string; unit: string; label: string } => Boolean(h && h.value));

  const related = [
    ...products.filter((p) => p.category.slug === "audio"),
    ...products.filter((p) => p.category.slug === product.category.slug),
    ...products,
  ]
    .filter((p, i, all) => p.id !== product.id && all.indexOf(p) === i && canOrder(p))
    .slice(0, 4);

  return (
    <>
      <section className="wrap pdpsec" style={{ paddingBlock: "28px 64px" }}>
        <nav aria-label="Breadcrumb" className="sm mut no-m" style={{ marginBottom: 20 }}>
          <Link href="/">Home</Link> /{" "}
          <Link href={`/products?category=${product.category.slug}`}>{product.category.name}</Link>{" "}
          / {product.name}
        </nav>
        <div className="pdp">
          <div>
            <div className="stagep" style={{ background: tile }}>
              <Orbit />
              <Pic
                key={colour.images[photo]}
                src={colour.images[photo]}
                alt={`${product.name} in ${colour.name.toLowerCase()}`}
                eager
              />
            </div>
            {colour.images.length > 1 && (
              <div className="ths" role="group" aria-label="Product photos">
                {colour.images.map((image, i) => (
                  <button
                    key={image}
                    type="button"
                    className={i === photo ? "on" : undefined}
                    style={{ background: tile }}
                    aria-label={`Photo ${i + 1} of ${colour.images.length}`}
                    aria-pressed={i === photo}
                    onClick={() => setPhoto(i)}
                  >
                    <Pic src={image} />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="stack" style={{ gap: 22 }}>
            <div className="row between">
              {product.brand?.slug === "kxd" ? (
                <Pic src="/shop/kxd.webp" alt="KXD" style={{ height: 17 }} />
              ) : (
                <span className="b mut">{product.brand?.name ?? product.category.name}</span>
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
            {intro && <p className="lead">{intro}</p>}
            <div className="row between wr">
              <strong className="disp" style={{ fontSize: cents === null ? 24 : 34 }}>
                {shownPrice}
                <OldPrice text={oldPrice} />
              </strong>
              <StockLabel stock={stock} />
            </div>
            <div>
              <p className="lab" style={{ marginBottom: 12 }}>
                Colour: <span style={{ fontWeight: 500 }}>{colour.name}</span>
              </p>
              <div className="row wr" style={{ gap: 16, paddingLeft: 4 }}>
                {product.colours.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={c === colour ? "sw l on" : "sw l"}
                    style={{ background: c.swatch }}
                    aria-label={c.name}
                    aria-pressed={c === colour}
                    onClick={() => {
                      setColour(c);
                      setPhoto(0);
                    }}
                  />
                ))}
              </div>
            </div>
            {labels.length > 0 && (
              <div>
                <p className="lab" style={{ marginBottom: 10 }}>
                  {memory ? "Memory and storage" : "Version"}
                </p>
                <div className="row wr" style={{ gap: 10 }}>
                  {product.sizes.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      disabled={!isOn(s.id)}
                      className={s === size ? "chip ln on" : "chip ln"}
                      aria-pressed={s === size}
                      onClick={() => setSizeId(s.id)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {variant ? (
              <>
                <div className="row" style={{ alignItems: "stretch" }}>
                  {inCart ? (
                    <Quantity
                      value={inCart}
                      onChange={(next) =>
                        next ? setCartQuantity(variant.id, next) : removeFromCart([variant.id])
                      }
                      min={0}
                      max={MAX_QUANTITY}
                      tall
                    />
                  ) : (
                    <Quantity value={quantity} onChange={setQuantity} max={MAX_QUANTITY} tall />
                  )}
                  {mainButton}
                </div>
                <p role="status" className="sm in-cart">
                  {inCart > 0 && (
                    <>
                      <Icon name="check" size={18} />
                      {inCart} in your cart.{" "}
                      <Link href="/cart" className="link">
                        View cart
                      </Link>
                    </>
                  )}
                </p>
                {stock === "pre_order" && (
                  <p className="sm mut" style={{ marginTop: -8 }}>
                    Order now and we’ll deliver it when it arrives.
                  </p>
                )}
              </>
            ) : (
              <Link href={`/contact?product=${product.slug}`} className="btn pri">
                {stock === "out_of_stock" ? "Ask when it’s back" : "Ask for the price"}
              </Link>
            )}
            <WhatsAppLink message={question}>Ask about it on WhatsApp</WhatsAppLink>
            {stock === "in_stock" && (
              <AvailableAt name={product.name} branches={product.branches} />
            )}
            <ul
              className="stack sm"
              style={{
                gap: 14,
                borderTop: "1px solid #DDE2EE",
                paddingTop: 22,
              }}
            >
              <li className="row" style={{ alignItems: "flex-start" }}>
                <Icon name="shield" />
                <span>
                  <b>Genuine.</b> Sourced directly and quality-checked.
                </span>
              </li>
              {product.warranty && (
                <li className="row" style={{ alignItems: "flex-start" }}>
                  <Icon name="check" />
                  <span>
                    <b>Warranty.</b> {product.warranty}
                  </span>
                </li>
              )}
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
        <div className={about ? "why" : undefined}>
          {about && (
            <div className="stack" style={{ gap: 18 }}>
              <h2 className="h2">About the {product.name}</h2>
              <p className="lead">{about}</p>
            </div>
          )}
          <div>
            <h2 className="h3" style={{ marginBottom: 14 }}>
              Specifications
            </h2>
            <table className="tb">
              <tbody>
                {[
                  ...product.specs,
                  {
                    label: "Colours",
                    value: product.colours.map((c) => c.name).join(", "),
                  },
                  ...(labels.length
                    ? [
                        {
                          label: memory ? "Memory and storage" : "Versions",
                          value: labels.join(", "),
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

      {product.category.slug === "phones" && <CompareTable product={product} products={products} />}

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

      {variant && (
        <div className="buybar">
          <div>
            <strong className="disp" style={{ fontSize: 20 }}>
              {shownPrice}
              <OldPrice text={oldPrice} />
            </strong>
            <p className="sm mut">{[colour.name, size?.label].filter(Boolean).join(", ")}</p>
          </div>
          {mainButton}
        </div>
      )}
      {added > 0 && (
        <AddedDrawer
          item={{
            productId: product.id,
            name: product.name,
            colour: colour.name,
            size: size?.label ?? "",
            quantity: added,
            image: colour.images[0],
            tile,
            unitPrice: (cents ?? 0) / 100,
          }}
          onClose={() => setAdded(0)}
        />
      )}
    </>
  );
}
