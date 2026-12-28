import { Pic } from "@/components/fx/pic";
import type { Partner } from "@/lib/types";

/** A partner's logo, or the first letters of its name without one. */
export function PartnerMark({ partner }: { partner: Pick<Partner, "name" | "logoUrl"> }) {
  if (partner.logoUrl) return <Pic src={partner.logoUrl} eager />;
  const letters = partner.name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("");
  return (
    <b className="disp" aria-hidden="true">
      {letters.toUpperCase()}
    </b>
  );
}
