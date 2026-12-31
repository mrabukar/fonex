"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  methodName,
  payWith as payWithText,
  orderSchema,
  wallets as walletInfo,
  type DeliveryRegion,
  type PaymentMethod,
  type ShopWallet,
  type Wallet,
} from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { WalletMark } from "@/components/fx/wallet-mark";
import { Logo } from "@/components/fx/logo";
import { GoneNote } from "@/components/shop/gone-note";
import { LoadFailed } from "@/components/shop/load-failed";
import { useShop } from "@/components/shop/shop-data";
import { clearCart, useCartItems } from "@/lib/cart";
import { directionsLink } from "@/lib/branches";
import { isAt } from "@/lib/catalogue";
import { plural, total } from "@/lib/format";
import { useHydrated } from "@/lib/mock/create-store";
import { supportPhone } from "@/lib/mock/settings";
import { unitCount } from "@/lib/mock/stores";
import { startCard } from "@/lib/pay-order";
import { keepTracking } from "@/lib/track-order";
import { BranchChoice } from "./branch-choice";
import { DistrictSearch } from "./district-search";
import { type Draft, useDraft } from "./draft";
import { keepLastOrder, lastOrder, type Placed } from "./last-order";
import { LiveTicket } from "./live-ticket";
import { Option } from "./option";
import { OrderPlaced } from "./order-placed";
import { mainItem, OrderRing } from "./order-ring";
import { phoneError } from "./phone-error";
import { sendOrder } from "./send-order";

type Errors = Partial<Record<keyof Draft, string>>;
/** Why the last try didn't work. `was` and `prices` are what the shopper saw then. */
type Notice = { text: string; was?: number; prices?: Record<string, number> };

const QUESTIONS = {
  1: "Who is it for?",
  2: "How do you want to get it?",
  3: "Ready to order?",
};

const money = (cents: number) => total(cents / 100);
const feeText = (cents: number) => (cents ? money(cents) : "Free");

