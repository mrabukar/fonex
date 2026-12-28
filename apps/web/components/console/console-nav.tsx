"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/fx/icon";
import { Logo } from "@/components/fx/logo";
import { useDismiss } from "@/components/fx/use-dismiss";
import { apiClient } from "@/lib/api-client";
import { ENQUIRIES, onEnquiriesChanged } from "@/lib/enquiries";
import { resetMockData } from "@/lib/mock/create-store";
import { onOrdersChanged, ORDERS } from "@/lib/orders";
import { usePoll } from "@/lib/use-poll";

type Item = { label: string; href: string; icon: IconName; count?: number };

const shopItems: Item[] = [
  { label: "Products", href: "/admin/products", icon: "box" },
  { label: "Categories", href: "/admin/categories", icon: "list" },
  { label: "Brands", href: "/admin/brands", icon: "tag" },
  { label: "Branches", href: "/admin/branches", icon: "pin" },
  { label: "Delivery", href: "/admin/delivery", icon: "truck" },
  { label: "Payments", href: "/admin/payments", icon: "card" },
  { label: "Homepage", href: "/admin/homepage", icon: "home" },
  { label: "News", href: "/admin/news", icon: "news" },
  { label: "Partners", href: "/admin/partners", icon: "store" },
];

const moreItems = shopItems.slice(1);

type AccountProps = { email: string; onChangePassword: () => void; onSignOut: () => void };

/** How many orders, payments or messages wait for the team. It keeps the last count when the server can't be reached. */
function useWaiting(path: string, onChanged: (run: () => void) => () => void) {
  const [count, setCount] = useState(0);
  const load = useCallback(() => {
    apiClient.get<{ count: number }>(`${path}/waiting`).then(
      (waiting) => setCount(waiting.count),
      () => {},
    );
  }, [path]);
  usePoll(load);
  useEffect(() => onChanged(load), [onChanged, load]);
  return count;
}

export function ConsoleNav(account: AccountProps) {
  const pathname = usePathname();
  const toConfirm = useWaiting(ORDERS, onOrdersChanged);
  const toAnswer = useWaiting(ENQUIRIES, onEnquiriesChanged);
  const on = (href: string) => pathname.startsWith(href);

  const daily: Item[] = [
    { label: "Dashboard", href: "/admin/dashboard", icon: "dash" },
    { label: "Orders", href: "/admin/orders", icon: "bag", count: toConfirm },
    { label: "Enquiries", href: "/admin/enquiries", icon: "chat", count: toAnswer },
  ];

  const row = (item: Item) => (
    <Link
      key={item.href}
      href={item.href}
      className={on(item.href) ? "n on" : "n"}
      title={item.label}
      aria-current={on(item.href) ? "page" : undefined}
    >
      <Icon name={item.icon} size={21} />
      <span>{item.label}</span>
      {item.count ? <span className="c">{item.count}</span> : null}
    </Link>
  );

  const moreOn = moreItems.some((i) => on(i.href));

  return (
    <>
      <nav className="anav" aria-label="Admin">
        <Logo href="/admin/dashboard" label="Fonex admin" />
        {daily.map(row)}
        <hr />
        {shopItems.map(row)}
        <div className="gap" />
        <Link href="/" className="n" title="View shop">
          <Icon name="ext" size={21} />
          <span>View shop</span>
        </Link>
        <AccountMenu {...account} variant="side" />
      </nav>
      <div className="atop">
        <Logo href="/admin/dashboard" label="Fonex admin" />
        <AccountMenu {...account} variant="top" />
      </div>
      <nav className="atabs" aria-label="Admin sections">
        {[...daily, shopItems[0]].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={on(item.href) ? "on" : undefined}
            aria-current={on(item.href) ? "page" : undefined}
          >
            <Icon name={item.icon} size={22} />
            {item.label}
            {item.count ? <span className="c">{item.count}</span> : null}
          </Link>
        ))}
        <Link href="/admin/categories" className={moreOn ? "on" : undefined}>
          <Icon name="more" size={22} strokeWidth={3} />
          More
        </Link>
      </nav>
    </>
  );
}

/** Phone only: the pages behind "More". */
export function MoreNav() {
  const pathname = usePathname();
  return (
    <nav className="chips only-m" aria-label="More" style={{ marginBottom: 18 }}>
      {moreItems.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className={pathname.startsWith(i.href) ? "chip on" : "chip"}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

function AccountMenu({
  email,
  onChangePassword,
  onSignOut,
  variant,
}: AccountProps & { variant: "side" | "top" }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  const choose = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        className={variant === "side" ? "n" : "ib"}
        title="Your account"
        aria-label="Your account"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name="user" size={variant === "side" ? 21 : 22} />
        {variant === "side" && <span>Your account</span>}
      </button>
      {open && (
        <div className={`pop account ${variant}`}>
          <p className="sm mut">{email}</p>
          {variant === "top" && (
            <Link href="/" onClick={() => setOpen(false)}>
              <Icon name="ext" size={18} />
              View shop
            </Link>
          )}
          <button type="button" onClick={choose(onChangePassword)}>
            <Icon name="lock" size={18} />
            Change password
          </button>
          <button type="button" onClick={choose(resetMockData)}>
            <Icon name="box" size={18} />
            Reset sample data
          </button>
          <button type="button" onClick={choose(onSignOut)}>
            <Icon name="back" size={18} />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
