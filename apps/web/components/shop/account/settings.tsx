"use client";

import Link from "next/link";
import { notConnected } from "@/components/fx/not-connected";
import { updateShopper, useShopper } from "@/lib/mock/stores";

const options = [
  { key: "orders", name: "Order updates", note: "Messages when your order moves" },
  { key: "stock", name: "Back in stock", note: "Tell me when a saved product returns" },
  { key: "prices", name: "Price changes", note: "Tell me when a saved product changes price" },
  { key: "news", name: "News and offers", note: "Occasional arrivals and promotions" },
] as const;

export function AccountSettings() {
  const { notifications } = useShopper();
  return (
    <>
      <h2 className="h2" style={{ marginBottom: 16 }}>
        Settings
      </h2>
      <ul style={{ maxWidth: 760 }}>
        {options.map((o) => (
          <li
            key={o.key}
            className="row between"
            style={{ padding: "18px 0", borderBottom: "1px solid #DDE2EE", gap: 24 }}
          >
            <span>
              <b>{o.name}</b>
              <br />
              <span className="sm mut">{o.note}</span>
            </span>
            <button
              type="button"
              className={notifications[o.key] ? "tgl on" : "tgl"}
              role="switch"
              aria-checked={notifications[o.key]}
              aria-label={o.name}
              onClick={() =>
                updateShopper({
                  notifications: { ...notifications, [o.key]: !notifications[o.key] },
                })
              }
            />
          </li>
        ))}
      </ul>
      <div className="row wr" style={{ marginTop: 28 }}>
        <button
          type="button"
          className="btn sec2 s"
          onClick={() => notConnected("Changing your password")}
        >
          Change password
        </button>
        <Link href="/sign-in" className="btn sec2 s">
          Sign out
        </Link>
      </div>
    </>
  );
}
