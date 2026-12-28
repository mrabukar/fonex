import type { PaymentMethod } from "@fonex/shared";
import { useEffect, useState } from "react";

export type Draft = {
  step: 1 | 2 | 3;
  name: string;
  phone: string;
  email: string;
  way: "deliver" | "collect";
  districtId: string;
  landmark: string;
  note: string;
  branchId: string;
  /** Empty until it is chosen. */
  pay: PaymentMethod | "";
};

const blank: Draft = {
  step: 1,
  name: "",
  phone: "",
  email: "",
  way: "deliver",
  districtId: "",
  landmark: "",
  note: "",
  branchId: "",
  pay: "",
};

let kept = blank;
const keep = (draft: Draft) => {
  kept = draft;
};

/** What was typed stays after a visit to the cart. It is never saved on the device. */
export function useDraft() {
  const [draft, setDraft] = useState(() => kept);
  useEffect(() => keep(draft), [draft]);
  return {
    draft,
    change: (next: Partial<Draft>) => setDraft((now) => ({ ...now, ...next })),
    clear: () => setDraft(blank),
  };
}
