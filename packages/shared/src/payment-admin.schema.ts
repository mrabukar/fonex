import { z } from "zod";
import { optionalText, phoneField, toPhone, trackProof } from "./order.schema";
import {
  paymentMethodValues,
  wallets,
  walletValues,
  type OnlineMethod,
  type PaymentMethod,
  type Wallet,
} from "./payment.schema";

/** Checks that a number belongs to the wallet's company. Returns null when it can't receive money. */
export function toReceiver(wallet: Wallet, text: string) {
  const { starts } = wallets[wallet];
  if (!starts) {
    const code = text.replace(/[\s-]/g, "");
    return /^[A-Za-z0-9]{3,20}$/.test(code) ? code : null;
  }
  const phone = toPhone(text);
  return phone && starts.some((start) => phone.startsWith(`+252${start}`)) ? phone : null;
}

export function receiverHelp(wallet: Wallet) {
  const { starts, company } = wallets[wallet];
  return starts
    ? `A ${company} number, starting with ${starts.map((s) => `0${s}`).join(" or ")}.`
    : `The merchant ID from ${company}.`;
}

export const payAccountSchema = z
  .object({
    wallet: z.enum(walletValues),
    /** Null for the shop's main number. */
    branchId: z.string().min(1).max(60).nullable(),
    receiver: z.string().trim().min(1, "Add the number that receives the money").max(40),
    holderName: z
      .string()
      .trim()
      .min(1, "Add the name customers will see")
      .max(80, "Use 80 characters or fewer"),
  })
  .transform((input, ctx) => {
    const receiver = toReceiver(input.wallet, input.receiver);
    if (receiver) return { ...input, receiver };
    ctx.addIssue({ code: "custom", path: ["receiver"], message: receiverHelp(input.wallet) });
    return z.NEVER;
  });
export type PayAccountInput = z.output<typeof payAccountSchema>;

/** `receiver` is the number that was tested, in case someone changed it meanwhile. */
export const payTestedSchema = z.object({ receiver: z.string().max(40) });
export const payActiveSchema = z.object({ active: z.boolean() });

export type PayAccount = {
  id: string;
  wallet: Wallet;
  branchId: string | null;
  receiver: string;
  holderName: string;
  testedAt: Date | string | null;
  active: boolean;
};

export type AdminPayments = {
  accounts: PayAccount[];
  branches: { id: string; name: string; city: string; phone: string | null; active: boolean }[];
  /** The newest first. */
  changes: { id: string; text: string; userName: string; createdAt: Date | string }[];
};

/** The customer says the money is sent, and from which number. */
export const orderPaidSchema = trackProof.and(z.object({ from: phoneField }));
export type OrderPaid = z.output<typeof orderPaidSchema>;

export const orderMethodSchema = trackProof.and(z.object({ method: z.enum(paymentMethodValues) }));
export type OrderMethod = z.output<typeof orderMethodSchema>;

export const payReceivedSchema = z.object({
  /** What had arrived before, so two people can't save the same payment twice. */
  paidCents: z.number().int().min(0),
  amountCents: z
    .number("Add how much arrived")
    .int("Use dollars and cents")
    .min(1, "Add how much arrived")
    .max(10_000_000, "Check this amount"),
  reference: optionalText(80),
});
export type PayReceived = z.output<typeof payReceivedSchema>;

export const payRefundSchema = z.object({ reference: optionalText(80) });

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a day");

/** Days are Mogadishu days. `method` on_delivery lists the money taken at the door. */
export const paymentListQuerySchema = z
  .object({
    from: day,
    to: day,
    method: z.enum(paymentMethodValues).optional(),
    /** A branch id, or "delivery" for orders that were delivered. */
    branch: z.string().min(1).max(60).optional(),
  })
  .refine((q) => q.from <= q.to, { path: ["to"], message: "The last day comes after the first" });
export type PaymentListQuery = z.output<typeof paymentListQuerySchema>;

export type PaymentKind = "received" | "refund" | "door";

export type PaymentRow = {
  id: string;
  kind: PaymentKind;
  method: PaymentMethod;
  amountCents: number;
  receiver: string | null;
  reference: string | null;
  userName: string;
  createdAt: Date | string;
  undoneAt: Date | string | null;
  undoneBy: string | null;
  order: {
    number: string;
    customerName: string;
    branchName: string | null;
    totalCents: number;
    payTest: boolean;
  };
};

export type PaymentTotal = { cents: number; count: number };

export type PaymentList = {
  rows: PaymentRow[];
  /** More rows matched than were sent. The totals still count all of them. */
  more: boolean;
  /** Undone lines don't count. */
  wallets: ({ method: OnlineMethod } & PaymentTotal)[];
  refunds: PaymentTotal;
  door: PaymentTotal;
  branches: { id: string; name: string }[];
};
