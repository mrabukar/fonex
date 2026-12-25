"use client";

import { useState } from "react";
import { toast } from "sonner";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { ArticleImage } from "@/components/shop/content/news-list";
import { useHydrated } from "@/lib/mock/create-store";
import { deleteArticle, freeSlug, saveArticle, slugify, useArticles } from "@/lib/mock/stores";
import type { Article } from "@/lib/mock/types";
import { MoreNav } from "./console-nav";
import { PhotoButton } from "./photo-button";

const blank = (): Article => ({
  id: `n${Date.now()}`,
  slug: "",
  title: "",
  summary: "",
  body: "",
  image: null,
  published: false,
  publishedAt: null,
});

export function NewsEditor() {
  return useHydrated() ? <News /> : null;
}

function News() {
  const articles = useArticles();
  const [open, setOpen] = useState<Article | undefined>(articles[0]);
  const [reading, setReading] = useState(false);

  return (
    <>
      <MoreNav />
      <div className="ahd">
        <h1 className="h1">News</h1>
        <button
          type="button"
          className="btn pri"
          onClick={() => {
            setOpen(blank());
            setReading(true);
          }}
        >
          <Icon name="plus" size={18} />
          New article
        </button>
      </div>
      <div className={reading ? "inbox op" : "inbox"}>
        <div className="li">
          {articles.length === 0 && (
            <p className="mut" style={{ padding: "24px 0" }}>
              No articles yet.
            </p>
          )}
          {articles.map((a) => (
            <button
              key={a.id}
              type="button"
              className={a.id === open?.id ? "on" : undefined}
              onClick={() => {
                setOpen(a);
                setReading(true);
              }}
            >
              <span className={a.published ? "dot" : "dot on"} />
              <span>
                <b className="nm" style={{ display: "block" }}>
                  {a.title || "Untitled"}
                </b>
                <span className="sm mut">{a.published ? "Published" : "Draft"}</span>
              </span>
              <span />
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
            All articles
          </button>
          {open && (
            <ArticleForm
              key={open.id}
              initial={open}
              others={articles.filter((a) => a.id !== open.id)}
              isSaved={articles.some((a) => a.id === open.id)}
              onDeleted={() => {
                setOpen(articles.find((a) => a.id !== open.id));
                setReading(false);
              }}
            />
          )}
        </div>
      </div>
    </>
  );
}

function ArticleForm({
  initial,
  others,
  isSaved,
  onDeleted,
}: {
  initial: Article;
  others: Article[];
  isSaved: boolean;
  onDeleted: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [problem, setProblem] = useState("");
  const [dialog, setDialog] = useState<"preview" | "delete" | null>(null);
  const edit = (change: Partial<Article>) => setDraft((d) => ({ ...d, ...change }));

  function save(published: boolean) {
    if (!draft.title.trim()) {
      setProblem("Add a title first.");
      document.getElementById("article-title")?.focus();
      return;
    }
    const next: Article = {
      ...draft,
      title: draft.title.trim(),
      // A published address never changes, so shared links keep working.
      slug: draft.publishedAt
        ? draft.slug
        : freeSlug(
            draft.title,
            others.map((a) => a.slug),
          ),
      published,
      publishedAt: published ? (draft.publishedAt ?? new Date().toISOString()) : draft.publishedAt,
    };
    saveArticle(next);
    setDraft(next);
    toast.success(
      published
        ? "Article published"
        : draft.published
          ? "Taken down. It is a draft again."
          : "Draft saved",
    );
  }

  return (
    <div className="stack" style={{ gap: 20, maxWidth: 660 }}>
      {draft.image ? (
        <div>
          <div className="shot" style={{ borderRadius: 14, aspectRatio: "16/7" }}>
            <ArticleImage image={draft.image} eager />
          </div>
          <div className="row" style={{ marginTop: 8, gap: 20 }}>
            <PhotoButton className="link sm" onPick={([image]) => edit({ image })}>
              Replace photo
            </PhotoButton>
            <button type="button" className="link sm" onClick={() => edit({ image: null })}>
              Remove
            </button>
          </div>
        </div>
      ) : (
        <PhotoButton
          className="row"
          style={{
            justifyContent: "center",
            gap: 10,
            height: 150,
            border: "1.5px dashed #8490B0",
            borderRadius: 14,
            color: "#1A1C74",
            fontWeight: 700,
          }}
          onPick={([image]) => edit({ image })}
        >
          <Icon name="image" size={24} />
          Add a cover photo
        </PhotoButton>
      )}
      <div className="fld">
        <label htmlFor="article-title">Title</label>
        <input
          id="article-title"
          className={problem ? "in err" : "in"}
          placeholder="What happened?"
          value={draft.title}
          onChange={(e) => {
            edit({ title: e.target.value });
            setProblem("");
          }}
        />
        {problem ? (
          <span className="hint e">{problem}</span>
        ) : (
          <span className="hint">
            fonex.so/news/{draft.publishedAt ? draft.slug : slugify(draft.title) || "title"}
          </span>
        )}
      </div>
      <div className="fld">
        <label htmlFor="article-summary">Summary</label>
        <input
          id="article-summary"
          className="in"
          placeholder="One line, shown on the news page"
          value={draft.summary}
          onChange={(e) => edit({ summary: e.target.value })}
        />
      </div>
      <div className="fld">
        <span className="lab">Article</span>
        <RichTextEditor value={draft.body} onChange={(body) => edit({ body })} />
      </div>
      <div className="row wr">
        <button type="button" className="btn pri" onClick={() => save(true)}>
          {draft.published ? "Save changes" : "Publish"}
        </button>
        <button type="button" className="btn sec2" onClick={() => save(false)}>
          {draft.published ? "Take it down" : "Save draft"}
        </button>
        <button type="button" className="btn sec2" onClick={() => setDialog("preview")}>
          Preview
        </button>
        {isSaved && (
          <button
            type="button"
            className="btn"
            style={{ color: "#B3261E" }}
            onClick={() => setDialog("delete")}
          >
            Delete
          </button>
        )}
      </div>

      {dialog === "preview" && (
        <Overlay label="Preview" className="modal" onClose={() => setDialog(null)}>
          <div style={{ padding: "clamp(24px, 5vw, 56px)" }}>
            <div className="row between" style={{ alignItems: "flex-start" }}>
              <h2 className="h1">{draft.title || "Untitled"}</h2>
              <button
                type="button"
                className="ib"
                aria-label="Close"
                onClick={() => setDialog(null)}
              >
                <Icon name="x" size={22} />
              </button>
            </div>
            {draft.image && (
              <div className="shot" style={{ marginTop: 24 }}>
                <ArticleImage image={draft.image} eager />
              </div>
            )}
            <div
              className="article-prose"
              style={{ marginTop: 28, fontSize: 18 }}
              dangerouslySetInnerHTML={{ __html: draft.body }}
            />
          </div>
        </Overlay>
      )}
      {dialog === "delete" && (
        <Overlay label="Delete article" className="dlg" onClose={() => setDialog(null)}>
          <h2 className="h2">Delete this article?</h2>
          <p className="mut" style={{ margin: "12px 0 22px" }}>
            This can’t be undone.{draft.published && " To hide it for now, take it down instead."}
          </p>
          <div className="row wr">
            <button
              type="button"
              className="btn sec2"
              style={{ color: "#B3261E" }}
              onClick={() => {
                deleteArticle(draft.id);
                onDeleted();
              }}
            >
              Delete
            </button>
            <button type="button" className="btn" onClick={() => setDialog(null)}>
              Cancel
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
