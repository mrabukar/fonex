"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "@/components/fx/icon";
import { Logo } from "@/components/fx/logo";
import { Pic } from "@/components/fx/pic";
import { plural } from "@/lib/format";
import { supportPhone } from "@/lib/mock/settings";
import { FALLBACK_TILE, useCartItems, useWishlist } from "@/lib/cart";
import { isPhoneSlug } from "@/lib/catalogue";
import { unitCount } from "@/lib/mock/stores";
import { useShop } from "./shop-data";

const phoneLinks = [
  { label: "All phones", href: "/products?category=phones" },
  { label: "Flagship", href: "/products?category=phones&tier=flagship" },
  { label: "Mid-range", href: "/products?category=phones&tier=mid_range" },
  { label: "Keypad phones", href: "/products?category=keypad-phones" },
  { label: "Spare parts", href: "/contact?topic=Spare+parts+and+support" },
];

const helpLinks = [
  { label: "Biggest screens", href: "/products?category=phones&sort=screen" },
  {
    label: "Largest batteries",
    href: "/products?category=phones&sort=battery",
  },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  // The path a panel was opened on: moving to another page closes it.
  const [open, setOpen] = useState<{
    panel: "mega" | "menu";
    path: string;
  } | null>(null);
  const header = useRef<HTMLElement>(null);
  const cartCount = unitCount(useCartItems().items);
  const saved = useWishlist().length;
  const shop = useShop();
  const categories = shop.categories.filter((c) => c.slug !== "phones");
  const phones = shop.products.filter((p) => p.category.slug === "phones");
  const newest = phones[0];
  const brands = [
    ...new Set(
      shop.products.filter((p) => isPhoneSlug(p.category.slug)).flatMap((p) => p.brand?.name ?? []),
    ),
  ];
  const mega = open?.panel === "mega" && open.path === pathname;
  const menu = open?.panel === "menu" && open.path === pathname;
  const close = () => setOpen(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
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
          <button
            type="button"
            aria-expanded={mega}
            className={mega ? "on" : undefined}
            onClick={() => setOpen(mega ? null : { panel: "mega", path: pathname })}
          >
            Phones
            <Icon name="down" size={16} strokeWidth={2.4} />
          </button>
          {categories
            .filter((c) => c.slug !== "keypad-phones")
            .slice(0, 4)
            .map((c) => (
              <Link key={c.id} href={`/products?category=${c.slug}`}>
                {c.name}
              </Link>
            ))}
          <Link href="/products?offers=1">Offers</Link>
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

      {mega && (
        <div
          className="mega no-tm"
          onClick={(e) => (e.target as HTMLElement).closest("a") && close()}
        >
          <div className="wrap">
            <MegaColumn title="Shop phones" links={phoneLinks} />
            {brands.length > 0 && (
              <MegaColumn
                title="By brand"
                links={brands.map((b) => ({
                  label: b,
                  href: `/products?brand=${encodeURIComponent(b)}`,
                }))}
              />
            )}
            <MegaColumn
              title="Help me choose"
              links={[
                ...(phones.length > 1
                  ? [
                      {
                        label: "Compare phones",
                        href: `/products/${newest.slug}#compare`,
                      },
                    ]
                  : []),
                ...helpLinks,
              ]}
            />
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
            { label: "Offers", href: "/products?offers=1" },
          ].map((l) => (
            <Link key={l.href} className="big" href={l.href}>
              {l.label}
              <Icon name="right" strokeWidth={2} />
            </Link>
          ))}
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

function MegaColumn({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div>
      <h3 className="h4" style={{ marginBottom: 10 }}>
        {title}
      </h3>
      {links.map((l) => (
        <Link key={l.label} className="l" href={l.href}>
          {l.label}
        </Link>
      ))}
    </div>
  );
}
