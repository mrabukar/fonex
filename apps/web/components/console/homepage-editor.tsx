"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Icon } from "@/components/fx/icon";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { useHydrated } from "@/lib/mock/create-store";
import { saveHomepage, useHomepage, useProducts } from "@/lib/mock/stores";
import {
  heroThemes,
  homeSections,
  type HeroSlide,
  type HeroTheme,
  type Homepage,
  type HomeSection,
} from "@/lib/mock/types";
import { MoreNav } from "./console-nav";
import { PhotoButton } from "./photo-button";

const positions = ["Shows first", "Second", "Third"];

export function HomepageEditor() {
  return useHydrated() ? <Editor /> : null;
}

function Editor() {
  const saved = useHomepage();
  const products = useProducts();
  const [draft, setDraft] = useState<Homepage>(saved);
  const [picked, setPicked] = useState(0);
  const [status, setStatus] = useState("");

  const slide = draft.slides[picked];
  const theme = heroThemes[slide.theme];
  const nameOf = (s: HeroSlide) =>
    products.find((p) => p.id === s.productId)?.name ?? "Deleted product";
  const datesWrong = Boolean(slide.from && slide.until && slide.until < slide.from);

  function edit(change: Partial<Homepage>) {
    setDraft({ ...draft, ...change });
    setStatus("Not saved yet");
  }
  const editSlide = (change: Partial<HeroSlide>) =>
    edit({ slides: draft.slides.map((s, i) => (i === picked ? { ...s, ...change } : s)) });
  function move(by: -1 | 1) {
    const to = picked + by;
    const slides = [...draft.slides];
    [slides[picked], slides[to]] = [slides[to], slides[picked]];
    edit({ slides });
    setPicked(to);
  }

  return (
    <>
      <MoreNav />
      <div className="ahd">
        <h1 className="h1">Homepage</h1>
        <div className="row">
          <span className="sm mut no-m" role="status">
            {status}
          </span>
          <Link href="/" className="btn sec2">
            <Icon name="ext" size={18} />
            View
          </Link>
          <button
            type="button"
            className="btn pri"
            onClick={() => {
              saveHomepage({ ...draft, headline: draft.headline.trim() || saved.headline });
              setStatus("Saved");
              toast.success("Homepage saved");
            }}
          >
            <span>
              Save<span className="no-m"> changes</span>
            </span>
          </button>
        </div>
      </div>

      <section className="ablk">
        <div
          className="prev"
          style={{ background: theme.background, color: theme.text, marginBottom: 18 }}
        >
          <Orbit style={{ color: theme.orbit, left: "74%" }} />
          <div style={{ position: "relative" }}>
            <p className="disp" style={{ fontSize: "clamp(28px, 3.2vw, 44px)", lineHeight: 1.04 }}>
              {draft.headline}
            </p>
            <p style={{ margin: "14px 0 0", maxWidth: 340 }}>
              <b>{nameOf(slide)}.</b> {slide.line}
            </p>
          </div>
          <div className="im">
            <Pic src={slide.image} alt={nameOf(slide)} eager />
          </div>
        </div>
        <div className="slots" role="group" aria-label="Featured phones">
          {draft.slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={i === picked ? "slot on" : "slot"}
              style={{
                background: heroThemes[s.theme].background,
                color: heroThemes[s.theme].text,
              }}
              aria-pressed={i === picked}
              onClick={() => setPicked(i)}
            >
              <Pic src={s.image} eager />
              <span>
                <b style={{ display: "block", fontSize: 16 }}>{nameOf(s)}</b>
                <span className="sm">{positions[i]}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="acol">
        <section className="ablk">
          <h2 className="h2" style={{ marginBottom: 18 }}>
            Edit {nameOf(slide)}
          </h2>
          <div className="stack" style={{ gap: 18 }}>
            <div className="g2">
              <div className="fld">
                <label htmlFor="slide-product">Product it opens</label>
                <select
                  id="slide-product"
                  className="in"
                  value={slide.productId}
                  onChange={(e) => {
                    const product = products.find((p) => p.id === e.target.value)!;
                    editSlide({
                      productId: product.id,
                      line: product.description,
                      image: product.colours.find((c) => c.image)!.image,
                    });
                  }}
                >
                  {!products.some((p) => p.id === slide.productId) && (
                    <option value={slide.productId}>Choose a product</option>
                  )}
                  {products
                    .filter((p) => p.visible && p.colours.some((c) => c.image))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </div>
              <div className="fld">
                <span className="lab">Background</span>
                <div className="row" style={{ minHeight: 44, gap: 12 }}>
                  {(Object.keys(heroThemes) as HeroTheme[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      className={slide.theme === key ? "sw l on" : "sw l"}
                      style={{ background: heroThemes[key].background }}
                      aria-label={heroThemes[key].name}
                      aria-pressed={slide.theme === key}
                      onClick={() => editSlide({ theme: key })}
                    />
                  ))}
                </div>
              </div>
            </div>
            <div className="fld">
              <label htmlFor="slide-line">Line under the headline</label>
              <input
                id="slide-line"
                className="in"
                value={slide.line}
                onChange={(e) => editSlide({ line: e.target.value })}
              />
            </div>
            <div className="g2">
              <div className="fld">
                <label htmlFor="slide-from">Show from</label>
                <input
                  id="slide-from"
                  className="in"
                  type="date"
                  value={slide.from}
                  onChange={(e) => editSlide({ from: e.target.value })}
                />
              </div>
              <div className="fld">
                <label htmlFor="slide-until">Until</label>
                <input
                  id="slide-until"
                  className={datesWrong ? "in err" : "in"}
                  type="date"
                  value={slide.until}
                  onChange={(e) => editSlide({ until: e.target.value })}
                />
              </div>
            </div>
            <p className={datesWrong ? "hint e" : "hint"}>
              {datesWrong
                ? "The end date is before the start date, so this won’t show."
                : "Leave both dates empty to keep it up."}
            </p>
            <div className="row wr">
              <button
                type="button"
                className="btn sec2 s"
                disabled={picked === 0}
                onClick={() => move(-1)}
              >
                Move earlier
              </button>
              <button
                type="button"
                className="btn sec2 s"
                disabled={picked === draft.slides.length - 1}
                onClick={() => move(1)}
              >
                Move later
              </button>
              <PhotoButton className="btn sec2 s" onPick={([image]) => editSlide({ image })}>
                <Icon name="image" size={17} />
                Replace photo
              </PhotoButton>
            </div>
          </div>
        </section>
        <aside>
          <section className="ablk">
            <h2 className="h2" style={{ marginBottom: 8 }}>
              Page headline
            </h2>
            <label className="sr" htmlFor="headline">
              Headline
            </label>
            <textarea
              id="headline"
              className="in"
              maxLength={90}
              value={draft.headline}
              onChange={(e) => edit({ headline: e.target.value })}
            />
          </section>
          <section className="ablk">
            <h2 className="h2" style={{ marginBottom: 4 }}>
              Sections below
            </h2>
            <ul>
              {(Object.keys(homeSections) as HomeSection[]).map((key) => {
                const on = !draft.hidden.includes(key);
                return (
                  <li
                    key={key}
                    className="ar"
                    style={{ gridTemplateColumns: "minmax(0,1fr) auto", padding: "10px 0" }}
                  >
                    <span style={{ fontWeight: 600 }}>{homeSections[key]}</span>
                    <button
                      type="button"
                      className={on ? "tgl on" : "tgl"}
                      role="switch"
                      aria-checked={on}
                      aria-label={`Show ${homeSections[key]}`}
                      onClick={() =>
                        edit({
                          hidden: on
                            ? [...draft.hidden, key]
                            : draft.hidden.filter((h) => h !== key),
                        })
                      }
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
