"use client";

import { useState } from "react";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { date, plural } from "@/lib/format";
import { addReview, useOrders } from "@/lib/mock/stores";
import type { Product, Review } from "@/lib/mock/types";

export function Stars({ value, size = 18 }: { value: number; size?: number }) {
  return (
    <span
      className="stars"
      role="img"
      aria-label={value ? `${value.toFixed(1)} out of 5` : "Not rated yet"}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} style={{ color: value >= n - 0.5 ? "#D98A00" : undefined }}>
          <Icon name="star" size={size} filled={value >= n - 0.5} />
        </span>
      ))}
    </span>
  );
}

export function Reviews({ product, reviews }: { product: Product; reviews: Review[] }) {
  // Only shoppers who have received the product can review it.
  const bought = useOrders().some(
    (o) => o.mine && o.stage === "delivered" && o.items.some((i) => i.productId === product.id),
  );
  const [writing, setWriting] = useState(false);
  const average = reviews.length ? reviews.reduce((n, r) => n + r.stars, 0) / reviews.length : 0;

  return (
    <section className="wrap sec" id="reviews">
      <div className="why">
        <div className="stack" style={{ gap: 16, alignItems: "flex-start" }}>
          <h2 className="h2">Reviews</h2>
          {reviews.length > 0 && (
            <>
              <div className="row" style={{ gap: 18 }}>
                <strong className="disp" style={{ fontSize: 64 }}>
                  {average.toFixed(1)}
                </strong>
                <div>
                  <Stars value={average} size={20} />
                  <p className="sm mut">Average of {plural(reviews.length, "review")}</p>
                </div>
              </div>
              <div style={{ width: "100%", maxWidth: 360 }} className="stack">
                {[5, 4, 3, 2, 1].map((n) => {
                  const count = reviews.filter((r) => r.stars === n).length;
                  return (
                    <div className="row sm" style={{ gap: 12, marginBlock: -4 }} key={n}>
                      <span style={{ width: 50 }}>{n} star</span>
                      <span
                        style={{
                          flex: 1,
                          height: 8,
                          borderRadius: 4,
                          background: "#E9EDF7",
                          overflow: "hidden",
                        }}
                      >
                        <span
                          style={{
                            display: "block",
                            height: "100%",
                            width: `${reviews.length ? (count / reviews.length) * 100 : 0}%`,
                            background: "#D98A00",
                          }}
                        />
                      </span>
                      <span>{count}</span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {bought ? (
            <button
              type="button"
              className="btn sec2"
              style={{ marginTop: 8 }}
              onClick={() => setWriting(true)}
            >
              Write a review
            </button>
          ) : (
            <p className="mut">You can write a review once your order is delivered.</p>
          )}
        </div>
        <div>
          {reviews.length === 0 && (
            <p className="lead" style={{ borderTop: "1px solid #DDE2EE", paddingTop: 24 }}>
              Nobody has reviewed the {product.name} yet.
            </p>
          )}
          {reviews.map((r) => (
            <article
              key={r.id}
              className="stack"
              style={{ padding: "24px 0", borderTop: "1px solid #DDE2EE" }}
            >
              <Stars value={r.stars} />
              <h3 className="h4">{r.title}</h3>
              <p>{r.text}</p>
              <p className="sm mut">
                {r.name}, {date(r.at)}
              </p>
            </article>
          ))}
        </div>
      </div>
      {writing && <ReviewForm product={product} onClose={() => setWriting(false)} />}
    </section>
  );
}

function ReviewForm({ product, onClose }: { product: Product; onClose: () => void }) {
  const [stars, setStars] = useState(5);

  return (
    <Overlay label={`Review the ${product.name}`} className="dlg" onClose={onClose}>
      <form
        className="stack"
        style={{ gap: 16 }}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const text = (key: string) => String(data.get(key) ?? "").trim();
          addReview({
            productId: product.id,
            stars,
            title: text("title"),
            text: text("text"),
            name: text("name"),
          });
          onClose();
        }}
      >
        <h2 className="h3">Review the {product.name}</h2>
        <div className="row" style={{ gap: 4 }} role="radiogroup" aria-label="Stars">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              className="ib"
              role="radio"
              aria-checked={stars === n}
              aria-label={plural(n, "star")}
              onClick={() => setStars(n)}
              style={{ color: n <= stars ? "#D98A00" : "#B9C1D6" }}
            >
              <Icon name="star" size={28} filled={n <= stars} />
            </button>
          ))}
        </div>
        <div className="fld">
          <label htmlFor="review-title">Title</label>
          <input id="review-title" name="title" className="in" required maxLength={80} />
        </div>
        <div className="fld">
          <label htmlFor="review-text">Your review</label>
          <textarea id="review-text" name="text" className="in" required maxLength={1000} />
        </div>
        <div className="fld">
          <label htmlFor="review-name">Your name</label>
          <input id="review-name" name="name" className="in" required maxLength={60} />
        </div>
        <div className="row wr">
          <button type="submit" className="btn pri">
            Post review
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Overlay>
  );
}
