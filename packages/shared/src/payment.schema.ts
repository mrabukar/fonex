/** The ways to pay before the order arrives. Each one has its own accounts and logo. */
export const walletValues = ["evc_plus", "edahab", "zaad", "premier_wallet"] as const;
export type Wallet = (typeof walletValues)[number];

/** Card is paid on Stripe's own page, and Stripe says when it arrived. */
export const paymentMethodValues = ["on_delivery", ...walletValues, "card"] as const;
export type PaymentMethod = (typeof paymentMethodValues)[number];
/** Paid before the order goes out. */
export type OnlineMethod = Exclude<PaymentMethod, "on_delivery">;

export const wallets: Record<
  Wallet,
  {
    name: string;
    /** How a number of this company starts, after +252. Null when it isn't a phone number. */
    starts: string[] | null;
    company: string;
    /**
     * What customers dial before the number. Null when the company hasn't published one, because a
     * wrong code sends the money to the wrong place.
     */
    dial: string | null;
  }
> = {
  evc_plus: { name: "EVC Plus", starts: ["61", "77"], company: "Hormuud", dial: "*712*" },
  edahab: { name: "eDahab", starts: ["62", "65", "66"], company: "Somtel", dial: null },
  // *880* sends dollars. *220* would send shillings.
  zaad: { name: "ZAAD", starts: ["63"], company: "Telesom", dial: "*880*" },
  premier_wallet: { name: "Premier Wallet", starts: null, company: "Premier Bank", dial: null },
};

export const methodName = (method: PaymentMethod) =>
  method === "on_delivery" ? "Pay on delivery" : method === "card" ? "Card" : wallets[method].name;

/** "Paid with EVC Plus", but "Paid by card". */
export const paidWith = (method: PaymentMethod) =>
  method === "card" ? "Paid by card" : `Paid with ${methodName(method)}`;
export const payWith = (method: PaymentMethod) =>
  method === "card" ? "Pay by card" : `Pay with ${methodName(method)}`;

export const isWallet = (method: PaymentMethod): method is Wallet =>
  (walletValues as readonly string[]).includes(method);

/** +252772000043 as 772000043, the way it is typed in a wallet. */
export const walletNumber = (receiver: string) => receiver.replace(/^\+252/, "");

/**
 * The code to dial. Null for an amount with cents: phones can drop the dot, and then $4.50 would be
 * sent as $450.
 */
export function dialCode(wallet: Wallet, receiver: string, cents: number) {
  const { dial } = wallets[wallet];
  return dial && cents > 0 && cents % 100 === 0
    ? `${dial}${walletNumber(receiver)}*${cents / 100}#`
    : null;
}

/**
 * Where the money sent with a wallet is. An order that is paid when it arrives stays at "later".
 * Only the team moves it to "part" or "paid", because a customer saying so is no proof.
 */
export const payStateValues = [
  "later",
  "waiting",
  "checking",
  "not_found",
  "part",
  "paid",
  "refund_due",
  "refunded",
] as const;
export type PayState = (typeof payStateValues)[number];

type Paying = { payState: PayState; paidCents: number; totalCents: number };

/** The order can't be confirmed before the team knows about the money. */
export const payHolds = ({ payState }: Pick<Paying, "payState">) =>
  payState === "waiting" || payState === "checking" || payState === "not_found";

/** What the customer still has to pay. */
export const dueCents = ({ paidCents, totalCents }: Omit<Paying, "payState">) =>
  Math.max(0, totalCents - paidCents);

/** What checkout can offer. The numbers stay out until there is an order. */
export type ShopWallet = {
  /** Card is offered everywhere, so it is always "main". */
  wallet: OnlineMethod;
  /** For deliveries, and for branches without their own number. */
  main: boolean;
  branchIds: string[];
};
