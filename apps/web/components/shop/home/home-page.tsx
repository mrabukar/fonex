"use client";

import Link from "next/link";
import type { ShopProduct } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { ProductCard } from "@/components/shop/product-card";
import { ProductPrice } from "@/components/shop/product-price";
import { useShop } from "@/components/shop/shop-data";
import { StockLabel } from "@/components/shop/stock-label";
import { FaqList } from "@/components/shop/faq-list";
import { bestSellers } from "@/lib/mock/sales";
import { supportEmail, supportPhone } from "@/lib/mock/settings";
import { useHomepage } from "@/lib/mock/stores";
import type { HomeSection } from "@/lib/mock/types";
import { Hero } from "./hero";

/** How each category's photo sits in its tile. New categories use the fallback. */
const categoryArt: Record<
  string,
  { tile: string; line?: string; image: string; style: React.CSSProperties }
> = {
  phones: {
    tile: "#FBE3D2",
    line: "Flagship and mid-range smartphones",
    image: "/shop/a17-duo.webp",
    style: { right: "4%", bottom: "-14%", height: "82%" },
  },
  audio: {
    tile: "#E6E5F4",
    line: "Clip-on and true wireless",
    image: "/shop/clip-lilac.webp",
    style: { right: "5%", bottom: "-12%", height: "86%" },
  },
  "keypad-phones": {
    tile: "#DFE9E2",
    line: "Made by Fonex",
    image: "/shop/keypad-green.webp",
    style: { right: "8%", bottom: "-28%", height: "92%" },
  },
  "solar-lighting": {
    tile: "#FFF3C4",
    image: "/shop/deskfan.webp",
    style: { right: "7%", bottom: "5%", height: "68%" },
  },
  "shop-display": {
    tile: "#DDE3F2",
    line: "Security stands and sign holders",
    image: "/shop/stand-price.webp",
    style: { right: "4%", bottom: "4%", height: "84%" },
  },
};

const tileClasses = ["cat c-a", "cat c-b", "cat c-c", "cat c-c", "cat c-b c-w"];

/** The approved layout, whatever order the menu uses. */
const tileOrder = ["phones", "audio", "keypad-phones", "solar-lighting", "shop-display"];

