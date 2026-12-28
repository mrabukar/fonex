"use client";

import { useState } from "react";
import { externalUrl } from "@/lib/format";
import { kindOf, partnerKinds } from "@/lib/partner-kinds";
import type { Partner } from "@/lib/types";
import { PartnerMark } from "./partner-mark";

export function PartnerList({ partners, filters }: { partners: Partner[]; filters: boolean }) {
  const [shown, setShown] = useState<Partner["type"] | "all">("all");
  const counts = partnerKinds
    .map((k) => ({ ...k, count: partners.filter((p) => p.type === k.type).length }))
    .filter((k) => k.count > 0);
  const tabs = [{ type: "all" as const, short: "All", count: partners.length }, ...counts];

  return (
    <div className="pt-list">
      {filters && counts.length > 1 && (
        <div className="pt-tabs" role="group" aria-label="Kind of partner">
          {tabs.map((t) => (
            <button
              key={t.type}
              type="button"
              aria-pressed={shown === t.type}
              onClick={() => setShown(t.type)}
            >
              {t.short} <span>{t.count}</span>
            </button>
          ))}
        </div>
      )}
      <ul>
        {partners
          .filter((p) => shown === "all" || p.type === shown)
          .map((p) => (
            <li key={p.id}>
              <span className="mark">
                <PartnerMark partner={p} />
              </span>
              <div>
                <h3 className="disp">{p.name}</h3>
                <span className="mut">{kindOf(p.type).one}</span>
              </div>
              {p.description && <p>{p.description}</p>}
              {p.websiteUrl && (
                <a
                  href={externalUrl(p.websiteUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link"
                >
                  Visit website<span className="sr"> of {p.name}, opens in a new tab</span>
                </a>
              )}
            </li>
          ))}
      </ul>
    </div>
  );
}
