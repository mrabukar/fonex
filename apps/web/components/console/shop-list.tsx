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
import type { CategoryItemInput, ShopListItem } from "@fonex/shared";
import { toast } from "sonner";
import { Icon, type IconName } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { apiClient } from "@/lib/api-client";
import { plural } from "@/lib/format";
import { pageOf, useListView } from "@/lib/use-list-view";
import { DeleteDialog } from "./delete-dialog";
import { messageOf } from "./message-of";
import { Pager } from "./pager";
import { SearchBox } from "./search-box";
import { ShopListForm } from "./shop-list-form";

/** Only the view changes. Shoppers always see the shop order. */
const sorts: Record<string, (a: ShopListItem, b: ShopListItem) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  products: (a, b) => b.productCount - a.productCount || a.name.localeCompare(b.name),
};

/** The Categories and Brands pages: a list that can be added to, edited, reordered and trimmed. */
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
  /** The one being edited, or "new". */
  const [editing, setEditing] = useState<ShopListItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<ShopListItem | null>(null);
  const [moveTo, setMoveTo] = useState("");
  const [busy, setBusy] = useState(false);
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

  async function submit(input: CategoryItemInput) {
    if (editing && editing !== "new") {
      const { id } = editing;
      await save(() => apiClient.patch(`${path}/${id}`, input));
      toast.success(`${input.name} saved`);
    } else {
      await save(() => apiClient.post(path, input));
      // It goes to the end, so show the end.
      view.setQ("");
      view.set({ q: "", sort: "", page: String(Math.ceil(lastSaved.current.length / view.size)) });
      toast.success(`${input.name} added`);
    }
    setEditing(null);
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
      <div className="ahd">
        <div>
          <h1 className="h1">{title}</h1>
          <p className="mut" style={{ marginTop: 6 }}>
            {movable
              ? intro
              : "To change the order shoppers see, clear the search and choose Shop order."}
          </p>
        </div>
        {items && (
          <div className="row wr list-tools">
            {items.length > 1 && (
              <>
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
              </>
            )}
            <button type="button" className="btn pri" onClick={() => setEditing("new")}>
              <Icon name="plus" size={18} />
              Add {one}
            </button>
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
        <div className="shop-list">
          {!items.length && (
            <p className="mut" style={{ padding: "8px 0" }}>
              No {many} yet. Add the first one.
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
                  <ListRow key={item.id} id={item.id} movable={movable}>
                    <button
                      type="button"
                      className="open"
                      aria-label={`Edit ${item.name}`}
                      onClick={() => setEditing(item)}
                    >
                      <span className="t" style={{ background: item.tile ?? "#F4F6FB" }}>
                        {picture(item)}
                      </span>
                      <b className="nm">{item.name}</b>
                    </button>
                    <span className="many mut">{plural(item.productCount, "product")}</span>
                    <span className="moves">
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
                        aria-label={`Edit ${item.name}`}
                        onClick={() => setEditing(item)}
                      >
                        <Icon name="edit" size={19} />
                      </button>
                      <button
                        type="button"
                        className="ib"
                        aria-label={`Delete ${item.name}`}
                        onClick={() => askToDelete(item)}
                      >
                        <Icon name="trash" size={19} />
                      </button>
                    </span>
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
        </div>
      )}

      {editing && (
        <ShopListForm
          item={editing === "new" ? undefined : editing}
          one={one}
          photos={photos}
          onSave={submit}
          onClose={() => setEditing(null)}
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
  children,
}: {
  id: string;
  movable: boolean;
  children: React.ReactNode;
}) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({
    id,
    disabled: !movable,
  });
  return (
    <div
      ref={setNodeRef}
      className={`ar list-row${movable ? " drag" : ""}${isDragging ? " held" : ""}`}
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
