"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { date } from "@/lib/format";
import { setEnquiryAnswered, useEnquiries, useProducts } from "@/lib/mock/stores";
import { Tabs } from "./tabs";

type Tab = "open" | "done" | "all";

export function Enquiries() {
  const asked = useSearchParams().get("open");
  const enquiries = useEnquiries();
  const products = useProducts();
  const [tab, setTab] = useState<Tab>("open");
  const [picked, setPicked] = useState(asked ?? "");
  const [reading, setReading] = useState(Boolean(asked));

  const waiting = enquiries.filter((e) => !e.answered);
  const lists = { open: waiting, done: enquiries.filter((e) => e.answered), all: enquiries };
  const list = lists[tab];
  // Keeps showing the message just answered, even after it leaves this list.
  const current = enquiries.find((e) => e.id === picked) ?? list[0];
  const productOf = (id: string | null) => products.find((p) => p.id === id);
  const product = current && productOf(current.productId);
  const digits = current?.phone.replace(/\D/g, "");

  return (
    <>
      <div className="ahd" style={{ marginBottom: 10 }}>
        <h1 className="h1">Enquiries</h1>
      </div>
      <Tabs
        label="Filter enquiries"
        value={tab}
        onChange={(t) => {
          setTab(t);
          setPicked("");
          setReading(false);
        }}
        tabs={[
          { value: "open", label: "To answer", count: waiting.length },
          { value: "done", label: "Answered", count: lists.done.length },
          { value: "all", label: "All", count: enquiries.length },
        ]}
      />
      <div className={reading ? "inbox op" : "inbox"} style={{ borderTop: 0 }}>
        <div className="li">
          {list.length === 0 && (
            <p className="mut" style={{ padding: "24px 0" }}>
              Nothing here.
            </p>
          )}
          {list.map((e) => (
            <button
              key={e.id}
              type="button"
              className={e.id === current?.id ? "on" : undefined}
              onClick={() => {
                setPicked(e.id);
                setReading(true);
              }}
            >
              <span className={e.answered ? "dot" : "dot on"} />
              <span style={{ minWidth: 0 }}>
                <b className="nm" style={{ display: "block" }}>
                  {productOf(e.productId)?.name ?? e.topic}
                </b>
                <span className="sm mut">{e.name}</span>
              </span>
              <span className="sm mut" style={{ alignSelf: "start" }}>
                {date(e.receivedAt).replace(/ \d{4}$/, "")}
              </span>
            </button>
          ))}
        </div>
        <div className="de">
          <button
            type="button"
            className="row sm b mut only-m"
            style={{ gap: 8, minHeight: 44 }}
            onClick={() => setReading(false)}
          >
            <Icon name="back" size={18} />
            All enquiries
          </button>
          {current && (
            <>
              <div className="row between wr" style={{ marginBottom: 20 }}>
                <div>
                  <h2 className="h2">{current.name}</h2>
                  <p className="mut" style={{ marginTop: 6 }}>
                    {[current.phone, current.email].filter(Boolean).join(", ")}
                  </p>
                </div>
                <span className={current.answered ? "tag g" : "tag w"}>
                  {current.answered ? "Answered" : "To answer"}
                </span>
              </div>
              {product && (
                <Link
                  href={`/admin/products/${product.id}`}
                  className="row"
                  style={{ background: "#F4F6FB", borderRadius: 14, padding: 12, marginBottom: 20 }}
                >
                  <span
                    className="t"
                    style={{
                      background: product.colours[0].tile,
                      width: 64,
                      height: 64,
                      borderRadius: 10,
                      padding: 6,
                    }}
                  >
                    <Pic src={product.colours[0].image} />
                  </span>
                  <span>
                    <b className="nm">{product.name}</b>
                    <br />
                    <span className="sm mut">
                      {product.priceOnRequest
                        ? "No public price, so shoppers ask"
                        : "See the product"}
                    </span>
                  </span>
                </Link>
              )}
              <p className="sm b" style={{ marginBottom: 6 }}>
                {current.topic}
              </p>
              <p style={{ maxWidth: 560, fontSize: 16, whiteSpace: "pre-wrap" }}>
                {current.message}
              </p>
              <div className="row wr" style={{ margin: "28px 0 20px" }}>
                <a href={`tel:+${digits}`} className="btn pri">
                  <Icon name="call" size={18} />
                  Call
                </a>
                <a
                  href={`https://wa.me/${digits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn sec2"
                >
                  <Icon name="chat" size={18} />
                  WhatsApp
                </a>
                {current.email && (
                  <a href={`mailto:${current.email}`} className="btn sec2">
                    <Icon name="mail" size={18} />
                    Email
                  </a>
                )}
              </div>
              <div style={{ borderTop: "1px solid #DDE2EE", paddingTop: 20 }}>
                <button
                  type="button"
                  className="btn sec2"
                  onClick={() => {
                    setPicked(current.id);
                    setEnquiryAnswered(current.id, !current.answered);
                  }}
                >
                  <Icon name={current.answered ? "back" : "check"} size={18} />
                  {current.answered ? "Move back to “To answer”" : "Mark as answered"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
