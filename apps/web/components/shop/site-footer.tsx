"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/fx/icon";
import { Logo } from "@/components/fx/logo";
import { siteConfig } from "@/lib/content";
import { supportEmail, supportPhone } from "@/lib/mock/settings";
import { useShop } from "./shop-data";

/** Pages where the sign-up band would get in the way of finishing something. */
const quiet = ["/cart", "/account", "/track"];

const tabs: {
  label: string;
  href: string;
  icon: IconName;
  on: (path: string) => boolean;
}[] = [
  { label: "Home", href: "/", icon: "home", on: (p) => p === "/" },
  {
    label: "Shop",
    href: "/products",
    icon: "grid",
    on: (p) => p.startsWith("/products") || p === "/cart",
  },
  {
    label: "Saved",
    href: "/account/wishlist",
    icon: "heart",
    on: (p) => p === "/account/wishlist",
  },
  {
    label: "Account",
    href: "/account",
    icon: "user",
    on: (p) => (p.startsWith("/account") && p !== "/account/wishlist") || p === "/track",
  },
];

export function SiteFooter() {
  const pathname = usePathname();
  const { categories } = useShop();
  const [joined, setJoined] = useState(false);

  return (
    <footer className="ft">
      <div className="wrap">
        {!quiet.some((p) => pathname.startsWith(p)) && (
          <div className="news">
            <div>
              <h2 className="h3">New devices, before they reach the shelf</h2>
              <p style={{ marginTop: 10 }}>
                Arrivals, restocks and offers from Fonex. Unsubscribe whenever you like.
              </p>
            </div>
            {joined ? (
              <p className="b" role="status" style={{ color: "#fff" }}>
                You’re on the list.
              </p>
            ) : (
              <form
                className="row wr"
                style={{ gap: 10 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  setJoined(true);
                }}
              >
                <label className="sr" htmlFor="newsletter">
                  Email address
                </label>
                <input
                  id="newsletter"
                  className="in"
                  type="email"
                  required
                  placeholder="Email address"
                  style={{
                    flex: "1 1 220px",
                    width: "auto",
                    borderColor: "#45506F",
                  }}
                />
                <button type="submit" className="btn amb">
                  Join the list
                </button>
              </form>
            )}
          </div>
        )}
        <div className="cols">
          <div>
            <div style={{ marginBottom: 14, color: "#fff" }}>
              <Logo accent="#F5A623" />
            </div>
            <p className="no-m" style={{ maxWidth: 300 }}>
              Premier supplier of smartphones, mobile devices and accessories, connecting East
              Africa to authentic global technology.
            </p>
          </div>
          <div>
            <h3>Shop</h3>
            {categories.map((c) => (
              <Link key={c.id} href={`/products?category=${c.slug}`}>
                {c.name}
              </Link>
            ))}
            <Link href="/products?offers=1">Offers</Link>
          </div>
          <div>
            <h3>Fonex</h3>
            <Link href="/about">About</Link>
            <Link href="/why-fonex">Why Fonex</Link>
            <Link href="/partnerships">Partnerships</Link>
            <Link href="/news">News</Link>
            <Link href="/track">Track an order</Link>
            <Link href="/contact">Contact</Link>
          </div>
          <div>
            <h3>Get in touch</h3>
            <a href={supportPhone.href}>{supportPhone.label}</a>
            <a href={`mailto:${supportEmail}`}>{supportEmail}</a>
            <p style={{ padding: "6px 0" }}>{siteConfig.address}</p>
          </div>
        </div>
        <div className="legal">
          <span>{siteConfig.copyright}</span>
          <span>Established {siteConfig.established}, Mogadishu, Somalia</span>
        </div>
      </div>
      <nav className="tabs-m" aria-label="Quick navigation">
        {tabs.map((t) => (
          <Link
            key={t.label}
            href={t.href}
            className={t.on(pathname) ? "on" : undefined}
            aria-current={t.on(pathname) ? "page" : undefined}
          >
            <Icon name={t.icon} size={23} strokeWidth={2} />
            {t.label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
