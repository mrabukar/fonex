import {
  catalogueProductSchema,
  type AdminProduct,
  type CatalogueProductInput,
} from "@fonex/shared";
import { toCents, toDollars } from "@/lib/catalogue";

export const phoneSpecs = [
  "Screen",
  "Main camera",
  "Battery",
  "Processor",
  "SIM and network",
  "In the box",
];

/** Rows get a key of their own, because new ones have no id until they are saved. */
export type ColourDraft = {
  key: string;
  id?: string;
  name: string;
  swatch: string;
  tile: string | null;
  images: string[];
  /** Keys of the sizes that can't be ordered in this colour. */
  off: string[];
};
export type SizeDraft = {
  key: string;
  id?: string;
  label: string;
  price: string;
  oldPrice: string;
};
export type SpecDraft = { key: string; label: string; value: string; custom?: boolean };

/** Prices are kept as typed until the page is saved. */
export type ProductDraft = {
  name: string;
  categoryId: string;
  brandId: string;
  code: string;
  summary: string;
  description: string;
  warranty: string;
  tag: string;
  tier: "" | "flagship" | "mid_range";
  priceOnRequest: boolean;
  preOrder: boolean;
  visible: boolean;
  colours: ColourDraft[];
  sizes: SizeDraft[];
  specs: SpecDraft[];
};

export const newKey = () => crypto.randomUUID();
export const newSize = (): SizeDraft => ({ key: newKey(), label: "", price: "", oldPrice: "" });
export const blankPhoneSpecs = (): SpecDraft[] =>
  phoneSpecs.map((label) => ({ key: newKey(), label, value: "" }));

export function emptyDraft(categoryId: string): ProductDraft {
  return {
    name: "",
    categoryId,
    brandId: "",
    code: "",
    summary: "",
    description: "",
    warranty: "",
    tag: "",
    tier: "",
    priceOnRequest: false,
    preOrder: false,
    visible: false,
    colours: [],
    sizes: [newSize()],
    specs: blankPhoneSpecs(),
  };
}

export function toDraft(p: AdminProduct): ProductDraft {
  return {
    name: p.name,
    categoryId: p.categoryId,
    brandId: p.brandId ?? "",
    code: p.code ?? "",
    summary: p.summary ?? "",
    description: p.description ?? "",
    warranty: p.warranty ?? "",
    tag: p.tag ?? "",
    tier: p.tier ?? "",
    priceOnRequest: p.priceOnRequest,
    preOrder: p.preOrder,
    visible: p.visible,
    colours: p.colours.map((c) => ({
      key: c.id,
      ...c,
      off: p.variants.filter((v) => v.colourId === c.id && !v.available).map((v) => v.sizeId),
    })),
    sizes: p.sizes.length
      ? p.sizes.map((s) => ({
          key: s.id,
          id: s.id,
          label: s.label,
          price: toDollars(s.priceCents),
          oldPrice: toDollars(s.oldPriceCents),
        }))
      : [newSize()],
    specs: p.specs.map((s) => ({ key: newKey(), ...s })),
  };
}

/** Shoppers sort by these, so they are read from specifications like "6.88-inch HD" and "5,000mAh". */
function specNumber(specs: SpecDraft[], label: string, pattern: RegExp) {
  const value = specs.find((s) => s.label.trim().toLowerCase() === label)?.value ?? "";
  const digits = pattern.exec(value.replace(/(\d),(?=\d{3})/g, "$1"))?.[1];
  return digits ? Number(digits) : null;
}
const screen = /(?<![\d.])(\d{1,2}(?:\.\d+)?)(?:\s*-?\s*in(?:ch(?:es)?)?\b|\s*["”″]|\s*$)/i;
const battery = /(?<![\d.])(\d{2,6})\s*(?:mah\b|$)/i;

function toInput(draft: ProductDraft, isPhone: boolean) {
  return {
    ...draft,
    brandId: draft.brandId || null,
    tier: (isPhone && draft.tier) || null,
    screenInches: specNumber(draft.specs, "screen", screen),
    batteryMah: specNumber(draft.specs, "battery", battery),
    colours: draft.colours.map(({ id, name, swatch, tile }) => ({ id, name, swatch, tile })),
    sizes: draft.sizes.map((s) => ({
      id: s.id,
      label: s.label,
      priceCents: toCents(s.price),
      oldPriceCents: toCents(s.oldPrice),
    })),
    // A row that was added and left blank is dropped.
    specs: draft.specs
      .filter((s) => s.label.trim() || s.value.trim())
      .map(({ label, value }) => ({ label, value })),
    unavailable: draft.colours.flatMap((c) =>
      draft.sizes
        .filter((s) => c.off.includes(s.key))
        .map((s) => ({ colour: c.name.trim(), size: s.label.trim() })),
    ),
  };
}

/** Problems are keyed by field, such as "name" or "sizes.0.label". The API checks the same rules. */
export function check(
  draft: ProductDraft,
  isPhone: boolean,
): { input: CatalogueProductInput } | { problems: Record<string, string> } {
  const result = catalogueProductSchema.safeParse(toInput(draft, isPhone));
  if (result.success) return { input: result.data };
  const problems: Record<string, string> = {};
  for (const issue of result.error.issues) problems[issue.path.join(".")] ??= issue.message;
  return { problems };
}
