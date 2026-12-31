import {
  catalogueProductSchema,
  type AdminProduct,
  type CatalogueProductInput,
} from "@fonex/shared";
import { isPhoneSlug, toCents, toDollars } from "@/lib/catalogue";

export const phoneSpecs = [
  "Screen",
  "Main camera",
  "Battery",
  "Processor",
  "SIM and network",
  "In the box",
];

/** A photo that is still uploading has a file and a preview, and no address yet. */
export type PhotoDraft = {
  key: string;
  url: string;
  preview?: string;
  file?: Blob;
  failed?: boolean;
};
export const photoSrc = (photo: PhotoDraft) => photo.preview ?? photo.url;

/** Rows get a key of their own, because new ones have no id until they are saved. */
export type ColourDraft = {
  key: string;
  id?: string;
  name: string;
  swatch: string;
  tile: string | null;
  images: PhotoDraft[];
  /** Keys of the sizes that can't be ordered in this colour. */
  off: string[];
};
export type SizeDraft = {
  key: string;
  id?: string;
  /** Phones only. */
  ram: string;
  /** For anything that isn't a phone, this is the whole name of the version, such as "20W". */
  storage: string;
  /** The normal price. */
  price: string;
  /** What shoppers pay while the product is on offer. */
  offer: string;
  /** What the team pays for one. Shoppers never see it. */
  cost: string;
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
  onOffer: boolean;
  preOrder: boolean;
  visible: boolean;
  branchIds: string[];
  colours: ColourDraft[];
  sizes: SizeDraft[];
  specs: SpecDraft[];
};

/** "64" and "64 gb" become "64GB". Anything else stays as typed. */
export function tidyMemory(text: string) {
  const [, amount, unit = "GB"] = /^(\d+)\s*([mgt]b)?$/i.exec(text.trim()) ?? [];
  return amount ? amount + unit.toUpperCase() : text.trim();
}

/** The name saved for a version: "4+64GB", "32+32MB", "128GB" or "20W". */
export function sizeLabel({ ram, storage }: Pick<SizeDraft, "ram" | "storage">, isPhone: boolean) {
  if (!isPhone) return storage.trim();
  const [first, second] = [tidyMemory(ram), tidyMemory(storage)];
  if (!first) return second;
  if (!second) return `${first} RAM`;
  const sameUnit = /GB$/.test(first) ? /[GT]B$/.test(second) : /MB$/.test(first + second);
  return `${sameUnit && /B$/.test(second) ? first.slice(0, -2) : first}+${second}`;
}

/** The other way round, for a version that was already saved. */
export function splitLabel(label: string, isPhone: boolean): Pick<SizeDraft, "ram" | "storage"> {
  if (!isPhone) return { ram: "", storage: label };
  const pair = /^(\d+)\s*([mgt]b)?\s*\+\s*(\d+)\s*([mgt]b)?$/i.exec(label);
  if (pair) {
    const unit = (pair[4] ?? "GB").toUpperCase();
    return {
      ram: tidyMemory(pair[1] + (pair[2] ?? (unit === "MB" ? "MB" : "GB"))),
      storage: pair[3] + unit,
    };
  }
  const only = /^(\d+[mgt]b) RAM$/i.exec(label);
  return only ? { ram: only[1], storage: "" } : { ram: "", storage: label };
}

/** An offer counts once it is lower than the normal price. The normal price is then crossed out. */
export function pricesOf({ price, offer }: SizeDraft, onOffer: boolean) {
  const normal = toCents(price);
  const lower = onOffer ? toCents(offer) : null;
  return lower !== null && normal !== null && lower < normal
    ? { priceCents: lower, oldPriceCents: normal }
    : { priceCents: normal, oldPriceCents: null };
}

export const newKey = () => crypto.randomUUID();
export const newSize = (): SizeDraft => ({
  key: newKey(),
  ram: "",
  storage: "",
  price: "",
  offer: "",
  cost: "",
});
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
    onOffer: false,
    preOrder: false,
    visible: false,
    branchIds: [],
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
    onOffer: p.sizes.some((s) => s.oldPriceCents !== null),
    preOrder: p.preOrder,
    visible: p.visible,
    branchIds: p.branchIds,
    colours: p.colours.map((c) => ({
      ...c,
      key: c.id,
      images: c.images.map((url) => ({ key: url, url })),
      off: p.variants.filter((v) => v.colourId === c.id && !v.available).map((v) => v.sizeId),
    })),
    sizes: p.sizes.length
      ? p.sizes.map((s) => ({
          key: s.id,
          id: s.id,
          ...splitLabel(s.label, isPhoneSlug(p.category.slug)),
          price: toDollars(s.oldPriceCents ?? s.priceCents),
          offer: s.oldPriceCents === null ? "" : toDollars(s.priceCents),
          cost: toDollars(s.costCents),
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
    colours: draft.colours.map(({ id, name, swatch, tile, images }) => ({
      id,
      name,
      swatch,
      tile,
      images: images.map((photo) => photo.url),
    })),
    sizes: draft.sizes.map((s) => ({
      id: s.id,
      label: sizeLabel(s, isPhone),
      ...pricesOf(s, draft.onOffer),
      costCents: toCents(s.cost),
    })),
    // A row that was added and left blank is dropped.
    specs: draft.specs
      .filter((s) => s.label.trim() || s.value.trim())
      .map(({ label, value }) => ({ label, value })),
    unavailable: draft.colours.flatMap((c) =>
      draft.sizes
        .filter((s) => c.off.includes(s.key))
        .map((s) => ({ colour: c.name.trim(), size: sizeLabel(s, isPhone) })),
    ),
  };
}

/** Problems are keyed by field, such as "name" or "sizes.0.label". The API checks the same rules. */
export function check(
  draft: ProductDraft,
  isPhone: boolean,
): { input: CatalogueProductInput } | { problems: Record<string, string> } {
  const problems = offerProblems(draft);
  const result = catalogueProductSchema.safeParse(toInput(draft, isPhone));
  if (result.success && !Object.keys(problems).length) return { input: result.data };
  for (const issue of result.error?.issues ?? []) problems[issue.path.join(".")] ??= issue.message;
  return { problems };
}

function offerProblems({ onOffer, priceOnRequest, sizes }: ProductDraft) {
  const problems: Record<string, string> = {};
  if (!onOffer || priceOnRequest) return problems;
  if (!sizes.some((s) => toCents(s.offer)))
    problems["sizes.0.offer"] = "Add an offer price, or turn the offer off";
  sizes.forEach((s, i) => {
    const [normal, offer] = [toCents(s.price), toCents(s.offer)];
    if (offer === null) return;
    if (normal === null) problems[`sizes.${i}.priceCents`] = "Add the normal price first";
    else if (offer >= normal)
      problems[`sizes.${i}.offer`] = "The offer price must be lower than the normal price";
  });
  return problems;
}
