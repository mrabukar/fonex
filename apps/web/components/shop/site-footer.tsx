"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/fx/icon";
import { Logo } from "@/components/fx/logo";
import { siteConfig } from "@/lib/content";
import { supportEmail, supportPhone } from "@/lib/mock/settings";
import { useShop } from "./shop-data";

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
    href: "/wishlist",
    icon: "heart",
    on: (p) => p === "/wishlist",
  },
  {
    label: "Track",
    href: "/track",
    icon: "truck",
    on: (p) => p === "/track",
  },
];

export function SiteFooter() {
  const pathname = usePathname();
  const { categories } = useShop();

  return (
    <footer className="ft">
      <div className="wrap">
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
            <Link href="/partnerships">Partners</Link>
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
