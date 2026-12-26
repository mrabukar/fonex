"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  closestCenter,
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import type { ShopListItem } from "@fonex/shared";
import { toast } from "sonner";
import { Icon, type IconName } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { apiClient } from "@/lib/api-client";
import { plural } from "@/lib/format";
import { uploadPhoto } from "@/lib/upload-photo";
import { pageOf, useListView } from "@/lib/use-list-view";
import { MoreNav } from "./console-nav";
import { DeleteDialog } from "./delete-dialog";
import { FileButton } from "./file-button";
import { messageOf } from "./message-of";
import { Pager } from "./pager";
import { PhotoStudio } from "./photo-studio";
import { SearchBox } from "./search-box";

/** Only the view changes. Shoppers always see the shop order. */
const sorts: Record<string, (a: ShopListItem, b: ShopListItem) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  products: (a, b) => b.productCount - a.productCount || a.name.localeCompare(b.name),
};

/** The Categories and Brands pages: a list that can be added to, renamed, reordered and trimmed. */
export function ShopList({
  path,
  title,
  intro,
  one,
  many,
  icon,
  photos = false,
  optional = false,
}: {
  path: string;
  title: string;
  intro: string;
  one: string;
  many: string;
  icon: IconName;
  photos?: boolean;
  /** A product can do without one. */
  optional?: boolean;
}) {
  const view = useListView();
  const [items, setItems] = useState<ShopListItem[] | null>(null);
  const [failed, setFailed] = useState("");
  const [renaming, setRenaming] = useState("");
  const [renameProblem, setRenameProblem] = useState("");
  const [deleting, setDeleting] = useState<ShopListItem | null>(null);
  const [moveTo, setMoveTo] = useState("");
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
      // It goes to the end, so show the end.
      view.setQ("");
      view.set({ q: "", sort: "", page: String(Math.ceil(lastSaved.current.length / view.size)) });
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

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  function drop({ active, over }: DragEndEvent) {
    if (!items || !over) return;
    const place = (id: string | number) => items.findIndex((item) => item.id === id);
    void move(place(active.id), place(over.id));
  }

  async function move(from: number, to: number) {
    if (!items || from === to) return;
    const next = arrayMove(items, from, to);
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

  function askToDelete(item: ShopListItem) {
    setMoveTo("");
    setDeleting(item);
  }

  async function remove() {
    if (!deleting || busy) return;
    setBusy(true);
    try {
      const query = moveTo ? `?moveTo=${encodeURIComponent(moveTo)}` : "";
      await save(() => apiClient.delete(`${path}/${deleting.id}${query}`));
      const place = items?.find((item) => item.id === moveTo)?.name;
      toast.success(
        place
          ? `${deleting.name} deleted. ${plural(deleting.productCount, "product")} moved to ${place}.`
          : `${deleting.name} deleted`,
      );
    } catch (err) {
      toast.error(messageOf(err, `The ${one} wasn’t deleted. Try again.`));
      await load();
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  }

  const text = view.q.trim().toLowerCase();
  const sort = Object.hasOwn(sorts, view.sort) ? view.sort : "";
  const found = (items ?? []).filter((item) => item.name.toLowerCase().includes(text));
  if (sort) found.sort(sorts[sort]);
  const { page, pages, rows } = pageOf(found, view.page, view.size);
  /** Moving a row changes what shoppers see, so it only works when the whole shop order is in view. */
  const movable = !sort && !text;
  const others = (items ?? []).filter((item) => item.id !== deleting?.id);

  const picture = (item: ShopListItem) =>
    item.imageUrl ? <Pic src={item.imageUrl} /> : <Icon name={icon} size={22} />;

  return (
    <>
      <MoreNav />
      <div className="ahd">
        <div>
          <h1 className="h1">{title}</h1>
          <p className="mut" style={{ marginTop: 6 }}>
            {movable
              ? intro
              : "To change the order shoppers see, clear the search and choose Shop order."}
          </p>
        </div>
        {items && items.length > 1 && (
          <div className="row wr list-tools">
            <SearchBox
              label={`Search ${many}`}
              value={view.q}
              onChange={view.setQ}
              minWidth={200}
            />
            <label className="sort-by">
              <span className="sm mut">Sort by</span>
              <select
                className="in"
                value={sort}
                onChange={(e) => view.set({ sort: e.target.value })}
              >
                <option value="">Shop order</option>
                <option value="name">Name, A to Z</option>
                <option value="products">Most products</option>
              </select>
            </label>
          </div>
        )}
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
          {items.length > 0 && !found.length && (
            <p className="mut" style={{ padding: "8px 0" }}>
              No {one} matches.
            </p>
          )}
          <DndContext
            id={many}
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={drop}
          >
            <SortableContext items={rows} strategy={verticalListSortingStrategy}>
              {rows.map((item) => {
                const i = items.indexOf(item);
                return (
                  <ListRow
                    key={item.id}
                    id={item.id}
                    movable={movable}
                    editing={renaming === item.id}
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
                          {movable && (
                            <>
                              <button
                                type="button"
                                className="ib"
                                aria-label={`Move ${item.name} up`}
                                disabled={i === 0}
                                onClick={() => void move(i, i - 1)}
                              >
                                <Icon name="up" size={19} />
                              </button>
                              <button
                                type="button"
                                className="ib"
                                aria-label={`Move ${item.name} down`}
                                disabled={i === items.length - 1}
                                onClick={() => void move(i, i + 1)}
                              >
                                <Icon name="downArrow" size={19} />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            className="ib"
                            aria-label={`Delete ${item.name}`}
                            onClick={() => askToDelete(item)}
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
                  </ListRow>
                );
              })}
            </SortableContext>
          </DndContext>
          <Pager
            label={`Pages of ${many}`}
            total={found.length}
            page={page}
            pages={pages}
            size={view.size}
            onPage={(next) => view.set({ page: String(next) })}
            onSize={(size) => view.set({ size: String(size) })}
          />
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
        <DeleteDialog
          label={`Delete ${one}`}
          name={deleting.name}
          tile={deleting.tile}
          picture={picture(deleting)}
          action={
            !deleting.productCount
              ? `Delete ${one}`
              : others.length || optional
                ? `Move ${plural(deleting.productCount, "product")} and delete`
                : undefined
          }
          busy={busy}
          ready={!deleting.productCount || !!moveTo}
          onDelete={() => void remove()}
          onClose={() => setDeleting(null)}
        >
          {!deleting.productCount ? (
            <p className="mut">No product uses it. This can’t be undone.</p>
          ) : others.length || optional ? (
            <>
              <p className="mut" style={{ marginBottom: 18 }}>
                It has {plural(deleting.productCount, "product")}. Choose where{" "}
                {deleting.productCount === 1 ? "it goes" : "they go"} first. No product is deleted,
                but deleting the {one} can’t be undone.
              </p>
              <div className="fld">
                <label htmlFor="move-to">
                  Move {deleting.productCount === 1 ? "it" : "them"} to
                </label>
                <select
                  id="move-to"
                  className="in"
                  value={moveTo}
                  disabled={busy}
                  onChange={(e) => setMoveTo(e.target.value)}
                >
                  <option value="" disabled>
                    Choose a {one}
                  </option>
                  {others.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                  {optional && <option value="none">No {one}</option>}
                </select>
              </div>
            </>
          ) : (
            <p className="mut">
              It has {plural(deleting.productCount, "product")}, and there’s no other {one} to move{" "}
              {deleting.productCount === 1 ? "it" : "them"} to. Add another {one} first.
            </p>
          )}
        </DeleteDialog>
      )}
    </>
  );
}

/** One row. In the shop order it can be dragged by its handle. The arrows do the same for a keyboard. */
function ListRow({
  id,
  movable,
  editing,
  children,
}: {
  id: string;
  movable: boolean;
  editing: boolean;
  children: React.ReactNode;
}) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({
    id,
    disabled: !movable || editing,
  });
  return (
    <div
      ref={setNodeRef}
      className={`ar list-row${movable ? " drag" : ""}${editing ? " editing" : ""}${isDragging ? " held" : ""}`}
      style={{ transform: transform ? `translateY(${transform.y}px)` : undefined, transition }}
    >
      {movable && (
        <span className="grab" title="Drag to move" aria-hidden="true" {...listeners}>
          <Icon name="grip" size={18} />
        </span>
      )}
      {children}
    </div>
  );
}
