"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { phoneError } from "@/components/shop/checkout/phone-error";
import { useShop } from "@/components/shop/shop-data";
import { siteConfig } from "@/lib/content";
import { enquiryTopics } from "@/lib/mock/enquiries";
import { isPreview, supportEmail, supportPhone } from "@/lib/mock/settings";
import { FALLBACK_TILE } from "@/lib/cart";
import { addEnquiry } from "@/lib/mock/stores";

export function ContactPage() {
  const params = useSearchParams();
  const product = useShop().products.find((p) => p.slug === params.get("product"));
  const topic = params.get("topic") ?? "";
  const [sent, setSent] = useState<{ name: string; message: string } | null>(null);
  const [phoneIssue, setPhoneIssue] = useState("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    const issue = phoneError(text("phone"));
    setPhoneIssue(issue);
    if (issue) {
      document.getElementById("contact-phone")?.focus();
      return;
    }
    addEnquiry({
      name: text("name"),
      phone: text("phone"),
      email: text("email"),
      topic: product ? "Asking for a price" : text("topic"),
      message: text("message"),
      productId: product?.id ?? null,
    });
    setSent({ name: text("name"), message: text("message") });
  }

  const whatsapp =
    sent &&
    `https://wa.me/${supportPhone.whatsapp}?text=${encodeURIComponent([`Hi Fonex, this is ${sent.name}.`, product && `Product: ${product.name}`, sent.message].filter(Boolean).join("\n"))}`;

  return (
    <div className="wrap" style={{ paddingBlock: "44px 88px" }}>
      <div className="why">
        <div className="stack" style={{ gap: 28, alignItems: "flex-start" }}>
          <div>
            <h1 className="h1">Talk to us</h1>
            <p className="lead" style={{ marginTop: 14 }}>
              Ask about a product, an order or a spare part. We will get back to you.
            </p>
          </div>
          <div className="stack" style={{ gap: 10 }}>
            <a href={supportPhone.href} className="disp h3">
              {supportPhone.label}
            </a>
            <a href={`mailto:${supportEmail}`} className="link">
              {supportEmail}
            </a>
          </div>
          <dl className="hours">
            <div>
              <dt>Where</dt>
              <dd>{siteConfig.address}</dd>
            </div>
            <div>
              <dt>Saturday to Thursday</dt>
              <dd>8:00 to 18:00</dd>
            </div>
            <div>
              <dt>Friday</dt>
              <dd>Closed</dd>
            </div>
          </dl>
        </div>

        {sent ? (
          <div className="sum" role="status">
            <span className="stp dn">
              <Icon name="check" size={18} />
            </span>
            <h2 className="h2">Thank you, {sent.name}.</h2>
            <p className="lead">
              {isPreview
                ? "This is a preview, so your message was saved on this device only. Send it on WhatsApp to reach Fonex."
                : "We have your message and will get back to you."}
            </p>
            <a href={whatsapp!} target="_blank" rel="noopener noreferrer" className="btn pri">
              <Icon name="chat" />
              Send it on WhatsApp
            </a>
            <Link href="/products" className="btn">
              Keep shopping
            </Link>
          </div>
        ) : (
          <form className="stack" style={{ gap: 18 }} onSubmit={submit}>
            {product && (
              <Link
                href={`/products/${product.slug}`}
                className="row"
                style={{
                  gap: 16,
                  background: "#F4F6FB",
                  borderRadius: 16,
                  padding: 14,
                }}
              >
                <span
                  className="thumb"
                  style={{
                    background: product.colours[0].tile ?? FALLBACK_TILE,
                    width: 72,
                    height: 72,
                    padding: 7,
                  }}
                >
                  <Pic src={product.colours[0].images[0]} eager />
                </span>
                <span>
                  <span className="sm mut">Asking about</span>
                  <br />
                  <b>{product.name}</b>
                </span>
              </Link>
            )}
            <div className="g2">
              <div className="fld">
                <label htmlFor="contact-name">Full name</label>
                <input id="contact-name" name="name" className="in" required autoComplete="name" />
              </div>
              <div className="fld">
                <label htmlFor="contact-phone">Phone number</label>
                <input
                  id="contact-phone"
                  name="phone"
                  className={phoneIssue ? "in err" : "in"}
                  placeholder="+252"
                  inputMode="tel"
                  autoComplete="tel"
                  aria-describedby="contact-phone-error"
                  onChange={() => setPhoneIssue("")}
                />
                <span id="contact-phone-error" className="hint e" hidden={!phoneIssue}>
                  {phoneIssue}
                </span>
              </div>
            </div>
            <div className="fld">
              <label htmlFor="contact-email">
                Email{" "}
                <span className="mut" style={{ fontWeight: 500 }}>
                  (optional)
                </span>
              </label>
              <input
                id="contact-email"
                name="email"
                type="email"
                className="in"
                autoComplete="email"
              />
            </div>
            {!product && (
              <div className="fld">
                <label htmlFor="contact-topic">What is it about?</label>
                <select
                  id="contact-topic"
                  name="topic"
                  className="in"
                  defaultValue={enquiryTopics.includes(topic) ? topic : "General question"}
                >
                  {enquiryTopics.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="fld">
              <label htmlFor="contact-message">Your message</label>
              <textarea
                id="contact-message"
                name="message"
                className="in"
                required
                style={{ minHeight: 150 }}
                key={product?.id}
                defaultValue={
                  product ? `How much is the ${product.name}, and is it available now?` : ""
                }
              />
            </div>
            <button type="submit" className="btn pri">
              Send message
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
