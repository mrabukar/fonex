"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/fx/icon";
import { Logo } from "@/components/fx/logo";
import { Overlay } from "@/components/fx/overlay";
import { useDismiss } from "@/components/fx/use-dismiss";
import { apiClient } from "@/lib/api-client";
import { ENQUIRIES, onEnquiriesChanged } from "@/lib/enquiries";
import { onOrdersChanged, ORDERS } from "@/lib/orders";
import { usePoll } from "@/lib/use-poll";

type Item = { label: string; href: string; icon: IconName; count?: number };

type Group = { label: string; icon: IconName; items: Item[] };

const products: Item = { label: "Products", href: "/admin/products", icon: "box" };
const payments: Item = { label: "Payments", href: "/admin/payments", icon: "card" };
const report: Item = { label: "Report", href: "/admin/report", icon: "file" };

/** The pages that aren't needed every day. */
const groups: Group[] = [
  {
    label: "Catalogue",
    icon: "box",
    items: [
      products,
      { label: "Categories", href: "/admin/categories", icon: "list" },
      { label: "Brands", href: "/admin/brands", icon: "tag" },
    ],
  },
  {
    label: "Locations",
    icon: "pin",
    items: [
      { label: "Branches", href: "/admin/branches", icon: "store" },
      { label: "Delivery prices", href: "/admin/delivery", icon: "truck" },
    ],
  },
  {
    label: "Website",
    icon: "globe",
    items: [
      { label: "Homepage", href: "/admin/homepage", icon: "home" },
      { label: "News", href: "/admin/news", icon: "news" },
      { label: "Partners", href: "/admin/partners", icon: "people" },
    ],
  },
];

const groupOf = (pathname: string) =>
  groups.find((group) => group.items.some((item) => pathname.startsWith(item.href)))?.label;

type AccountProps = {
  name: string;
  email: string;
  onChangePassword: () => void;
  onSignOut: () => void;
};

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

const SLIM = "fonex-admin-slim-nav";
const small = "(max-width: 1279px)";

function onSmallChange(run: () => void) {
  const query = window.matchMedia(small);
  query.addEventListener("change", run);
  return () => query.removeEventListener("change", run);
}

/** Icons only: always on a small screen, and on a large one when the person chose it in this browser. */
function useSlim() {
  const forced = useSyncExternalStore(
    onSmallChange,
    () => window.matchMedia(small).matches,
    () => false,
  );
  const [chosen, setChosen] = useState(() => {
    try {
      return window.localStorage.getItem(SLIM) === "yes";
    } catch {
      return false;
    }
  });
  const toggle = () => {
    setChosen(!chosen);
    try {
      window.localStorage.setItem(SLIM, chosen ? "no" : "yes");
    } catch {
      // Without storage the choice lasts until the page is loaded again.
    }
  };
  return { slim: forced || chosen, forced, toggle };
}

