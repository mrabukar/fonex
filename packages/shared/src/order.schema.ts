import { z } from "zod";
import type { ShopBranch } from "./branch.schema";
import {
  paymentMethodValues,
  type PaymentMethod,
  type PayState,
  type Wallet,
  type OnlineMethod,
} from "./payment.schema";

/** The most of one colour and version in an order. */
export const MAX_QUANTITY = 10;

/**
 * Saves every number the same way, as +252612345678. Somali numbers can be typed with or without
 * the country code. Returns null when it can't be a phone number.
 */
export function toPhone(text: string) {
  const typed = text.trim();
  if (/[^\d\s()+.-]/.test(typed)) return null;
  let digits = typed.replace(/\D/g, "");
  const abroad = typed.startsWith("+") || digits.startsWith("00");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("252") && (abroad || digits.length >= 12)) digits = digits.slice(3);
  else if (abroad) return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
  digits = digits.replace(/^0/, "");
  return /^[1-9]\d{8}$/.test(digits) ? `+252${digits}` : null;
}

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer`)
    .nullish()
    .transform((text) => text || null);

const id = z.string().min(1).max(60);

export const phoneField = z
  .string()
  .max(30, "Check this phone number")
  .transform((text, ctx) => {
    const phone = toPhone(text);
    if (phone) return phone;
    ctx.addIssue({ code: "custom", message: "Check this phone number" });
    return z.NEVER;
  });

export const optionalEmail = z
  .union([z.literal(""), z.email("Check this email address").max(200)])
  .nullish()
  .transform((text) => text || null);

/** "fx 7k3m9q" as FX-7K3M9Q. Returns null when it can't be an order number. */
export function toOrderNumber(text: string) {
  const code = text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/^FX(?=.{6}$)/, "");
  return /^[A-Z0-9]{6}$/.test(code) ? `FX-${code}` : null;
}

/** An order number alone shows nothing. It needs the phone number, or the key from a private link. */
export const trackProof = z
  .object({
    number: z
      .string()
      .max(30, "Check this order number")
      .transform((text, ctx) => {
        const number = toOrderNumber(text);
        if (number) return number;
        ctx.addIssue({ code: "custom", message: "Check this order number" });
        return z.NEVER;
      }),
    phone: phoneField.optional(),
    key: z
      .string()
      .regex(/^[0-9a-f]{32}$/, "Check this link")
      .optional(),
  })
  .refine((input) => input.phone || input.key, "Add the phone number you ordered with");
export const trackSchema = trackProof;
export type TrackInput = z.output<typeof trackSchema>;

export const orderSchema = z.object({
  /** Made once per checkout. Sending it again returns the same order. */
  clientKey: z.uuid(),
  name: z.string().trim().min(1, "Add your name").max(80, "Use 80 characters or fewer"),
  phone: phoneField,
  email: optionalEmail,
  delivery: z.discriminatedUnion("type", [
    z.object({
      type: z.literal("deliver"),
      districtId: id,
      landmark: z
        .string()
        .trim()
        .min(1, "Add a landmark, so the driver can find you")
        .max(200, "Use 200 characters or fewer"),
      note: optionalText(500),
    }),
    z.object({ type: z.literal("collect"), branchId: id }),
  ]),
  items: z
    .array(z.object({ variantId: id, quantity: z.number().int().min(1).max(MAX_QUANTITY) }))
    .min(1, "Your cart is empty")
    .max(50, "This is too much for one order")
    .refine(
      (items) => new Set(items.map((i) => i.variantId)).size === items.length,
      "A product is there twice",
    ),
  payMethod: z.enum(paymentMethodValues).default("on_delivery"),
  /** The total the customer saw. The order stops if it is no longer right. */
  totalCents: z.number().int().min(0),
});

export type OrderInput = z.output<typeof orderSchema>;

export const orderStageValues = [
  "to_confirm",
  "ready",
  "with_driver",
  "delivered",
  "cancelled",
] as const;
export type OrderStage = (typeof orderStageValues)[number];

export type OrderLine = {
  id: string;
  productId: string;
  name: string;
  colour: string;
  /** Empty when the product has one version. */
  size: string;
  imageUrl: string;
  tile: string | null;
  unitCents: number;
  quantity: number;
};

/** What the customer gets back after ordering. */
export type PlacedOrder = {
  number: string;
  stage: OrderStage;
  customerName: string;
  customerPhone: string;
  deliveryType: "deliver" | "collect";
  region: string | null;
  district: string | null;
  branchName: string | null;
  subtotalCents: number;
  deliveryCents: number;
  totalCents: number;
  payMethod: PaymentMethod;
  payState: PayState;
  /** What arrived through a wallet. Money taken at the door isn't in here. */
  paidCents: number;
  createdAt: Date | string;
  items: OrderLine[];
};

/** What someone with the order number and phone sees. The landmark and team notes stay out. */
export type TrackedOrder = Pick<
  PlacedOrder,
  | "number"
  | "stage"
  | "deliveryType"
  | "region"
  | "district"
  | "deliveryCents"
  | "totalCents"
  | "payMethod"
  | "payState"
  | "paidCents"
  | "createdAt"
  | "items"
> & {
  firstName: string;
  /** The last two digits. */
  phoneEnd: string;
  branch: Omit<ShopBranch, "id" | "imageUrl"> | null;
  /** Calls nobody answered while the order waits to be confirmed. */
  missed: { count: number; lastAt: Date | string } | null;
  /** When the order reached each step. Null for steps it hasn't reached. */
  confirmedAt: Date | string | null;
  withDriverAt: Date | string | null;
  deliveredAt: Date | string | null;
  /** Where to send the money. Null when nothing has to be sent, or the wallet was switched off. */
  payTo: { receiver: string; holderName: string } | null;
  /** The last two digits of the number the customer paid from. */
  payFromEnd: string | null;
  /** The other wallets this order can be paid with. */
  otherWallets: OnlineMethod[];
};

/** Why an order was stopped, so checkout can show what to change. */
export type OrderProblem = {
  message: string;
} & (
  | { code: "items_unavailable"; variantIds: string[] }
  | { code: "place_unavailable" }
  | { code: "payment_unavailable" }
  | { code: "total_changed"; totalCents: number }
);
