"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  articleSchema,
  slugify,
  type AdminArticle,
  type AdminArticleList,
  type ArticleInput,
} from "@fonex/shared";
import { toast } from "sonner";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { ArticleImage } from "@/components/shop/content/news-list";
import { ApiError, apiClient, buildQueryString } from "@/lib/api-client";
import { date } from "@/lib/format";
import { uploadPhoto } from "@/lib/upload-photo";
import { useListView } from "@/lib/use-list-view";
import { MoreNav } from "./console-nav";
import { DeleteDialog } from "./delete-dialog";
import { FileButton } from "./file-button";
import { LeaveDialog, LeaveGuard } from "./leave-guard";
import { messageOf } from "./message-of";
import { Pager } from "./pager";
import { PhotoStudio } from "./photo-studio";
import { SearchBox } from "./search-box";
import { Tabs } from "./tabs";

const PATH = "/api/admin/news";
/** The address of an article that isn't saved yet. */
const NEW = "new";
/** The shape of a cover photo on the news page. */
const COVER = 16 / 10;

const shows = ["all", "published", "draft"] as const;
type Show = (typeof shows)[number];

const nothing: Record<Show, string> = {
  all: "No articles yet. Write the first one.",
  published: "Nothing is published yet.",
  draft: "No drafts.",
};

