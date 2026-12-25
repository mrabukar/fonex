"use client";

import { useState } from "react";
import { Icon } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { plural } from "@/lib/format";
import {
  addCategory,
  moveCategory,
  renameCategory,
  useCategories,
  useProducts,
} from "@/lib/mock/stores";
import { MoreNav } from "./console-nav";

export function Categories() {
  const categories = useCategories();
  const products = useProducts();
  const [renaming, setRenaming] = useState("");
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  const taken = (text: string, except = "") =>
    categories.some((c) => c.id !== except && c.name.toLowerCase() === text.toLowerCase());

  return (
    <>
      <MoreNav />
      <div className="ahd">
        <div>
          <h1 className="h1">Categories</h1>
          <p className="mut" style={{ marginTop: 6 }}>
            In the order shoppers see them.
          </p>
        </div>
      </div>
      <div style={{ maxWidth: 820 }}>
        {categories.map((c, i) => (
          <div
            className="ar"
            key={c.id}
            style={{
              gridTemplateColumns:
                renaming === c.id ? "52px minmax(0,1fr)" : "52px minmax(0,1fr) auto auto",
              gap: 14,
            }}
          >
            <span className="t" style={{ background: c.tile }}>
              <Pic src={c.image} />
            </span>
            {renaming === c.id ? (
              <form
                className="row wr"
                onSubmit={(e) => {
                  e.preventDefault();
                  const text = String(new FormData(e.currentTarget).get("name")).trim();
                  if (text && !taken(text, c.id)) renameCategory(c.id, text);
                  setRenaming("");
                }}
              >
                <input
                  name="name"
                  className="in"
                  aria-label={`New name for ${c.name}`}
                  defaultValue={c.name}
                  autoFocus
                  style={{ flex: "1 1 160px", width: "auto" }}
                />
                <button type="submit" className="btn pri s">
                  Save
                </button>
                <button type="button" className="btn s" onClick={() => setRenaming("")}>
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <div>
                  <b className="nm">{c.name}</b>
                  <p className="sm mut">
                    {plural(products.filter((p) => p.categoryId === c.id).length, "product")}
                  </p>
                </div>
                <span className="row" style={{ gap: 0 }}>
                  <button
                    type="button"
                    className="ib"
                    aria-label={`Move ${c.name} up`}
                    disabled={i === 0}
                    onClick={() => moveCategory(c.id, -1)}
                  >
                    <Icon name="up" size={19} />
                  </button>
                  <button
                    type="button"
                    className="ib"
                    aria-label={`Move ${c.name} down`}
                    disabled={i === categories.length - 1}
                    onClick={() => moveCategory(c.id, 1)}
                  >
                    <Icon name="downArrow" size={19} />
                  </button>
                </span>
                <button type="button" className="btn sec2 s" onClick={() => setRenaming(c.id)}>
                  Rename
                </button>
              </>
            )}
          </div>
        ))}
        <form
          className="row"
          style={{ marginTop: 24 }}
          onSubmit={(e) => {
            e.preventDefault();
            const text = name.trim();
            if (!text) return setProblem("Add a name first.");
            if (taken(text)) return setProblem("You already have that category.");
            addCategory(text);
            setName("");
          }}
        >
          <label className="sr" htmlFor="new-category">
            New category
          </label>
          <input
            id="new-category"
            className={problem ? "in err" : "in"}
            placeholder="New category name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setProblem("");
            }}
            style={{ flex: 1 }}
          />
          <button type="submit" className="btn pri">
            Add
          </button>
        </form>
        {problem && (
          <p className="hint e" role="alert" style={{ marginTop: 8 }}>
            {problem}
          </p>
        )}
      </div>
    </>
  );
}
