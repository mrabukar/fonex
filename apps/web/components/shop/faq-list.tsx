"use client";

import { useState } from "react";
import { Icon } from "@/components/fx/icon";
import { faqs } from "@/lib/mock/content";

export function FaqList() {
  const [open, setOpen] = useState(0);
  return (
    <div>
      {faqs.map((f, i) => (
        <div className="acc" key={f.q}>
          <button
            type="button"
            aria-expanded={open === i}
            aria-controls={`faq-${i}`}
            onClick={() => setOpen(open === i ? -1 : i)}
          >
            {f.q}
            <Icon name={open === i ? "minus" : "plus"} strokeWidth={2.2} />
          </button>
          <p id={`faq-${i}`} hidden={open !== i}>
            {f.a}
          </p>
        </div>
      ))}
    </div>
  );
}