export function ConsoleNav(account: AccountProps) {
  const pathname = usePathname();
  const toConfirm = useWaiting(ORDERS, onOrdersChanged);
  const toAnswer = useWaiting(ENQUIRIES, onEnquiriesChanged);
  const { slim, forced, toggle } = useSlim();
  const here = groupOf(pathname);
  const [open, setOpen] = useState(here);
  const [flyout, setFlyout] = useState<{ label: string; top: number } | null>(null);
  const [more, setMore] = useState(false);
  const list = useDismiss<HTMLDivElement>(flyout !== null, () => setFlyout(null));

  const [seen, setSeen] = useState(pathname);
  if (pathname !== seen) {
    setSeen(pathname);
    setFlyout(null);
    setMore(false);
    if (here) setOpen(here);
  }

  const on = (href: string) => pathname.startsWith(href);
  const current = (href: string) => (on(href) ? ("page" as const) : undefined);

  const daily: Item[] = [
    { label: "Dashboard", href: "/admin/dashboard", icon: "dash" },
    { label: "Orders", href: "/admin/orders", icon: "bag", count: toConfirm },
    { label: "Enquiries", href: "/admin/enquiries", icon: "chat", count: toAnswer },
  ];
  const tabs = [...daily, products];

  const row = (item: Item) => (
    <Link
      key={item.href}
      href={item.href}
      className={on(item.href) ? "n on" : "n"}
      title={slim ? item.label : undefined}
      aria-current={current(item.href)}
    >
      <Icon name={item.icon} size={21} />
      <span>{item.label}</span>
      {item.count ? <span className="c">{item.count}</span> : null}
    </Link>
  );

  const pages = (group: Group) =>
    group.items.map((item) => (
      <Link
        key={item.href}
        href={item.href}
        className={on(item.href) ? "k on" : "k"}
        aria-current={current(item.href)}
        onClick={() => setFlyout(null)}
      >
        {item.label}
      </Link>
    ));

  const section = (group: Group) => {
    const isOpen = slim ? flyout?.label === group.label : open === group.label;
    const press = (event: React.MouseEvent<HTMLButtonElement>) => {
      if (!slim) return setOpen(isOpen ? undefined : group.label);
      const { top } = event.currentTarget.getBoundingClientRect();
      setFlyout(isOpen ? null : { label: group.label, top });
    };
    return (
      <div key={group.label}>
        <button
          type="button"
          className={here === group.label && (slim || !isOpen) ? "n on" : "n"}
          title={slim ? group.label : undefined}
          aria-expanded={isOpen}
          onClick={press}
        >
          <Icon name={group.icon} size={21} />
          <span>{group.label}</span>
          <i className="turn">
            <Icon name="down" size={16} />
          </i>
        </button>
        {slim ? (
          isOpen && (
            <div className="fly" style={{ top: flyout?.top }}>
              <p>{group.label}</p>
              {pages(group)}
            </div>
          )
        ) : (
          <div className={isOpen ? "fold open" : "fold"} inert={!isOpen}>
            <div>{pages(group)}</div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <nav className={slim ? "anav slim" : "anav"} aria-label="Admin">
        <div className="head">
          <Logo href="/admin/dashboard" label="Fonex admin" />
          {!forced && (
            <button
              type="button"
              className="fit"
              title={slim ? "Make the menu wide" : "Make the menu narrow"}
              aria-label={slim ? "Make the menu wide" : "Make the menu narrow"}
              onClick={() => {
                setFlyout(null);
                toggle();
              }}
            >
              <Icon name="panel" size={20} />
            </button>
          )}
        </div>
        <div className="list" ref={list} onScroll={() => setFlyout(null)}>
          {[...daily, payments, report].map(row)}
          <hr />
          {groups.map(section)}
        </div>
        <div className="foot">
          <Link href="/" className="n" title={slim ? "View shop" : undefined}>
            <Icon name="ext" size={21} />
            <span>View shop</span>
          </Link>
          <AccountMenu {...account} variant="side" />
        </div>
      </nav>
      <div className="atop">
        <Logo href="/admin/dashboard" label="Fonex admin" />
        <AccountMenu {...account} variant="top" />
      </div>
      <nav className="atabs" aria-label="Admin sections">
        {tabs.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={on(item.href) ? "on" : undefined}
            aria-current={current(item.href)}
          >
            <Icon name={item.icon} size={22} />
            {item.label}
            {item.count ? <span className="c">{item.count}</span> : null}
          </Link>
        ))}
        <button
          type="button"
          className={tabs.some((item) => on(item.href)) ? undefined : "on"}
          aria-haspopup="dialog"
          onClick={() => setMore(true)}
        >
          <Icon name="more" size={22} strokeWidth={3} />
          More
        </button>
      </nav>
      {more && (
        <Overlay label="All pages" className="bsheet" onClose={() => setMore(false)}>
          <nav className="amore" aria-label="All pages">
            {[{ label: "Money", items: [payments, report] }, ...groups].map((group) => (
              <section key={group.label}>
                <h2>{group.label}</h2>
                {group.items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={on(item.href) ? "on" : undefined}
                    aria-current={current(item.href)}
                    onClick={() => setMore(false)}
                  >
                    <Icon name={item.icon} size={21} />
                    {item.label}
                  </Link>
                ))}
              </section>
            ))}
          </nav>
        </Overlay>
      )}
    </>
  );
}

function AccountMenu({
  name,
  email,
  onChangePassword,
  onSignOut,
  variant,
}: AccountProps & { variant: "side" | "top" }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  const who = name || email;
  const choose = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        className={variant === "side" ? "n me" : "ib"}
        title="Your account"
        aria-label="Your account"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {variant === "side" ? (
          <>
            <i className="face">{who.charAt(0).toUpperCase()}</i>
            <span>
              {who}
              <small>Your account</small>
            </span>
            <i className="turn">
              <Icon name="sort" size={16} />
            </i>
          </>
        ) : (
          <Icon name="user" size={22} />
        )}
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
          <button type="button" onClick={choose(onSignOut)}>
            <Icon name="back" size={18} />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
