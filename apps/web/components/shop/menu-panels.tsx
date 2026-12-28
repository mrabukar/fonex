import Link from "next/link";
import type { NewsItem, ShopProduct } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { ArticleImage } from "@/components/shop/content/news-list";
import { FALLBACK_TILE } from "@/lib/cart";
import { canOrder, centsText, isPhoneSlug } from "@/lib/catalogue";
import { date, plural } from "@/lib/format";
import type { MenuPartner } from "@/lib/menu";
import { kindOf, partnerKinds } from "@/lib/partner-kinds";
import { useShop } from "./shop-data";

type Offer = {
  product: ShopProduct;
  size: string;
  priceCents: number;
  oldPriceCents: number;
  saving: number;
};

/** Every product on offer with the size that saves the most, biggest saving first. */
export function offersOf(products: ShopProduct[]): Offer[] {
  return products
    .filter((p) => p.isOffer && canOrder(p))
    .flatMap((product) => {
      const [best] = product.sizes
        .flatMap(({ id, label, priceCents, oldPriceCents }) =>
          priceCents !== null &&
          oldPriceCents !== null &&
          product.variants.some((v) => v.sizeId === id && v.available)
            ? [{ size: label, priceCents, oldPriceCents, saving: oldPriceCents - priceCents }]
            : [],
        )
        .sort((a, b) => b.saving - a.saving || a.priceCents - b.priceCents);
      return best?.saving > 0 ? [{ product, ...best }] : [];
    })
    .sort((a, b) => b.saving - a.saving);
}

export const savingText = (offers: Offer[]) =>
  `Save ${offers.length > 1 ? "up to " : ""}${centsText(offers[0].saving)}`;

export function ShopPanel() {
  const { products, categories } = useShop();
  const phones = products.filter((p) => p.category.slug === "phones");
  const newest = phones[0];
  const brands = [
    ...new Set(
      products.filter((p) => isPhoneSlug(p.category.slug)).flatMap((p) => p.brand?.name ?? []),
    ),
  ];

  return (
    <div className="wrap">
      <div>
        <h3 className="h4">Categories</h3>
        {categories.slice(0, 6).map((c) => (
          <Link key={c.id} className="l m-cat" href={`/products?category=${c.slug}`}>
            <span className="t" style={{ background: c.tile ?? FALLBACK_TILE }}>
              {c.imageUrl && <Pic src={c.imageUrl} />}
            </span>
            {c.name}
          </Link>
        ))}
        <Link className="link sm" href="/products">
          All products
        </Link>
      </div>
      <Column
        title="Find a phone"
        links={[
          { label: "Flagship", href: "/products?category=phones&tier=flagship" },
          { label: "Mid-range", href: "/products?category=phones&tier=mid_range" },
          ...(phones.length > 1
            ? [{ label: "Compare phones", href: `/products/${newest.slug}#compare` }]
            : []),
          { label: "Biggest screens", href: "/products?category=phones&sort=screen" },
          { label: "Largest batteries", href: "/products?category=phones&sort=battery" },
          { label: "Spare parts", href: "/contact?topic=Spare+parts+and+support" },
        ]}
      />
      {brands.length > 0 && (
        <Column
          title="By brand"
          links={brands.map((b) => ({
            label: b,
            href: `/products?brand=${encodeURIComponent(b)}`,
          }))}
        />
      )}
      {newest && (
        <Link
          href={`/products/${newest.slug}`}
          className="mega-pick"
          style={{ background: newest.colours[0].tile ?? FALLBACK_TILE }}
        >
          <span style={{ alignSelf: "flex-start" }}>
            <strong className="disp">{newest.name}</strong>
            <span className="mut">{newest.summary}</span>
            <span className="link">See it</span>
          </span>
          <Pic src={newest.colours[0].images[0]} />
        </Link>
      )}
    </div>
  );
}

function Column({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div>
      <h3 className="h4">{title}</h3>
      {links.map((l) => (
        <Link key={l.label} className="l" href={l.href}>
          {l.label}
        </Link>
      ))}
    </div>
  );
}

export function OffersPanel({ offers }: { offers: Offer[] }) {
  return (
    <div className="wrap m-offers">
      <div className="lead-in">
        <h3 className="disp">{savingText(offers)} right now</h3>
        <p className="mut">
          {plural(offers.length, "product")} at a lower price, while the offer lasts.
        </p>
        <Link href="/products?offers=1" className="btn pri">
          See all offers
        </Link>
      </div>
      {offers.slice(0, 3).map(({ product, size, priceCents, oldPriceCents, saving }) => (
        <Link
          key={product.id}
          href={`/products/${product.slug}`}
          className="m-offer"
          style={{ background: product.colours[0].tile ?? FALLBACK_TILE }}
        >
          <b>{product.name}</b>
          <span className="disp">
            {centsText(priceCents)}{" "}
            <s>
              <span className="sr">Normal price </span>
              {centsText(oldPriceCents)}
            </s>
          </span>
          {product.sizes.length > 1 && <span className="sm">{size}</span>}
          <span className="save">Save {centsText(saving)}</span>
          <Pic src={product.colours[0].images[0]} />
        </Link>
      ))}
    </div>
  );
}

const day = (article: NewsItem) => date(String(article.publishedAt)).replace(/ \d{4}$/, "");

export function NewsPanel({ news: [latest, ...more] }: { news: NewsItem[] }) {
  return (
    <div className="wrap m-news">
      <Link href={`/news/${latest.slug}`} className="m-latest">
        <span className="shot">
          <ArticleImage image={latest.imageUrl} eager />
        </span>
        <span className="words">
          <strong className="disp">{latest.title}</strong>
          {latest.summary && <span>{latest.summary}</span>}
        </span>
      </Link>
      {more.length > 0 && (
        <div>
          <div className="row between">
            <h3 className="h4">More news</h3>
            <Link href="/news" className="link sm">
              All news
            </Link>
          </div>
          {more.map((a) => (
            <Link key={a.slug} href={`/news/${a.slug}`} className="m-article">
              <span className="shot">
                <ArticleImage image={a.imageUrl} eager />
              </span>
              <span>
                <b>{a.title}</b>
                <span className="sm mut">{day(a)}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function PartnersPanel({ partners }: { partners: MenuPartner[] }) {
  // Whole rows only. One or two logos alone would look empty.
  const shown = partners.slice(0, partners.length >= 8 ? 8 : 4);
  return (
    <div className="wrap m-partners">
      <div>
        <div className="row between">
          <h3 className="h4">Who we work with</h3>
          <Link href="/partnerships" className="link sm">
            See our partners
          </Link>
        </div>
        {shown.length >= 4 ? (
          <ul className="m-wall">
            {shown.map((p) => (
              <li key={p.id}>
                {p.logoUrl ? <Pic src={p.logoUrl} /> : null}
                <b>{p.name}</b>
                <span className="sm mut">{kindOf(p.type).one}</span>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="m-kinds">
            {partnerKinds.map((k) => (
              <li key={k.many} style={{ background: k.tile }}>
                <Icon name={k.icon} size={28} strokeWidth={1.9} />
                <b>{k.many}</b>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="m-join">
        <strong className="disp">Run a phone shop? Grow it with us.</strong>
        <p>Real products, fair prices and spare parts for your customers.</p>
        <Link href="/partnerships#join" className="btn">
          Become a partner
        </Link>
        <Orbit />
      </div>
    </div>
  );
}
