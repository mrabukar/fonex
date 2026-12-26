"use client";

import { useState } from "react";
import Link from "next/link";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { useShop } from "@/components/shop/shop-data";
import { useHydrated } from "@/lib/mock/create-store";
import { useHomepage, useProducts } from "@/lib/mock/stores";
import { heroThemes, type HeroSlide } from "@/lib/mock/types";

function isLive(slide: HeroSlide, today: string) {
  return (!slide.from || slide.from <= today) && (!slide.until || slide.until >= today);
}

export function Hero() {
  const { headline, slides } = useHomepage();
  const products = useProducts();
  const shop = useShop();
  const hydrated = useHydrated();
  const [chosen, setChosen] = useState<string | null>(null);
  const [turn, setTurn] = useState(0);

  const live = slides
    .map((slide) => ({
      slide,
      product: products.find((p) => p.id === slide.productId && p.visible),
    }))
    .filter(
      (x) => x.product && (!hydrated || isLive(x.slide, new Date().toLocaleDateString("en-CA"))),
    );
  const index = Math.max(
    0,
    live.findIndex((x) => x.slide.id === chosen),
  );
  const current = live[index];
  if (!current?.product) return null;

  const theme = heroThemes[current.slide.theme];
  const { slide, product } = current;
  // The banner still shows sample phones, so link to the real one only when it exists.
  const inShop = shop.products.find((p) => p.slug === product.id);

  function pick(next: number) {
    setTurn((t) => t + ((next - index + live.length) % live.length));
    setChosen(live[next].slide.id);
  }

  return (
    <section className="hero" style={{ background: theme.background, color: theme.text }}>
      <div className="wrap">
        <div>
          <h1>{headline}</h1>
          <p className="line">
            <strong>{product.name}.</strong> {slide.line}
          </p>
          <div className="row wr cta">
            <Link
              href={inShop ? `/products/${inShop.slug}` : "/products?category=phones"}
              className="btn"
              style={{ background: theme.button, color: theme.buttonText }}
            >
              Shop the {product.name}
            </Link>
            <Link
              href="/products?category=phones"
              className="btn"
              style={{ borderColor: "currentColor", color: theme.text }}
            >
              Browse all phones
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
          <Pic key={slide.id} src={slide.image} alt={product.name} eager />
        </div>
        {live.length > 1 && (
          <div className="picks stack" style={{ gap: 8 }} role="group" aria-label="Featured phones">
            {live.map((x, i) => (
              <button
                key={x.slide.id}
                type="button"
                className={i === index ? "pick on" : "pick"}
                aria-pressed={i === index}
                onClick={() => pick(i)}
              >
                <Pic src={x.slide.image} eager />
                <span>{x.product!.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
