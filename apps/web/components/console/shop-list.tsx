"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ShopListItem } from "@fonex/shared";
import { toast } from "sonner";
import { Icon, type IconName } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { Pic } from "@/components/fx/pic";
import { apiClient } from "@/lib/api-client";
import { plural } from "@/lib/format";
import { uploadPhoto } from "@/lib/upload-photo";
import { MoreNav } from "./console-nav";
import { FileButton } from "./file-button";
import { messageOf } from "./message-of";
import { PhotoStudio } from "./photo-studio";

/** The Categories and Brands pages: a list that can be added to, renamed, reordered and trimmed. */
export function ShopList({
  path,
  title,
  intro,
  one,
  many,
  icon,
  photos = false,
}: {
  path: string;
  title: string;
  intro: string;
  one: string;
  many: string;
  icon: IconName;
  photos?: boolean;
}) {
  const [items, setItems] = useState<ShopListItem[] | null>(null);
  const [failed, setFailed] = useState("");
  const [renaming, setRenaming] = useState("");
  const [renameProblem, setRenameProblem] = useState("");
  const [deleting, setDeleting] = useState<ShopListItem | null>(null);
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState("");
  const [preparing, setPreparing] = useState<{ item: ShopListItem; file: File } | null>(null);
  // Changes are sent one after another, so quick clicks on the arrows save in the right order.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const waiting = useRef(0);
  const lastSaved = useRef<ShopListItem[]>([]);

  const load = useCallback(async () => {
    try {
      lastSaved.current = await apiClient.get<ShopListItem[]>(path);
      setItems(lastSaved.current);
      setFailed("");
    } catch (err) {
      setFailed(messageOf(err, `The ${many} didn’t load. Check your connection and try again.`));
    }
  }, [path, many]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Every change answers with the whole list. Only the last answer in the queue is shown. */
  async function save(send: () => Promise<ShopListItem[]>) {
    waiting.current++;
    const turn = queue.current.then(send);
    queue.current = turn.catch(() => undefined);
    try {
      lastSaved.current = await turn;
      if (waiting.current === 1) setItems(lastSaved.current);
    } finally {
      waiting.current--;
    }
  }

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const text = name.trim();
    if (!text) return setProblem("Add a name first.");
    setBusy(true);
    try {
      await save(() => apiClient.post(path, { name: text }));
      setName("");
      toast.success(`${text} added`);
    } catch (err) {
      setProblem(messageOf(err, `The ${one} wasn’t added. Try again.`));
    } finally {
      setBusy(false);
    }
  }

  function startRenaming(id: string) {
    setRenaming(id);
    setRenameProblem("");
  }

  async function rename(event: React.FormEvent<HTMLFormElement>, item: ShopListItem) {
    event.preventDefault();
    if (busy) return;
    const text = String(new FormData(event.currentTarget).get("name")).trim();
    if (!text) return setRenameProblem("Add a name first.");
    if (text === item.name) return setRenaming("");
    setBusy(true);
    try {
      await save(() => apiClient.patch(`${path}/${item.id}`, { name: text }));
      setRenaming("");
    } catch (err) {
      setRenameProblem(messageOf(err, "The new name wasn’t saved. Try again."));
    } finally {
      setBusy(false);
    }
  }

  async function move(from: number, by: -1 | 1) {
    if (!items) return;
    const next = [...items];
    [next[from], next[from + by]] = [next[from + by], next[from]];
    setItems(next);
    try {
      await save(() => apiClient.patch(`${path}/order`, { ids: next.map((i) => i.id) }));
    } catch (err) {
      toast.error(messageOf(err, "The new order wasn’t saved. Try again."));
      setItems(lastSaved.current);
      await load();
    }
  }

  async function changePhoto(item: ShopListItem, photo: Blob) {
    setUploading(item.id);
    try {
      const imageUrl = await uploadPhoto(photo, "categories");
      await save(() => apiClient.patch(`${path}/${item.id}/photo`, { imageUrl }));
      toast.success(`${item.name} has a new photo`);
    } catch (err) {
      toast.error(messageOf(err, `The photo of ${item.name} wasn’t changed. Try again.`));
    } finally {
      setUploading("");
    }
  }

  async function remove() {
    if (!deleting || busy) return;
    setBusy(true);
    try {
      await save(() => apiClient.delete(`${path}/${deleting.id}`));
      toast.success(`${deleting.name} deleted`);
    } catch (err) {
      toast.error(messageOf(err, `The ${one} wasn’t deleted. Try again.`));
      await load();
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  }

  const picture = (item: ShopListItem) =>
    item.imageUrl ? <Pic src={item.imageUrl} /> : <Icon name={icon} size={22} />;

  return (
    <>
      <MoreNav />
      <div className="ahd">
        <div>
          <h1 className="h1">{title}</h1>
          <p className="mut" style={{ marginTop: 6 }}>
            {intro}
          </p>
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
      {!items && !failed && (
        <p className="mut" role="status">
          Loading {many}…
        </p>
      )}

      {items && (
        <div style={{ maxWidth: 820 }}>
          {!items.length && (
            <p className="mut" style={{ padding: "8px 0" }}>
              No {many} yet. Add the first one below.
            </p>
          )}
          {items.map((item, i) => (
            <div
              className={renaming === item.id ? "ar list-row editing" : "ar list-row"}
              key={item.id}
            >
              {photos ? (
                <FileButton
                  className="t change"
                  style={{ background: item.tile ?? "#F4F6FB" }}
                  aria-label={`Change the photo of ${item.name}`}
                  aria-busy={uploading === item.id}
                  disabled={!!uploading}
                  onFiles={([file]) => setPreparing({ item, file })}
                >
                  {picture(item)}
                  <span className="badge">
                    <Icon name="image" size={12} />
                  </span>
                </FileButton>
              ) : (
                <span className="t" style={{ background: item.tile ?? "#F4F6FB" }}>
                  {picture(item)}
                </span>
              )}
              {renaming === item.id ? (
                <form
                  className="row wr"
                  onSubmit={(e) => void rename(e, item)}
                  onKeyDown={(e) => e.key === "Escape" && setRenaming("")}
                >
                  <input
                    name="name"
                    className={renameProblem ? "in err" : "in"}
                    aria-label={`New name for ${item.name}`}
                    aria-invalid={!!renameProblem}
                    aria-describedby={renameProblem ? "rename-problem" : undefined}
                    defaultValue={item.name}
                    maxLength={60}
                    autoFocus
                    onChange={() => setRenameProblem("")}
                    style={{ flex: "1 1 160px", width: "auto" }}
                  />
                  <button type="submit" className="btn pri s" disabled={busy}>
                    {busy ? "Saving…" : "Save"}
                  </button>
                  <button type="button" className="btn s" onClick={() => setRenaming("")}>
                    Cancel
                  </button>
                  {renameProblem && (
                    <p
                      id="rename-problem"
                      className="hint e"
                      role="alert"
                      style={{ flexBasis: "100%" }}
                    >
                      {renameProblem}
                    </p>
                  )}
                </form>
              ) : (
                <>
                  <div style={{ minWidth: 0 }}>
                    <b className="nm">{item.name}</b>
                    <p className="sm mut">{plural(item.productCount, "product")}</p>
                  </div>
                  <span className="row moves" style={{ gap: 0 }}>
                    <button
                      type="button"
                      className="ib"
                      aria-label={`Move ${item.name} up`}
                      disabled={i === 0}
                      onClick={() => void move(i, -1)}
                    >
                      <Icon name="up" size={19} />
                    </button>
                    <button
                      type="button"
                      className="ib"
                      aria-label={`Move ${item.name} down`}
                      disabled={i === items.length - 1}
                      onClick={() => void move(i, 1)}
                    >
                      <Icon name="downArrow" size={19} />
                    </button>
                    <button
                      type="button"
                      className="ib"
                      aria-label={`Delete ${item.name}`}
                      onClick={() => setDeleting(item)}
                    >
                      <Icon name="trash" size={19} />
                    </button>
                  </span>
                  <button
                    type="button"
                    className="btn sec2 s"
                    onClick={() => startRenaming(item.id)}
                  >
                    Rename<span className="sr"> {item.name}</span>
                  </button>
                </>
              )}
            </div>
          ))}
          <form className="row" style={{ marginTop: 24 }} onSubmit={(e) => void add(e)}>
            <label className="sr" htmlFor="new-item">
              New {one}
            </label>
            <input
              id="new-item"
              className={problem ? "in err" : "in"}
              placeholder={`New ${one} name`}
              value={name}
              maxLength={60}
              aria-invalid={!!problem}
              aria-describedby={problem ? "new-item-problem" : undefined}
              onChange={(e) => {
                setName(e.target.value);
                setProblem("");
              }}
              style={{ flex: 1 }}
            />
            <button type="submit" className="btn pri" disabled={busy}>
              Add
            </button>
          </form>
          {problem && (
            <p id="new-item-problem" className="hint e" role="alert" style={{ marginTop: 8 }}>
              {problem}
            </p>
          )}
        </div>
      )}

      {preparing && (
        <PhotoStudio
          photos={[preparing.file]}
          tile={preparing.item.tile ?? null}
          onUse={(photo) => void changePhoto(preparing.item, photo)}
          onClose={() => setPreparing(null)}
        />
      )}
      {deleting && (
        <Overlay label={`Delete ${one}`} className="dlg" onClose={() => setDeleting(null)}>
          {deleting.productCount ? (
            <>
              <h2 className="h2">{deleting.name} is in use</h2>
              <p className="mut" style={{ margin: "12px 0 22px" }}>
                It has {plural(deleting.productCount, "product")}. Move{" "}
                {deleting.productCount === 1 ? "it" : "them"} to another {one} first, then delete
                it.
              </p>
              <button type="button" className="btn sec2" onClick={() => setDeleting(null)}>
                OK
              </button>
            </>
          ) : (
            <>
              <h2 className="h2">Delete {deleting.name}?</h2>
              <p className="mut" style={{ margin: "12px 0 22px" }}>
                No product uses it. This can’t be undone.
              </p>
              <div className="row wr">
                <button
                  type="button"
                  className="btn sec2"
                  style={{ color: "#B3261E" }}
                  disabled={busy}
                  onClick={() => void remove()}
                >
                  {busy ? "Deleting…" : `Delete ${one}`}
                </button>
                <button type="button" className="btn" onClick={() => setDeleting(null)}>
                  Keep it
                </button>
              </div>
            </>
          )}
        </Overlay>
      )}
    </>
  );
}