/** `regions` is null when the delivery places didn't load. */
export function CheckoutPage({
  regions,
  wallets,
}: {
  regions: DeliveryRegion[] | null;
  wallets: ShopWallet[];
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const { items, gone } = useCartItems();
  const { failed } = useShop();
  const [placed, setPlaced] = useState<Placed | null>(null);
  // These live here, so they survive when the shop doesn't load after a try.
  const form = useDraft();
  const [notice, setNotice] = useState<Notice | null>(null);
  /** The order is placed, and the page to pay it is opening. */
  const [paying, setPaying] = useState(false);

  // After a reload the ticket comes back, unless a new cart was started.
  const ticket =
    placed ?? (hydrated && !failed && !items.length && !gone.length ? lastOrder() : null);

  return (
    <>
      <header style={{ borderBottom: "1px solid #DDE2EE" }}>
        <div className="wrap row between" style={{ height: 80 }}>
          <Logo />
          <div className="row" style={{ gap: 20 }}>
            <span className="row sm b no-m" style={{ gap: 8 }}>
              <Icon name="lock" size={18} />
              Checkout
            </span>
            <a href={supportPhone.href} className="sm b">
              <span className="no-m">Need help? </span>
              {supportPhone.label}
            </a>
          </div>
        </div>
      </header>
      {paying ? (
        <main className="wrap" style={{ paddingBlock: 72 }}>
          <p className="lead" role="status">
            Your order is in. Opening your payment…
          </p>
        </main>
      ) : ticket ? (
        <OrderPlaced placed={ticket} />
      ) : !hydrated ? null : failed ? (
        <main>
          <LoadFailed
            title="Checkout didn’t load"
            text="Nothing was lost from your cart. Try again."
          />
        </main>
      ) : items.length ? (
        <Form
          regions={regions}
          wallets={wallets}
          form={form}
          notice={notice}
          setNotice={setNotice}
          onPlaced={(next) => {
            const { number, customerPhone, payMethod } = next.order;
            if (payMethod !== "on_delivery") {
              setPaying(true);
              keepTracking(number, customerPhone);
              clearCart();
              form.clear();
              if (payMethod === "card")
                // Straight to Stripe. If that fails, the order page offers it again.
                return void startCard(number, { phone: customerPhone })
                  .then(({ url }) => {
                    if (url) window.location.assign(url);
                    else router.replace(`/track?order=${number}`);
                  })
                  .catch(() => router.replace(`/track?order=${number}`));
              return router.replace(`/track?order=${number}`);
            }
            keepLastOrder(next);
            clearCart();
            form.clear();
            setPlaced(next);
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <main className="wrap" style={{ paddingTop: 24 }}>
          <GoneNote gone={gone} />
          <div className="empty" style={{ paddingBlock: 72 }}>
            <h1 className="h2">There’s nothing to check out</h1>
            <p className="mut">Your cart is empty.</p>
            <Link href="/products" className="btn pri">
              Start shopping
            </Link>
          </div>
        </main>
      )}
    </>
  );
}

const walletNote = (wallet: Wallet | "card") =>
  wallet === "card"
    ? "Visa or Mastercard, on Stripe’s secure page."
    : walletInfo[wallet].starts
      ? `Pay from your ${walletInfo[wallet].company} phone.`
      : `Pay in the ${walletInfo[wallet].name} app.`;

function Form({
  regions,
  wallets,
  form: { draft, change },
  notice,
  setNotice,
  onPlaced,
}: {
  regions: DeliveryRegion[] | null;
  wallets: ShopWallet[];
  form: ReturnType<typeof useDraft>;
  notice: Notice | null;
  setNotice: (notice: Notice | null) => void;
  onPlaced: (placed: Placed) => void;
}) {
  const router = useRouter();
  const { items, gone } = useCartItems();
  const { branches } = useShop();
  const [errors, setErrors] = useState<Errors>({});
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // Everything chosen is looked up again, so a place that was switched off can't stay chosen.
  const eligible = branches.filter((b) => items.every((i) => isAt(i.product, b.id)));
  const canDeliver = Boolean(regions?.length);
  const canCollect = eligible.length > 0;
  const way =
    draft.way === "deliver"
      ? !canDeliver && canCollect
        ? "collect"
        : "deliver"
      : canCollect
        ? "collect"
        : "deliver";
  const region = regions?.find((r) => r.districts.some((d) => d.id === draft.districtId));
  const district = region?.districts.find((d) => d.id === draft.districtId);
  const branch = eligible.find((b) => b.id === draft.branchId);
  const placeText =
    way === "collect"
      ? branch && [`${branch.name}, ${branch.city}`, branch.address].filter(Boolean).join(". ")
      : district &&
        [`${district.name}, ${region!.name}`, draft.landmark.trim()].filter(Boolean).join(". ");
  const placeChosen = way === "collect" ? Boolean(branch) : Boolean(district && draft.landmark);
  // A branch can have its own number, and a delivery always pays the main one.
  const offered = wallets
    .filter((w) => w.main || (way === "collect" && branch && w.branchIds.includes(branch.id)))
    .map((w) => w.wallet);
  // Paid first, by phone or card, for delivery and pickup alike.
  const ways: PaymentMethod[] = offered;
  const pay = offered.length ? ways.find((w) => w === draft.pay) : "on_delivery";
  const payWith = pay && pay !== "on_delivery" ? payWithText(pay) : "";
  const step = draft.step === 3 && !placeChosen ? 2 : draft.step;
  // Never paid at the door or the branch while there is a way to pay first.
  const payLabel = step === 3 && payWith ? payWith : offered.length ? "To pay" : "";

  const subtotal = items.reduce((sum, i) => sum + i.unitCents * i.quantity, 0);
  const fee = step === 1 ? null : way === "collect" ? 0 : (district?.feeCents ?? null);
  const due = subtotal + (fee ?? 0);
  const units = plural(unitCount(items), "item");
  const soon = items.find((i) => i.product.stock === "pre_order");
  const busy = sending || refreshing;

  // Tell screen readers and keyboard users which step just opened, and show the ring.
  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step]);

  const lines = items.map((item) => {
    const before = notice?.prices?.[item.key];
    return {
      ...item,
      oldPrice: before !== undefined && before !== item.unitCents ? before / 100 : undefined,
    };
  });

  function go(next: Draft["step"]) {
    moved.current = true;
    setErrors({});
    setNotice(null);
    change({ step: next });
  }

  function set(next: Partial<Draft>) {
    change(next);
    const cleared = Object.fromEntries(Object.keys(next).map((key) => [key, undefined]));
    setErrors((now) => ({ ...now, ...cleared }));
  }

  function field(key: "name" | "phone" | "email" | "landmark" | "note") {
    return {
      id: key,
      name: key,
      value: draft[key],
      className: errors[key] ? "in err" : "in",
      "aria-invalid": Boolean(errors[key]),
      "aria-describedby": errors[key] ? `${key}-error` : undefined,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => set({ [key]: e.target.value }),
    };
  }

  function findErrors() {
    const next: Errors = {};
    if (step === 1) {
      if (!draft.name.trim()) next.name = "Add your name.";
      if (phoneError(draft.phone)) next.phone = phoneError(draft.phone);
      if (!orderSchema.shape.email.safeParse(draft.email.trim()).success)
        next.email = "This email doesn’t look right.";
    } else if (step === 2 && way === "deliver") {
      if (!district) next.districtId = "Choose your district from the list.";
      if (!draft.landmark.trim()) next.landmark = "Add a landmark, so the driver can find you.";
    } else if (step === 2) {
      if (!branch) next.branchId = "Choose a branch.";
    } else if (!pay) next.pay = "Choose how you want to pay.";
    return next;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const next = findErrors();
    const first = Object.keys(next)[0];
    if (first) {
      setErrors(next);
      document.getElementById(first)?.focus();
      return;
    }
    if (step === 1) return go(2);
    if (step === 2) {
      // What was picked for the shopper is kept too.
      change({ way, landmark: draft.landmark.trim() });
      return go(3);
    }

    setNotice(null);
    setSending(true);
    const result = await sendOrder({
      name: draft.name.trim(),
      phone: draft.phone.trim(),
      email: draft.email.trim(),
      delivery:
        way === "collect"
          ? { type: "collect", branchId: branch!.id }
          : {
              type: "deliver",
              districtId: district!.id,
              landmark: draft.landmark,
              note: draft.note,
            },
      items: items.map((i) => ({ variantId: i.key, quantity: i.quantity })),
      payMethod: pay,
      totalCents: due,
    });
    setSending(false);
    if ("order" in result)
      return onPlaced({
        order: result.order,
        place: placeText!,
        directions:
          way === "collect" && branch!.latitude !== null && branch!.longitude !== null
            ? directionsLink(branch!.latitude, branch!.longitude)
            : null,
      });
    if ("failed" in result) return setNotice({ text: result.failed });

    // Something changed in the shop since this page was opened, so read it again.
    const { problem } = result;
    if (problem.code === "place_unavailable") {
      go(2);
      change({ districtId: "", branchId: "" });
    }
    if (problem.code === "payment_unavailable") change({ pay: "" });
    if (problem.code === "total_changed")
      setNotice({
        text: problem.message,
        was: due,
        prices: Object.fromEntries(items.map((i) => [i.key, i.unitCents])),
      });
    // The note about the cart names a product that is gone.
    else if (problem.code !== "items_unavailable" || !problem.variantIds.length)
      setNotice({ text: problem.message });
    startRefresh(() => router.refresh());
  }

  const error = (key: keyof Draft) =>
    errors[key] && (
      <span id={`${key}-error`} className="hint e">
        {errors[key]}
      </span>
    );
  const optional = (
    <span className="mut" style={{ fontWeight: 500 }}>
      (optional)
    </span>
  );
  const goneNote = <GoneNote gone={gone} />;
  const problem = notice && !refreshing && (
    <div className="heads-up" role="alert">
      {notice.was !== undefined && notice.was !== due ? (
        <>
          <b>The total has changed</b>
          <br />
          It was {money(notice.was)} and is now {money(due)}. Check it, then place your order.
        </>
      ) : (
        notice.text
      )}
    </div>
  );
  const ticket = (
    <LiveTicket
      items={lines}
      name={draft.name.trim()}
      phone={draft.phone.trim()}
      collect={step > 1 && way === "collect"}
      place={(step > 1 && placeText) || ""}
      placeId={(way === "collect" ? branch?.id : district?.id) ?? ""}
      fee={fee === null ? "" : feeText(fee)}
      payWith={payLabel}
      due={money(due)}
    />
  );

  const finished = [
    { step: 1 as const, title: "Your details", said: `${draft.name}, ${draft.phone}` },
    { step: 2 as const, title: way === "collect" ? "Pickup" : "Delivery", said: placeText },
  ].filter((s) => s.step < step);
  const main = mainItem(items);
  const ring = <OrderRing image={main.image} tile={main.tile} reached={step - 1} />;

  return (
    <main>
      <h1 className="sr">Checkout</h1>
      <div className="order-strip only-tm">
        <div className="wrap">
          {ring}
          <div>
            <p className="mut">Step {step} of 3</p>
            <strong className="disp">{money(due)}</strong>
            {step < 3 && (
              <button
                type="button"
                aria-expanded={summaryOpen}
                onClick={() => setSummaryOpen(!summaryOpen)}
              >
                {summaryOpen ? "Hide order" : `See order, ${units}`}
                <Icon name={summaryOpen ? "up" : "down"} size={18} />
              </button>
            )}
          </div>
        </div>
        {summaryOpen && step < 3 && (
          <div className="wrap inside">
            {ticket}
            <Link href="/cart" className="link">
              Edit cart
            </Link>
          </div>
        )}
      </div>
      <div className="wrap two checkout">
        <form onSubmit={submit} noValidate>
          {finished.map((s) => (
            <section className="step" key={s.step}>
              <div className="row between">
                <h2 className="h4">{s.title}</h2>
                <button
                  type="button"
                  className="link"
                  style={{ minHeight: 44 }}
                  onClick={() => go(s.step)}
                >
                  Change<span className="sr"> {s.title.toLowerCase()}</span>
                </button>
              </div>
              <p className="said">{s.said}</p>
            </section>
          ))}
          <p className="mut no-tm">Step {step} of 3</p>
          <h2 className="h2" ref={heading} tabIndex={-1} style={{ outline: 0 }}>
            {step === 3 && offered.length ? "How do you want to pay?" : QUESTIONS[step]}
          </h2>
          {step < 3 && <div className="gone">{goneNote}</div>}
          {step === 1 && (
            <div className="stack" style={{ gap: 18, paddingTop: 24 }}>
              <div className="g2">
                <div className="fld">
                  <label htmlFor="name">Full name</label>
                  <input {...field("name")} autoComplete="name" maxLength={80} />
                  {error("name")}
                </div>
                <div className="fld">
                  <label htmlFor="phone">Phone number</label>
                  <input
                    {...field("phone")}
                    placeholder="061 234 5678"
                    inputMode="tel"
                    autoComplete="tel"
                    maxLength={30}
                  />
                  {error("phone") || (
                    <span className="hint">We call this number to confirm your order.</span>
                  )}
                </div>
              </div>
              <div className="fld">
                <label htmlFor="email">Email {optional}</label>
                <input {...field("email")} type="email" autoComplete="email" maxLength={200} />
                {error("email")}
              </div>
              <button type="submit" className="btn pri">
                Continue to delivery
              </button>
            </div>
          )}
          {step === 2 && (
            <div className="stack" style={{ gap: 18, paddingTop: 24 }}>
              {problem}
              <div className="g2" role="radiogroup" aria-label="Delivery or pickup">
                <Option
                  on={way === "deliver" && canDeliver}
                  off={!canDeliver}
                  title="Delivery"
                  note={
                    regions === null
                      ? "The delivery places didn’t load"
                      : canDeliver
                        ? "The fee depends on your district"
                        : "We don’t deliver at the moment"
                  }
                  onPick={() => set({ way: "deliver" })}
                />
                <Option
                  on={way === "collect"}
                  off={!canCollect}
                  title="In-store pickup"
                  note={
                    canCollect
                      ? "Free"
                      : soon
                        ? `${soon.name} is arriving soon, so it can’t be picked up yet`
                        : "No branch has everything in your order"
                  }
                  onPick={() => set({ way: "collect" })}
                />
              </div>
              {regions === null && (
                <button
                  type="button"
                  className="btn sec2 s"
                  style={{ alignSelf: "flex-start" }}
                  onClick={() => startRefresh(() => router.refresh())}
                >
                  {refreshing ? "Loading…" : "Load delivery places again"}
                </button>
              )}
              {way === "collect" ? (
                <BranchChoice
                  branches={eligible}
                  chosen={draft.branchId}
                  onPick={(branchId) => set({ branchId })}
                  error={errors.branchId}
                />
              ) : canDeliver ? (
                <>
                  <div className="fld">
                    <label htmlFor="districtId">Your district</label>
                    <DistrictSearch
                      regions={regions!}
                      chosen={district?.id ?? ""}
                      onPick={(districtId) => set({ districtId })}
                      feeText={feeText}
                      problem={errors.districtId ? "districtId-error" : undefined}
                    />
                    {error("districtId") || (
                      <span className="hint" role="status">
                        {!district
                          ? "You’ll see what delivery costs there."
                          : district.feeCents
                            ? `Delivery to ${district.name} costs ${money(district.feeCents)}.`
                            : `Delivery to ${district.name} is free.`}
                      </span>
                    )}
                  </div>
                  <div className="fld">
                    <label htmlFor="landmark">Nearest landmark</label>
                    <input
                      {...field("landmark")}
                      placeholder="A mosque, market, school or junction"
                      maxLength={200}
                    />
                    {error("landmark") || (
                      <span className="hint">
                        This helps the driver find you when there is no street number.
                      </span>
                    )}
                  </div>
                  <div className="fld">
                    <label htmlFor="note">Delivery note {optional}</label>
                    <input {...field("note")} maxLength={500} />
                  </div>
                </>
              ) : (
                !canCollect && (
                  <p>
                    You can still order by phone. Call{" "}
                    <a href={supportPhone.href} className="link">
                      {supportPhone.label}
                    </a>
                    .
                  </p>
                )
              )}
              {(canDeliver || canCollect) && (
                <button type="submit" className="btn pri" aria-disabled={busy}>
                  {refreshing ? "Checking…" : "Continue"}
                </button>
              )}
            </div>
          )}
          {step === 3 && (
            <div className="stack" style={{ gap: 18, paddingTop: 24 }}>
              {offered.length ? (
                <div className="stack" style={{ gap: 12 }}>
                  <p className="mut">
                    Place the order first. If you pay by phone, we then show you exactly what to do.
                  </p>
                  <div
                    className="stack"
                    style={{ gap: 12 }}
                    role="radiogroup"
                    aria-label="How do you want to pay?"
                    aria-describedby={errors.pay ? "pay-error" : undefined}
                  >
                    {ways.map((method, i) => (
                      <Option
                        key={method}
                        id={i ? undefined : "pay"}
                        on={pay === method}
                        title={
                          method !== "on_delivery"
                            ? methodName(method)
                            : way === "collect"
                              ? "Pay at pickup"
                              : "Pay on delivery"
                        }
                        note={
                          method !== "on_delivery"
                            ? walletNote(method)
                            : way === "collect"
                              ? "Nothing to pay now. Pay at the branch."
                              : "Nothing to pay now. Pay the driver when it arrives."
                        }
                        mark={<WalletMark method={method} size={44} />}
                        onPick={() => set({ pay: method })}
                      />
                    ))}
                  </div>
                  {error("pay")}
                </div>
              ) : (
                <p
                  className="row"
                  style={{ background: "#F4F6FB", borderRadius: 12, padding: "14px 16px" }}
                >
                  <Icon name="info" />
                  <span>
                    <b>{way === "collect" ? "Pay at pickup." : "Pay on delivery."}</b> Nothing to
                    pay now.
                  </span>
                </p>
              )}
              {!refreshing && goneNote}
              <div className="only-tm on-page">{ticket}</div>
              {problem}
              <button
                type="submit"
                className="btn amb"
                style={{ minHeight: 58, fontSize: 18 }}
                aria-disabled={busy}
              >
                {sending
                  ? "Placing your order…"
                  : refreshing
                    ? "Checking the new total…"
                    : payWith
                      ? `Place order, then pay ${money(due)}`
                      : `Place order, ${money(due)}`}
              </button>
            </div>
          )}
        </form>

        <aside className="sum order-side no-tm" aria-label="Order summary">
          {ring}
          <h2 className="sr">Your order</h2>
          {ticket}
          <Link href="/cart" className="link">
            Edit cart
          </Link>
        </aside>
      </div>
    </main>
  );
}