export function HomePage() {
  const { hidden } = useHomepage();
  const { products } = useShop();
  const shows = (section: HomeSection) => !hidden.includes(section);
  const best = bestSellers
    .map((b) => products.find((p) => p.slug === b.productId))
    .filter((p): p is ShopProduct => Boolean(p));

  return (
    <>
      <Hero />
      {shows("categories") && <Categories />}
      {shows("arrivals") && products.length > 0 && (
        <section className="wrap sec">
          <div className="head">
            <h2 className="h2">New arrivals</h2>
            <Link href="/products?sort=newest" className="link">
              See all<span className="no-m"> new arrivals</span>
            </Link>
          </div>
          <div className="rail">
            {products.slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
      {shows("feature") && <Feature product={products.find((p) => p.slug === "kxd-15c")} />}
      {shows("best") && best.length > 0 && <BestSellers products={best} />}
      {shows("offer") && <SolarOffer />}
      <section className="wrap sec">
        <div className="why">
          <div className="stack" style={{ gap: 20, alignItems: "flex-start" }}>
            <h2 className="h1">
              Not just a seller. A <span style={{ whiteSpace: "nowrap" }}>long-term</span>{" "}
              technology partner.
            </h2>
            <Link href="/why-fonex" className="link">
              Why people choose Fonex
            </Link>
          </div>
          <ul>
            {[
              [
                "Authentic, guaranteed",
                "Every product is genuine and sourced directly from global brands.",
              ],
              ["Regional reach", "Reliable distribution across major Somali cities and beyond."],
              ["Fair pricing", "Competitive, transparent rates for every customer."],
              [
                "Support that lasts",
                "Spare parts and after-sales service long after the purchase.",
              ],
            ].map(([title, text]) => (
              <li key={title}>
                <h3 className="h4">{title}</h3>
                <p className="mut">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      {shows("brands") && <Brands />}
      <section className="wrap sec">
        <div className="why">
          <div className="stack" style={{ gap: 24, alignItems: "flex-start" }}>
            <h2 className="h2">Questions, answered by people</h2>
            <p className="lead">Talk to the Fonex team in Mogadishu before or after you buy.</p>
            <div className="row wr">
              <a href={supportPhone.href} className="btn sec2">
                Call {supportPhone.label}
              </a>
              <a href={`mailto:${supportEmail}`} className="btn sec2">
                Email us
              </a>
            </div>
          </div>
          <FaqList />
        </div>
      </section>
    </>
  );
}

function Categories() {
  const { categories } = useShop();
  const rank = (id: string) => (tileOrder.includes(id) ? tileOrder.indexOf(id) : tileOrder.length);
  const shown = [...categories].sort((a, b) => rank(a.slug) - rank(b.slug)).slice(0, 5);

  return (
    <section className="wrap sec">
      <div className="head">
        <h2 className="h2">Shop by category</h2>
        <Link href="/products" className="link no-m">
          All products
        </Link>
      </div>
      <div className="bento">
        {shown.map((c, i) => {
          const art = categoryArt[c.slug] ?? {
            tile: c.tile ?? "#F4F6FB",
            image: c.imageUrl,
            style: { right: "8%", bottom: "8%", height: "60%" },
          };
          return (
            <Link
              key={c.id}
              href={`/products?category=${c.slug}`}
              className={tileClasses[i]}
              style={{ background: art.tile }}
            >
              <div>
                <h3 className={i === 0 ? "h2" : "h3"}>{c.name}</h3>
                {art.line && (
                  <p
                    className={i === 0 ? "lead" : "mut"}
                    style={{
                      marginTop: i === 0 ? 10 : 6,
                      maxWidth: c.slug === "shop-display" ? 150 : undefined,
                    }}
                  >
                    {art.line}
                  </p>
                )}
              </div>
              {i === 0 && (
                <span className="go">
                  <Icon name="arrow" strokeWidth={2.2} />
                </span>
              )}
              {art.image && <Pic src={art.image} style={art.style} />}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function Feature({ product }: { product?: ShopProduct }) {
  if (!product) return null;
  return (
    <section className="wrap sec">
      <Link
        href={`/products/${product.slug}`}
        className="split"
        style={{
          background: "#0B2526",
          color: "#fff",
          borderRadius: 28,
          overflow: "hidden",
        }}
      >
        <div
          className="stack"
          style={{
            padding: "clamp(28px, 5vw, 72px)",
            justifyContent: "center",
            gap: 20,
          }}
        >
          <h2 className="h1">{product.name}</h2>
          <p style={{ fontSize: 18, color: "#C9DAD6", maxWidth: 380 }}>{product.summary}</p>
          <div className="row" style={{ gap: 20, marginTop: 8 }}>
            <span className="btn amb">Shop the {product.name.replace("KXD ", "")}</span>
            <span className="disp" style={{ fontSize: 20 }}>
              <ProductPrice product={product} />
            </span>
          </div>
        </div>
        <Pic
          src="/shop/scene.webp"
          alt="KXD 15C in black, purple and mint green"
          style={{
            width: "100%",
            height: "100%",
            minHeight: 300,
            maxHeight: 560,
            objectFit: "cover",
          }}
        />
      </Link>
    </section>
  );
}

function BestSellers({ products }: { products: ShopProduct[] }) {
  const [first, ...rest] = products;
  return (
    <section className="wrap sec">
      <div className="head">
        <h2 className="h2">Best sellers</h2>
        <Link href="/products" className="link">
          See all
        </Link>
      </div>
      <div className="best">
        <Link
          href={`/products/${first.slug}`}
          style={{
            background: "#ECEEF3",
            borderRadius: 28,
            padding: 32,
            display: "flex",
            flexDirection: "column",
            gap: 20,
            minHeight: 420,
          }}
        >
          <div className="row between">
            <h3 className="h3">{first.name}</h3>
            <span className="disp" style={{ fontSize: 20 }}>
              <ProductPrice product={first} />
            </span>
          </div>
          <Pic
            src={first.colours[0].images[0]}
            alt={first.name}
            style={{
              width: "100%",
              flex: 1,
              minHeight: 0,
              objectFit: "contain",
              maxHeight: 380,
            }}
          />
          <div className="row between wr">
            <span className="mut">{first.summary}</span>
            <StockLabel stock={first.stock} />
          </div>
        </Link>
        <ol>
          {rest.map((p, i) => (
            <li className="brow" key={p.id}>
              <span className="disp" style={{ fontSize: 20 }}>
                {i + 2}
              </span>
              <Link
                href={`/products/${p.slug}`}
                className="thumb"
                style={{ background: p.colours[0].tile ?? "#F4F6FB" }}
                aria-hidden
                tabIndex={-1}
              >
                <Pic src={p.colours[0].images[0]} />
              </Link>
              <div>
                <Link href={`/products/${p.slug}`} className="disp h4">
                  {p.name}
                </Link>
                <p className="sm mut" style={{ marginTop: 4 }}>
                  {p.summary}
                </p>
              </div>
              <span className="disp" style={{ fontSize: 18, whiteSpace: "nowrap" }}>
                <ProductPrice product={p} />
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function SolarOffer() {
  return (
    <section style={{ background: "#FFF3C4" }} className="sec">
      <div className="wrap split" style={{ gap: 40, alignItems: "center" }}>
        <div className="stack" style={{ gap: 20, alignItems: "flex-start" }}>
          <span className="tag o">Offer</span>
          <h2 className="h1">The solar panel is included.</h2>
          <p className="lead" style={{ color: "#3F3A20", maxWidth: 440 }}>
            Buy a Fonex solar fan and the panel comes in the box. It charges from the sun and runs
            without the mains.
          </p>
          <Link href="/products?offers=1" className="btn pri">
            Shop solar fans
          </Link>
        </div>
        <div
          className="fans"
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "flex-end",
            gap: "9%",
          }}
        >
          <Pic
            src="/shop/deskfan.webp"
            alt="Solar desk fan with yellow base"
            style={{ height: 290 }}
          />
          <Pic src="/shop/standfan.webp" alt="Solar stand fan in black" style={{ height: 380 }} />
        </div>
      </div>
    </section>
  );
}

function Brands() {
  return (
    <section className="wrap sec">
      <div className="head">
        <h2 className="h2">Featured brands</h2>
      </div>
      <div className="brands">
        <Link href="/products?brand=KXD" className="brand">
          <Pic src="/shop/kxd.webp" alt="KXD" style={{ height: 32 }} />
        </Link>
        <Link href="/products?brand=Fonex" className="brand" aria-label="Fonex">
          <span className="logo">
            <b style={{ fontSize: 34 }}>
              FON<i>EX</i>
            </b>
          </span>
        </Link>
        <Link href="/products?brand=T+CLIP" className="brand">
          <b className="disp" style={{ fontSize: 28 }}>
            T CLIP
          </b>
        </Link>
      </div>
    </section>
  );
}
