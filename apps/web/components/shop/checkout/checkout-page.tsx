"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/fx/icon";
import { Logo } from "@/components/fx/logo";
import { LoadFailed } from "@/components/shop/load-failed";
import { OrderItems } from "@/components/shop/order-items";
import { useShop } from "@/components/shop/shop-data";
import { plural, total } from "@/lib/format";
import { useHydrated } from "@/lib/mock/create-store";
import {
  checkoutPayments,
  cities,
  deliveryOptions,
  isPreview,
  paymentLabel,
  supportPhone,
} from "@/lib/mock/settings";
import { clearCart, useCartItems } from "@/lib/cart";
import { itemsTotal, placeOrder, unitCount } from "@/lib/mock/stores";
import type { DeliveryType, Order, PaymentMethod } from "@/lib/mock/types";
import { OrderPlaced } from "./order-placed";
import { phoneError } from "./phone-error";

type Details = {
  name: string;
  phone: string;
  email: string;
  city: string;
  district: string;
  landmark: string;
  note: string;
};
type Errors = Partial<Record<keyof Details, string>>;

const blank: Details = {
  name: "",
  phone: "",
  email: "",
  city: cities[0],
  district: "",
  landmark: "",
  note: "",
};

export function CheckoutPage() {
  const hydrated = useHydrated();
  const { items } = useCartItems();
  const { failed } = useShop();
  const [order, setOrder] = useState<Order | null>(null);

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
      {order ? (
        <OrderPlaced order={order} />
      ) : !hydrated ? null : failed ? (
        <main>
          <LoadFailed
            title="Checkout didn’t load"
            text="Nothing was lost from your cart. Try again."
          />
        </main>
      ) : items.length ? (
        <Form
          onPlaced={(placed) => {
            clearCart();
            setOrder(placed);
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <main className="wrap empty" style={{ paddingBlock: 96 }}>
          <h1 className="h2">There’s nothing to check out</h1>
          <p className="mut">Your cart is empty.</p>
          <Link href="/products" className="btn pri">
            Start shopping
          </Link>
        </main>
      )}
    </>
  );
}

function Form({ onPlaced }: { onPlaced: (order: Order) => void }) {
  const { items } = useCartItems();
  const [step, setStep] = useState(1);
  const [details, setDetails] = useState(blank);
  const [errors, setErrors] = useState<Errors>({});
  const [delivery, setDelivery] = useState<DeliveryType>("deliver");
  const [method, setMethod] = useState<PaymentMethod>(checkoutPayments[0]);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // Tell screen readers and keyboard users which step just opened.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);

  const fee = deliveryOptions[delivery].fee;
  const subtotal = itemsTotal(items);
  const units = plural(unitCount(items), "item");

  function go(next: number) {
    moved.current = true;
    setErrors({});
    setStep(next);
  }

  function field(key: keyof Details) {
    return {
      id: key,
      name: key,
      value: details[key],
      className: errors[key] ? "in err" : "in",
      "aria-invalid": Boolean(errors[key]),
      "aria-describedby": errors[key] ? `${key}-error` : undefined,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setDetails({ ...details, [key]: e.target.value });
        if (errors[key]) setErrors({ ...errors, [key]: undefined });
      },
    };
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const next: Errors = {};
    if (step === 1) {
      if (!details.name.trim()) next.name = "Add your name.";
      if (phoneError(details.phone)) next.phone = phoneError(details.phone);
      if (details.email.trim() && !/^\S+@\S+\.\S+$/.test(details.email.trim()))
        next.email = "This email doesn’t look right.";
    }
    if (step === 2 && delivery === "deliver") {
      if (!details.district.trim()) next.district = "Add your district.";
      if (!details.landmark.trim()) next.landmark = "Add a landmark, so the driver can find you.";
    }
    const first = Object.keys(next)[0];
    if (first) {
      setErrors(next);
      document.getElementById(first)?.focus();
      return;
    }
    if (step < 3) return go(step + 1);

    const collect = delivery === "collect";
    onPlaced(
      placeOrder({
        items: items.map(({ productId, name, colour, size, quantity, unitPrice, image, tile }) => ({
          productId,
          name,
          colour,
          size,
          quantity,
          unitPrice,
          image,
          tile,
        })),
        customer: {
          name: details.name.trim(),
          phone: details.phone.trim(),
          email: details.email.trim(),
        },
        delivery: {
          type: delivery,
          city: details.city,
          district: collect ? "" : details.district.trim(),
          landmark: collect ? "" : details.landmark.trim(),
          note: collect ? "" : details.note.trim(),
          fee,
        },
        payment: { method, paid: false },
      }),
    );
  }

  const badge = (n: number) => (
    <span className={step === n ? "stp on" : step > n ? "stp dn" : "stp"}>
      {step > n ? <Icon name="check" size={18} /> : n}
    </span>
  );
  const title = (n: number, text: string) => (
    <div className="row between">
      <div className="row">
        {badge(n)}
        <h2
          className="h3"
          ref={step === n ? heading : undefined}
          tabIndex={-1}
          style={{ outline: 0 }}
        >
          {text}
        </h2>
      </div>
      {step > n && (
        <button type="button" className="link" style={{ minHeight: 44 }} onClick={() => go(n)}>
          Change<span className="sr"> {text.toLowerCase()}</span>
        </button>
      )}
    </div>
  );
  const error = (key: keyof Details) =>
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

  return (
    <main className="wrap" style={{ paddingBlock: "40px 88px" }}>
      <div className="only-tm" style={{ marginBottom: 20 }}>
        <button
          type="button"
          className="row between"
          aria-expanded={summaryOpen}
          onClick={() => setSummaryOpen(!summaryOpen)}
          style={{
            width: "100%",
            background: "#F4F6FB",
            borderRadius: 12,
            padding: "0 18px",
            minHeight: 60,
            fontWeight: 700,
          }}
        >
          <span className="row" style={{ gap: 10 }}>
            <Icon name="bag" />
            {summaryOpen ? "Hide order" : `Show order, ${units}`}
          </span>
          <span className="disp">{total(subtotal + (step > 1 ? fee : 0))}</span>
        </button>
      </div>
      <div className="two checkout">
        <form onSubmit={submit} noValidate>
          <h1 className="h1" style={{ marginBottom: 24 }}>
            Checkout
          </h1>

          <section className="step">
            {title(1, "Your details")}
            {step > 1 && (
              <p className="mut" style={{ padding: "8px 0 0 48px" }}>
                {details.name}, {details.phone}
              </p>
            )}
            {step === 1 && (
              <div className="stack" style={{ gap: 18, paddingTop: 22 }}>
                <p className="mut">
                  Have an account?{" "}
                  <Link className="link" href="/sign-in">
                    Sign in
                  </Link>
                  , or carry on as a guest.
                </p>
                <div className="g2">
                  <div className="fld">
                    <label htmlFor="name">Full name</label>
                    <input {...field("name")} autoComplete="name" />
                    {error("name")}
                  </div>
                  <div className="fld">
                    <label htmlFor="phone">Phone number</label>
                    <input
                      {...field("phone")}
                      placeholder="+252"
                      inputMode="tel"
                      autoComplete="tel"
                    />
                    {error("phone") || (
                      <span className="hint">We only use this to arrange your order.</span>
                    )}
                  </div>
                </div>
                <div className="fld">
                  <label htmlFor="email">Email {optional}</label>
                  <input {...field("email")} type="email" autoComplete="email" />
                  {error("email")}
                </div>
                <button type="submit" className="btn pri">
                  Continue to delivery
                </button>
              </div>
            )}
          </section>

          <section className="step">
            {title(2, "Delivery")}
            {step > 2 && (
              <p className="mut" style={{ padding: "8px 0 0 48px" }}>
                {deliveryOptions[delivery].name}
                {delivery === "deliver" &&
                  `, ${details.district}, ${details.city}. ${details.landmark}`}
              </p>
            )}
            {step === 2 && (
              <div className="stack" style={{ gap: 18, paddingTop: 22 }}>
                <div className="g2" role="radiogroup" aria-label="Delivery type">
                  {(Object.keys(deliveryOptions) as DeliveryType[]).map((key) => (
                    <Option
                      key={key}
                      on={delivery === key}
                      title={deliveryOptions[key].name}
                      note={deliveryOptions[key].note}
                      onPick={() => setDelivery(key)}
                    />
                  ))}
                </div>
                {delivery === "deliver" && (
                  <>
                    <div className="g2">
                      <div className="fld">
                        <label htmlFor="city">City</label>
                        <select {...field("city")}>
                          {cities.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <div className="fld">
                        <label htmlFor="district">District</label>
                        <input {...field("district")} />
                        {error("district")}
                      </div>
                    </div>
                    <div className="fld">
                      <label htmlFor="landmark">Nearest landmark</label>
                      <input
                        {...field("landmark")}
                        placeholder="A mosque, market, school or junction close to you"
                      />
                      {error("landmark") || (
                        <span className="hint">
                          This helps the driver find you when there is no street number.
                        </span>
                      )}
                    </div>
                    <div className="fld">
                      <label htmlFor="note">Delivery note {optional}</label>
                      <input {...field("note")} />
                    </div>
                  </>
                )}
                <button type="submit" className="btn pri">
                  Continue to payment
                </button>
              </div>
            )}
          </section>

          <section className="step">
            {title(3, "Payment")}
            {step === 3 && (
              <div className="stack" style={{ paddingTop: 22 }}>
                <div className="stack" role="radiogroup" aria-label="Payment method">
                  {checkoutPayments.map((key) => (
                    <Option
                      key={key}
                      on={method === key}
                      title={paymentLabel(key, delivery).name}
                      note={paymentLabel(key, delivery).note}
                      onPick={() => setMethod(key)}
                    />
                  ))}
                </div>
                {isPreview && (
                  <p
                    className="sm"
                    style={{
                      background: "#FFF1D6",
                      color: "#704400",
                      borderRadius: 10,
                      padding: "12px 14px",
                    }}
                  >
                    This is a preview. The order is a sample: nothing is charged and it doesn’t
                    reach Fonex.
                  </p>
                )}
                <button type="submit" className="btn amb" style={{ minHeight: 58, fontSize: 18 }}>
                  Place order, {total(subtotal + fee)}
                </button>
              </div>
            )}
          </section>
        </form>

        <aside className={summaryOpen ? "sum" : "sum no-tm"} aria-label="Order summary">
          <h2 className="h3">Your order</h2>
          <OrderItems items={items} />
          <div className="kv" style={{ borderTop: "1px solid #C6CEE4", paddingTop: 18 }}>
            <span>Subtotal</span>
            <b>{total(subtotal)}</b>
          </div>
          <div className="kv">
            <span>Delivery</span>
            {step > 1 ? (
              <b>{fee ? total(fee) : "Free"}</b>
            ) : (
              <span className="mut">Chosen in step 2</span>
            )}
          </div>
          <div className="kv" style={{ borderTop: "1px solid #C6CEE4", paddingTop: 18 }}>
            <strong className="disp" style={{ fontSize: 20 }}>
              Total
            </strong>
            <strong className="disp" style={{ fontSize: 26 }}>
              {total(subtotal + (step > 1 ? fee : 0))}
            </strong>
          </div>
          <Link href="/cart" className="link">
            Edit cart
          </Link>
        </aside>
      </div>
    </main>
  );
}

function Option({
  on,
  title,
  note,
  onPick,
}: {
  on: boolean;
  title: string;
  note: string;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      className={on ? "opt on" : "opt"}
      role="radio"
      aria-checked={on}
      onClick={onPick}
    >
      <span className="rad" />
      <span>
        <b>{title}</b>
        <br />
        <span className="sm mut">{note}</span>
      </span>
    </button>
  );
}
