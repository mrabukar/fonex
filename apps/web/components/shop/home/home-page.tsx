"use client";

import Link from "next/link";
import type { HomeSection, ShopHomepage, ShopProduct } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { FaqList } from "@/components/shop/faq-list";
import { ProductCard } from "@/components/shop/product-card";
import { useShop } from "@/components/shop/shop-data";
import { FALLBACK_TILE } from "@/lib/cart";
import { canFeature, newArrivals, onOffer } from "@/lib/homepage";
import { supportEmail, supportPhone } from "@/lib/mock/settings";
import { BranchMap } from "./branch-map";
import { Hero } from "./hero";

/** A short line for the categories that need one. */
const categoryLines: Record<string, string> = {
  phones: "Flagship and mid-range smartphones",
  audio: "Clip-on and true wireless",
  "keypad-phones": "Made by Fonex",
  "shop-display": "Security stands and sign holders",
};

/** The tile layout for 3, 4 or 5 categories. */
const tileClasses: Record<number, string[]> = {
  3: ["c-a", "c-d", "c-d"],
  4: ["c-a", "c-b", "c-c", "c-d"],
  5: ["c-a", "c-b", "c-c", "c-c", "c-b c-w"],
};

export function HomePage({ homepage }: { homepage: ShopHomepage }) {
  const { products } = useShop();
  const shows = (section: HomeSection) => !homepage.hidden.includes(section);
  const featured = homepage.featured
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is ShopProduct => !!p && canFeature(p));
  const offers = onOffer(products);

  return (
    <>
      <Hero homepage={homepage} />
      {shows("categories") && <Categories />}
      {shows("featured") && featured.length > 0 && (
        <section className="wrap sec">
          <div className="head">
            <h2 className="h2">Featured products</h2>
          </div>
          <Rail products={featured} />
        </section>
      )}
      {shows("arrivals") && products.length > 0 && (
        <section className="wrap sec">
          <div className="head">
            <h2 className="h2">New arrivals</h2>
            <Link href="/products?sort=newest" className="link">
              See all<span className="no-m"> new arrivals</span>
            </Link>
          </div>
          <Rail products={newArrivals(products)} />
        </section>
      )}
      {shows("offers") && offers.length > 0 && (
        <section className="sec" style={{ background: "#FFF3C4" }}>
          <div className="wrap">
            <div className="head">
              <h2 className="h2">Offers</h2>
              <Link href="/products?offers=1" className="link">
                See all<span className="no-m"> offers</span>
              </Link>
            </div>
            <Rail products={offers} />
          </div>
        </section>
      )}
      {shows("branches") && <BranchMap />}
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

function Rail({ products }: { products: ShopProduct[] }) {
  return (
    <div className="rail">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}

/** The first five categories, in the order set in the admin. */
function Categories() {
  const shown = useShop().categories.slice(0, 5);
  const classes = tileClasses[shown.length];
  if (!classes) return null;

  return (
    <section className="wrap sec">
      <div className="head">
        <h2 className="h2">Shop by category</h2>
        <Link href="/products" className="link no-m">
          All products
        </Link>
      </div>
      <div className="bento">
        {shown.map((c, i) => (
          <Link
            key={c.id}
            href={`/products?category=${c.slug}`}
            className={`cat ${classes[i]}`}
            style={{ background: c.tile ?? FALLBACK_TILE }}
          >
            <div>
              <h3 className={i === 0 ? "h2" : "h3"}>{c.name}</h3>
              {categoryLines[c.slug] && (
                <p className={i === 0 ? "lead" : "mut"} style={{ marginTop: i === 0 ? 10 : 6 }}>
                  {categoryLines[c.slug]}
                </p>
              )}
            </div>
            {i === 0 && (
              <span className="go">
                <Icon name="arrow" strokeWidth={2.2} />
              </span>
            )}
            {c.imageUrl && <Pic src={c.imageUrl} />}
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Brands with their own logo. The others show their name. */
const brandLogos: Record<string, React.ReactNode> = {
  kxd: <Pic src="/shop/kxd.webp" alt="KXD" style={{ height: 32 }} />,
  fonex: (
    <span className="logo" role="img" aria-label="Fonex">
      <b style={{ fontSize: 34 }}>
        FON<i>EX</i>
      </b>
    </span>
  ),
};

/** Brands with something in the shop. One brand alone isn't worth a section. */
function Brands() {
  const { products } = useShop();
  const brands = new Map(products.flatMap((p) => (p.brand ? [[p.brand.slug, p.brand.name]] : [])));
  if (brands.size < 2) return null;

  return (
    <section className="wrap sec">
      <div className="head">
        <h2 className="h2">Shop by brand</h2>
      </div>
      <div className="brands">
        {[...brands].map(([slug, name]) => (
          <Link key={slug} href={`/products?brand=${encodeURIComponent(name)}`} className="brand">
            {brandLogos[slug] ?? (
              <b className="disp" style={{ fontSize: 28 }}>
                {name}
              </b>
            )}
          </Link>
        ))}
      </div>
    </section>
  );
}
