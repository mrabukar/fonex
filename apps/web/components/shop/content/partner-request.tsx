"use client";

import { useRef, useState } from "react";
import { PARTNERSHIP_TOPIC } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { phoneError } from "@/components/shop/checkout/phone-error";
import { WhatsAppLink } from "@/components/shop/whatsapp-link";
import { ApiError, apiClient } from "@/lib/api-client";

const KINDS = ["Shop", "Manufacturer", "Technology or delivery", "School or community"];

export function PartnerRequest() {
  const [sent, setSent] = useState<{ name: string; phone: string; message: string } | null>(null);
  const [phoneIssue, setPhoneIssue] = useState("");
  const [problem, setProblem] = useState("");
  const [saving, setSaving] = useState(false);
  /** Known at once, so a fast second press sends nothing. */
  const sending = useRef(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    const name = text("name");
    const phone = text("phone");
    const issue = phoneError(phone);
    setPhoneIssue(issue);
    if (issue) {
      document.getElementById("join-phone")?.focus();
      return;
    }
    const message = `${text("business")}, ${text("city")}\n${text("kind")}\n\n${text("message")}`;
    sending.current = true;
    setSaving(true);
    setProblem("");
    try {
      await apiClient.post("/api/contact", { name, phone, interest: PARTNERSHIP_TOPIC, message });
      setSent({ name, phone, message });
    } catch (err) {
      setProblem(
        err instanceof ApiError && [400, 429].includes(err.status)
          ? err.message
          : "Your request wasn’t sent. Check your connection and try again. What you wrote is still here.",
      );
    }
    sending.current = false;
    setSaving(false);
  }

  if (sent)
    return (
      <div className="pt-form done" role="status">
        <span className="stp dn">
          <Icon name="check" size={18} />
        </span>
        <h3 className="h2">Thank you, {sent.name}.</h3>
        <p className="lead">We have your request and will call you on {sent.phone}.</p>
        <WhatsAppLink
          className="btn pri"
          message={`Hi Fonex, this is ${sent.name}. I’d like to work with you.\n${sent.message}`}
        >
          Send it on WhatsApp too
        </WhatsAppLink>
      </div>
    );

  return (
    <form className="pt-form" onSubmit={submit}>
      <fieldset>
        <legend className="lab">What are you?</legend>
        <div className="kinds">
          {KINDS.map((kind, i) => (
            <label key={kind}>
              <input type="radio" name="kind" value={kind} defaultChecked={i === 0} />
              <span>{kind}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="g2">
        <div className="fld">
          <label htmlFor="join-business">Business name</label>
          <input
            id="join-business"
            name="business"
            className="in"
            required
            maxLength={100}
            autoComplete="organization"
          />
        </div>
        <div className="fld">
          <label htmlFor="join-city">City</label>
          <input
            id="join-city"
            name="city"
            className="in"
            required
            maxLength={80}
            autoComplete="address-level2"
          />
        </div>
        <div className="fld">
          <label htmlFor="join-name">Your name</label>
          <input
            id="join-name"
            name="name"
            className="in"
            required
            maxLength={80}
            autoComplete="name"
          />
        </div>
        <div className="fld">
          <label htmlFor="join-phone">Phone or WhatsApp</label>
          <input
            id="join-phone"
            name="phone"
            className={phoneIssue ? "in err" : "in"}
            placeholder="061 234 5678"
            inputMode="tel"
            autoComplete="tel"
            aria-invalid={!!phoneIssue}
            aria-describedby="join-phone-error"
            onChange={() => setPhoneIssue("")}
          />
          <span id="join-phone-error" className="hint e" hidden={!phoneIssue}>
            {phoneIssue}
          </span>
        </div>
      </div>
      <div className="fld">
        <label htmlFor="join-message">What would you like to do together?</label>
        <textarea
          id="join-message"
          name="message"
          className="in"
          required
          maxLength={2500}
          placeholder="We have two shops and want to sell Nuur phones"
        />
      </div>
      {problem && (
        <p className="hint e" role="alert">
          {problem}
        </p>
      )}
      <button type="submit" className="btn pri" aria-disabled={saving}>
        {saving ? "Sending…" : "Send request"}
      </button>
    </form>
  );
}