export function NewsEditor() {
  const view = useListView();
  const { page, size } = view;
  const show = shows.find((s) => s === view.params.get("show")) ?? "all";
  // The address follows the typing after a short pause, so each letter isn't a request.
  const q = view.params.get("q") ?? "";
  const open = view.params.get("open") ?? "";

  const asking = buildQueryString({ show, q, page, pageSize: size });
  const [list, setList] = useState<AdminArticleList | null>(null);
  const [answered, setAnswered] = useState("");
  const [failed, setFailed] = useState("");
  const latest = useRef(0);
  /** The article just created, so opening it doesn't load it again. */
  const [created, setCreated] = useState<AdminArticle | null>(null);
  const [edited, setEdited] = useState(false);
  /** Where to go once unsaved changes may be lost. Null when nobody is asked. */
  const [leaving, setLeaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    const turn = ++latest.current;
    try {
      const next = await apiClient.get<AdminArticleList>(PATH + asking);
      if (turn !== latest.current) return;
      setList(next);
      setAnswered(asking);
      setFailed("");
    } catch (err) {
      if (turn !== latest.current) return;
      setFailed(messageOf(err, "The articles didn’t load. Check your connection and try again."));
    }
  }, [asking]);
  useEffect(() => {
    // State is only set after the request comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // The last article of the last page may be gone.
  useEffect(() => {
    if (list && page > list.totalPages) view.set({ page: String(list.totalPages) });
  }, [list, page, view]);

  /** Opening and closing an article stays on the same page of the list. */
  function openArticle(id: string) {
    setEdited(false);
    setLeaving(null);
    view.set({ open: id, page: page > 1 ? String(page) : "" });
  }
  const go = (id: string) => {
    if (id === open) return;
    if (edited) setLeaving(id);
    else openArticle(id);
  };

  return (
    <>
      <MoreNav />
      <LeaveGuard active={edited} />
      <div className="ahd" style={{ marginBottom: 10 }}>
        <h1 className="h1">News</h1>
        <div className="row wr">
          <SearchBox label="Title or summary" value={view.q} onChange={view.setQ} />
          <button type="button" className="btn pri" onClick={() => go(NEW)}>
            <Icon name="plus" size={18} />
            New article
          </button>
        </div>
      </div>
      {failed && (
        <div className="row wr" role="alert" style={{ marginBottom: 20 }}>
          <p className="hint e">{failed}</p>
          <button type="button" className="btn sec2 s" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
      {!list && !failed && (
        <p className="mut" role="status">
          Loading articles…
        </p>
      )}
      {list && (
        <>
          <Tabs
            label="Filter articles"
            value={show}
            onChange={(value) => view.set({ show: value === "all" ? "" : value })}
            tabs={[
              { value: "all", label: "All", count: list.counts.published + list.counts.draft },
              { value: "published", label: "Published", count: list.counts.published },
              { value: "draft", label: "Drafts", count: list.counts.draft },
            ]}
          />
          <div
            className={open ? "inbox inbox-scroll op" : "inbox inbox-scroll"}
            style={{ borderTop: 0 }}
          >
            {/* Another page, tab or search starts at the top again. */}
            <div className="li" key={answered}>
              {/* Old articles never stay under a tab or search that didn’t load. */}
              {(!failed || answered === asking) && list.data.length === 0 && (
                <p className="mut" style={{ padding: "24px 18px 24px 0" }}>
                  {q ? "No article matches that search." : nothing[show]}
                </p>
              )}
              {(!failed || answered === asking) &&
                list.data.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className={a.id === open ? "on" : undefined}
                    aria-current={a.id === open || undefined}
                    onClick={() => go(a.id)}
                  >
                    <span className={a.published ? "dot" : "dot on"} />
                    <span style={{ minWidth: 0 }}>
                      <b className="nm" style={{ display: "block" }}>
                        {a.title}
                      </b>
                      <span className="sm mut">{a.published ? "Published" : "Draft"}</span>
                    </span>
                    <span className="sm mut" style={{ alignSelf: "start" }}>
                      {a.published && a.publishedAt
                        ? date(String(a.publishedAt)).replace(/ \d{4}$/, "")
                        : ""}
                    </span>
                  </button>
                ))}
            </div>
            <div className="de">
              <button
                type="button"
                className="row sm b mut only-m"
                style={{ gap: 8, minHeight: 44 }}
                onClick={() => go("")}
              >
                <Icon name="back" size={18} />
                All articles
              </button>
              {open ? (
                <Article
                  key={open}
                  id={open}
                  start={created?.id === open ? created : null}
                  onEdited={setEdited}
                  onSaved={(article, here) => {
                    if (here && open === NEW) {
                      setCreated(article);
                      openArticle(article.id);
                    }
                    void load();
                  }}
                  onDeleted={(here) => {
                    if (here) openArticle("");
                    void load();
                  }}
                />
              ) : (
                <p className="mut">Choose an article, or write a new one.</p>
              )}
            </div>
          </div>
          <Pager
            label="Pages of articles"
            total={list.total}
            page={list.page}
            pages={list.totalPages}
            size={size}
            onPage={(next) => view.set({ page: String(next) })}
            onSize={(next) => view.set({ size: String(next) })}
          />
        </>
      )}
      {leaving !== null && (
        <LeaveDialog onStay={() => setLeaving(null)} onLeave={() => openArticle(leaving)} />
      )}
    </>
  );
}

type Events = {
  onEdited: (edited: boolean) => void;
  /** `here` is false when another article was opened in the meantime. */
  onSaved: (article: AdminArticle, here: boolean) => void;
  onDeleted: (here: boolean) => void;
};

/** Loads the article first. A new one starts empty. */
function Article({ id, start, ...events }: { id: string; start: AdminArticle | null } & Events) {
  const [article, setArticle] = useState(start);
  const [failed, setFailed] = useState("");
  const needed = id !== NEW && !start;

  const load = useCallback(async () => {
    try {
      setArticle(await apiClient.get<AdminArticle>(`${PATH}/${encodeURIComponent(id)}`));
      setFailed("");
    } catch (err) {
      setFailed(
        err instanceof ApiError && err.status === 404
          ? err.message
          : "This article didn’t load. Check your connection and try again.",
      );
    }
  }, [id]);
  useEffect(() => {
    // State is only set after the request comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (needed) void load();
  }, [needed, load]);

  if (!article && needed)
    return failed ? (
      <div className="stack" role="alert" style={{ gap: 14, alignItems: "flex-start" }}>
        <p className="hint e">{failed}</p>
        <button type="button" className="btn sec2 s" onClick={() => void load()}>
          Try again
        </button>
      </div>
    ) : (
      <p className="mut" role="status">
        Loading the article…
      </p>
    );
  return <ArticleForm article={article} {...events} />;
}

const toDraft = (article: AdminArticle | null) => ({
  title: article?.title ?? "",
  summary: article?.summary ?? "",
  body: article?.body ?? "",
  imageUrl: article?.imageUrl ?? null,
});
type Draft = ReturnType<typeof toDraft>;

function ArticleForm({
  article,
  onEdited,
  onSaved,
  onDeleted,
}: { article: AdminArticle | null } & Events) {
  const [saved, setSaved] = useState(article);
  const [draft, setDraft] = useState(() => toDraft(article));
  const [problems, setProblems] = useState<{ title?: string; body?: string }>({});
  const [dialog, setDialog] = useState<"preview" | "delete" | null>(null);
  const [busy, setBusy] = useState<"" | "publish" | "draft" | "delete">("");
  const [preparing, setPreparing] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  /** Known at once, so a fast second press does nothing. */
  const sending = useRef(false);
  const published = saved?.published ?? false;
  /** False once another article is open, so a late answer doesn't touch that one. */
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      onEdited(false);
    };
  }, [onEdited]);

  function edit(change: Partial<Draft>) {
    setDraft((d) => ({ ...d, ...change }));
    setProblems({});
    onEdited(true);
  }

  async function changePhoto(photo: Blob) {
    setUploading(true);
    onEdited(true);
    try {
      const imageUrl = await uploadPhoto(photo, "news");
      if (here.current) edit({ imageUrl });
    } catch (err) {
      toast.error(messageOf(err, "The photo didn’t upload. Choose it again."));
    } finally {
      setUploading(false);
    }
  }

  async function save(publish: boolean) {
    if (sending.current) return;
    if (uploading) return void toast.error("The photo is still uploading. Save when it’s done.");
    const input: ArticleInput = { ...draft, published: publish };
    const result = articleSchema.safeParse(input);
    if (!result.success) {
      const found = Object.fromEntries(
        result.error.issues.map(({ path, message }) => [String(path[0]), message]),
      );
      setProblems(found);
      if (found.title) document.getElementById("article-title")?.focus();
      else if (!found.body) toast.error(result.error.issues[0].message);
      return;
    }
    sending.current = true;
    setBusy(publish ? "publish" : "draft");
    try {
      const next = saved
        ? await apiClient.put<AdminArticle>(`${PATH}/${saved.id}`, result.data)
        : await apiClient.post<AdminArticle>(PATH, result.data);
      toast.success(
        publish
          ? published
            ? "Changes saved"
            : "Article published"
          : published
            ? "Taken down. It is a draft again."
            : "Draft saved",
      );
      if (!here.current) return onSaved(next, false);
      setSaved(next);
      setDraft((d) => ({ ...d, title: next.title, summary: next.summary ?? "" }));
      setDialog(null);
      onEdited(false);
      onSaved(next, true);
    } catch (err) {
      toast.error(messageOf(err, "The article wasn’t saved. Check your connection and try again."));
    }
    sending.current = false;
    setBusy("");
  }

  async function remove() {
    if (!saved || sending.current) return;
    sending.current = true;
    setBusy("delete");
    try {
      await apiClient.delete(`${PATH}/${saved.id}`);
      toast.success("Article deleted");
      onDeleted(here.current);
    } catch (err) {
      toast.error(messageOf(err, "The article wasn’t deleted. Try again."));
      sending.current = false;
      setBusy("");
    }
  }

  const address = saved?.publishedAt ? saved.slug : slugify(draft.title) || "title";

  return (
    <div className="stack" style={{ gap: 20, maxWidth: 660 }} inert={busy !== ""}>
      {draft.imageUrl ? (
        <div>
          <div className="shot" style={{ borderRadius: 14, maxWidth: 420 }}>
            <ArticleImage image={draft.imageUrl} eager />
          </div>
          <div className="row" style={{ marginTop: 8, gap: 20 }}>
            <FileButton
              className="link sm"
              disabled={uploading}
              onFiles={([file]) => setPreparing(file)}
            >
              {uploading ? "Uploading…" : "Replace photo"}
            </FileButton>
            <button type="button" className="link sm" onClick={() => edit({ imageUrl: null })}>
              Remove
            </button>
          </div>
        </div>
      ) : (
        <FileButton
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
          disabled={uploading}
          onFiles={([file]) => setPreparing(file)}
        >
          <Icon name="image" size={24} />
          {uploading ? "Uploading…" : "Add a cover photo"}
        </FileButton>
      )}
      <div className="fld">
        <label htmlFor="article-title">Title</label>
        <input
          id="article-title"
          className={problems.title ? "in err" : "in"}
          placeholder="What happened?"
          maxLength={150}
          aria-invalid={Boolean(problems.title)}
          aria-describedby="article-title-hint"
          value={draft.title}
          onChange={(e) => edit({ title: e.target.value })}
        />
        <span id="article-title-hint" className={problems.title ? "hint e" : "hint"}>
          {problems.title ?? `Address: /news/${address}`}
          {!problems.title && published && saved && (
            <>
              {" "}
              <a
                href={`/news/${saved.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="link"
              >
                View it on the site
              </a>
            </>
          )}
        </span>
      </div>
      <div className="fld">
        <label htmlFor="article-summary">Summary</label>
        <input
          id="article-summary"
          className="in"
          placeholder="One line, shown on the news page"
          maxLength={300}
          value={draft.summary}
          onChange={(e) => edit({ summary: e.target.value })}
        />
      </div>
      <div className="fld">
        <span className="lab">Article</span>
        <RichTextEditor value={draft.body} onChange={(body) => edit({ body })} />
        {problems.body && (
          <span className="hint e" role="alert">
            {problems.body}
          </span>
        )}
      </div>
      <div className="row wr article-bar">
        <button type="button" className="btn pri" onClick={() => void save(true)}>
          {busy === "publish" ? "Saving…" : published ? "Save changes" : "Publish"}
        </button>
        <button type="button" className="btn sec2" onClick={() => void save(false)}>
          {busy === "draft" ? "Saving…" : published ? "Take it down" : "Save draft"}
        </button>
        <button type="button" className="btn sec2" onClick={() => setDialog("preview")}>
          Preview
        </button>
      </div>
      {saved && (
        <button
          type="button"
          className="link sm"
          style={{ color: "#B3261E", alignSelf: "flex-start" }}
          onClick={() => setDialog("delete")}
        >
          Delete article
        </button>
      )}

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
            {draft.imageUrl && (
              <div className="shot" style={{ marginTop: 24 }}>
                <ArticleImage image={draft.imageUrl} eager />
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
      {dialog === "delete" && saved && (
        <DeleteDialog
          label="Delete article"
          name={saved.title}
          picture={<ArticleImage image={saved.imageUrl} />}
          action="Delete"
          busy={busy === "delete"}
          onDelete={() => void remove()}
          onClose={() => setDialog(null)}
        >
          <p className="mut">
            This can’t be undone.{published && " To hide it for now, take it down instead."}
          </p>
        </DeleteDialog>
      )}
      {preparing && (
        <PhotoStudio
          photos={[preparing]}
          tile={null}
          scene
          shape={COVER}
          onUse={(photo) => void changePhoto(photo)}
          onClose={() => setPreparing(null)}
        />
      )}
    </div>
  );
}
