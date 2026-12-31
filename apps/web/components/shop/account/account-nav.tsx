"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { label: "Overview", href: "/account" },
  { label: "Orders", href: "/account/orders" },
  { label: "Wishlist", href: "/account/wishlist" },
  { label: "Details and addresses", href: "/account/details" },
  { label: "Settings", href: "/account/settings" },
];

export function AccountNav() {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);

  // On small screens the menu is a row that scrolls: keep the open page in view.
  useEffect(() => {
    const on = nav.current?.querySelector<HTMLElement>(".on");
    if (nav.current && on) nav.current.scrollLeft = on.offsetLeft - 20;
  }, [pathname]);

  return (
    <nav className="side" ref={nav} aria-label="Account">
      {links.map((l) => {
        const on = l.href === "/account" ? pathname === l.href : pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={on ? "on" : undefined}
            aria-current={on ? "page" : undefined}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
