"use client";

import { useState } from "react";
import Link from "next/link";
import { DEFAULT_HEADLINE, type ShopHomepage } from "@fonex/shared";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { useShop } from "@/components/shop/shop-data";
import { bannerSlides, bannerThemes } from "@/lib/homepage";

export function Hero({ homepage }: { homepage: ShopHomepage }) {
  const headline = homepage.headline ?? DEFAULT_HEADLINE;
  const slides = bannerSlides(homepage.banner, useShop().products);
  const [index, setIndex] = useState(0);
  const [turn, setTurn] = useState(0);
  const slide = slides[index] ?? slides[0];
  const theme = bannerThemes[slide?.theme ?? "navy"];

  function pick(next: number) {
    setTurn((t) => t + ((next - index + slides.length) % slides.length));
    setIndex(next);
  }

  if (!slide)
    return (
      <section className="hero" style={{ background: theme.background, color: theme.text }}>
        <div className="wrap">
          <div>
            <h1>{headline}</h1>
            <p className="line">Phones, audio and solar from Fonex in Mogadishu.</p>
            <Link
              href="/products"
              className="btn"
              style={{ background: theme.button, color: theme.buttonText }}
            >
              Browse the shop
            </Link>
          </div>
          <div className="stage">
            <Orbit style={{ color: theme.orbit, transform: "translate(-50%,-50%)" }} />
          </div>
        </div>
      </section>
    );

  const { product, photo, line } = slide;
  const isPhone = product.category.slug === "phones";

  return (
    <section className="hero" style={{ background: theme.background, color: theme.text }}>
      <div className="wrap">
        <div>
          <h1>{headline}</h1>
          <p className="line">
            <strong>{product.name}.</strong> {line}
          </p>
          <div className="row wr cta">
            <Link
              href={`/products/${product.slug}`}
              className="btn"
              style={{ background: theme.button, color: theme.buttonText }}
            >
              Shop the {product.name}
            </Link>
            <Link
              href={isPhone ? "/products?category=phones" : "/products"}
              className="btn"
              style={{ borderColor: "currentColor", color: theme.text }}
            >
              {isPhone ? "Browse all phones" : "Browse the shop"}
            </Link>
          </div>
        </div>
        <div className="stage">
          <Orbit
            style={{
              color: theme.orbit,
              transform: `translate(-50%,-50%) rotate(${turn * 120}deg)`,
            }}
          />
          <Pic key={product.id} src={photo} alt={product.name} eager />
        </div>
        {slides.length > 1 && (
          <div
            className="picks stack"
            style={{ gap: 8 }}
            role="group"
            aria-label="Products in this banner"
          >
            {slides.map((s, i) => (
              <button
                key={s.product.id}
                type="button"
                className={s === slide ? "pick on" : "pick"}
                aria-pressed={s === slide}
                onClick={() => pick(i)}
              >
                <Pic src={s.photo} eager />
                <span>{s.product.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
