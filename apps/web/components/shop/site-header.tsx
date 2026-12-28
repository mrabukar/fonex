"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "@/components/fx/icon";
import { Logo } from "@/components/fx/logo";
import { Pic } from "@/components/fx/pic";
import { plural } from "@/lib/format";
import { supportPhone } from "@/lib/mock/settings";
import { useCartItems, useWishlist } from "@/lib/cart";
import type { Menu } from "@/lib/menu";
import { createStore, useHydrated } from "@/lib/mock/create-store";
import { unitCount } from "@/lib/mock/stores";
import { ArticleImage } from "./content/news-list";
import {
  NewsPanel,
  OffersPanel,
  offersOf,
  PartnersPanel,
  savingText,
  ShopPanel,
} from "./menu-panels";
import { useShop } from "./shop-data";

type Panel = "shop" | "offers" | "news" | "partners";

/** When the newest article this visitor has seen was published. */
const newsSeen = createStore("news-seen", "");

export function SiteHeader({ menu: { news, partners } }: { menu: Menu }) {
  const pathname = usePathname();
  const router = useRouter();
  // The path a panel was opened on: moving to another page closes it.
  const [open, setOpen] = useState<{
    panel: Panel | "menu";
    path: string;
  } | null>(null);
  const header = useRef<HTMLElement>(null);
  const cartCount = unitCount(useCartItems().items);
  const saved = useWishlist().length;
  const shop = useShop();
  const categories = shop.categories.filter((c) => c.slug !== "phones");
  const offers = offersOf(shop.products);
  const shown = open?.path === pathname ? open.panel : null;
  const menu = shown === "menu";
  const panel = shown === "menu" ? null : shown;
  const panels: { id: Panel; label: string }[] = [
    { id: "shop", label: "Shop" },
    ...(offers.length ? [{ id: "offers" as const, label: "Offers" }] : []),
    ...(news.length ? [{ id: "news" as const, label: "News" }] : []),
    { id: "partners", label: "Partners" },
  ];
  const newest = String(news[0]?.publishedAt ?? "");
  const seen = newsSeen.use();
  // The server doesn't know what was seen, so the dot waits for the browser.
  const unread = useHydrated() && newest > seen;
  const close = () => setOpen(null);

  function toggle(id: Panel) {
    setOpen(panel === id ? null : { panel: id, path: pathname });
    if (id === "news") newsSeen.set(newest);
  }

  useEffect(() => {
    if (newest && pathname.startsWith("/news")) newsSeen.set(newest);
  }, [newest, pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      header.current?.querySelector<HTMLElement>("[aria-expanded=true]")?.focus();
      setOpen(null);
    };
    const onPointer = (e: PointerEvent) =>
      !header.current?.contains(e.target as Node) && setOpen(null);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  useEffect(() => {
    if (!menu) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menu]);

  function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    router.push(q ? `/products?q=${encodeURIComponent(q)}` : "/products");
  }

  return (
    <header className="hd" ref={header}>
      <div className="top no-m">
        <div className="wrap">
          <span>Mogadishu, Somalia</span>
          <div className="row" style={{ gap: 24 }}>
            <Link href="/track">Track an order</Link>
            <a href={supportPhone.href} className="b">
              {supportPhone.label}
            </a>
          </div>
        </div>
      </div>
      <div className="wrap bar">
        <button
          type="button"
          className="ib only-tm"
          aria-label="Open menu"
          aria-expanded={menu}
          onClick={() => setOpen({ panel: "menu", path: pathname })}
          style={{ marginLeft: -10 }}
        >
          <Icon name="menu" size={24} strokeWidth={2} />
        </button>
        <Logo />
        <nav className="main no-tm" aria-label="Main">
          {panels.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-expanded={panel === id}
              aria-controls={panel === id ? "site-panel" : undefined}
              className={panel === id ? "on" : undefined}
              onClick={() => toggle(id)}
            >
              {label}
              {id === "news" && unread && (
                <span className="new-dot">
                  <span className="sr">, new article</span>
                </span>
              )}
              <Icon name="down" size={16} strokeWidth={2.4} />
            </button>
          ))}
        </nav>
        <form className="srch no-m" role="search" onSubmit={search}>
          <Icon name="search" size={19} />
          <input
            type="search"
            name="q"
            aria-label="Search products"
            placeholder="Search phones, earbuds, fans"
          />
        </form>
        <div className="row" style={{ gap: 2, marginLeft: "auto" }}>
          <Link href="/products#search" className="ib only-m" aria-label="Search">
            <Icon name="search" size={23} strokeWidth={2} />
          </Link>
          <Link href="/account" className="ib no-m" aria-label="Account">
            <Icon name="user" size={23} strokeWidth={2} />
          </Link>
          <Link
            href="/account/wishlist"
            className="ib no-m"
            aria-label={`Wishlist, ${plural(saved, "item")}`}
          >
            <Icon name="heart" size={23} strokeWidth={2} />
            {saved > 0 && <span className="count">{saved}</span>}
          </Link>
          <Link href="/cart" className="ib" aria-label={`Cart, ${plural(cartCount, "item")}`}>
            <Icon name="bag" size={23} strokeWidth={2} />
            {cartCount > 0 && <span className="count">{cartCount}</span>}
          </Link>
        </div>
      </div>

      {panel && (
        <div
          className="mega no-tm"
          id="site-panel"
          onClick={(e) => (e.target as HTMLElement).closest("a") && close()}
        >
          {panel === "shop" && <ShopPanel />}
          {panel === "offers" && <OffersPanel offers={offers} />}
          {panel === "news" && <NewsPanel news={news} />}
          {panel === "partners" && <PartnersPanel partners={partners} />}
        </div>
      )}

      {menu && (
        <div
          className="sheet only-tm"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          onClick={(e) => (e.target as HTMLElement).closest("a") && close()}
        >
          <div className="row between" style={{ height: 64, flex: "none" }}>
            <strong className="disp" style={{ fontSize: 20 }}>
              Menu
            </strong>
            <button type="button" className="ib" aria-label="Close menu" onClick={close} autoFocus>
              <Icon name="x" size={24} strokeWidth={2} />
            </button>
          </div>
          {[
            { label: "Phones", href: "/products?category=phones" },
            ...categories.map((c) => ({
              label: c.name,
              href: `/products?category=${c.slug}`,
            })),
          ].map((l) => (
            <Link key={l.href} className="big" href={l.href}>
              {l.label}
              <Icon name="right" strokeWidth={2} />
            </Link>
          ))}
          <div className="m-cards">
            {offers.length > 0 && (
              <Link href="/products?offers=1" style={{ background: "#FFF3C4" }}>
                <span>
                  <strong className="disp">Offers</strong>
                  {savingText(offers)}
                </span>
                <Pic src={offers[0].product.colours[0].images[0]} className="cut" />
              </Link>
            )}
            {news.length > 0 && (
              <Link href="/news" style={{ background: "var(--mist)" }}>
                <span className="shot">
                  <ArticleImage image={news[0].imageUrl} />
                </span>
                <span>
                  <strong className="disp">
                    News
                    {unread && (
                      <span className="new-dot">
                        <span className="sr">, new article</span>
                      </span>
                    )}
                  </strong>
                  {news[0].title}
                </span>
              </Link>
            )}
            <Link href="/partnerships" style={{ background: "#14164F", color: "#fff" }}>
              <span>
                <strong className="disp">Partners</strong>
                Who we work with, and how to join
              </span>
            </Link>
          </div>
          <div className="stack b" style={{ gap: 14, paddingTop: 24 }}>
            <Link href="/track">Track an order</Link>
            <Link href="/account">Your account</Link>
            <Link href="/contact">Contact</Link>
            <a href={supportPhone.href}>Call {supportPhone.label}</a>
          </div>
        </div>
      )}
    </header>
  );
}
