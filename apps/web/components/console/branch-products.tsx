"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { AdminBranch, AdminProduct } from "@fonex/shared";
import { toast } from "sonner";
import { Icon } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { apiClient, ApiError, fetchAllPages } from "@/lib/api-client";
import { plural } from "@/lib/format";
import { MoreNav } from "./console-nav";
import { messageOf } from "./message-of";
import { SearchBox } from "./search-box";

type Loaded = { branch: AdminBranch; products: AdminProduct[] };
type Place = "shelf" | "away";

/** One branch as a shelf. Products are tapped or dragged onto it, and every move is saved at once. */
export function BranchProducts({ id }: { id: string }) {
  const path = `/api/admin/branches/${id}`;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState("");
  const [missing, setMissing] = useState(false);
  const [here, setHere] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [dragged, setDragged] = useState<AdminProduct | null>(null);
  const [landed, setLanded] = useState<string[]>([]);

  // Moves are saved one after another. When all are done, the shelf shows what was really saved.
  const saved = useRef<string[]>([]);
  const queue = useRef(Promise.resolve());
  const waiting = useRef(0);
  const notice = useRef<string | number>("");

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    // A short hold, so a finger can still scroll the page.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  );

  const load = useCallback(async () => {
    try {
      const [branch, ids, products] = await Promise.all([
        apiClient.get<AdminBranch>(path),
        apiClient.get<string[]>(`${path}/products`),
        fetchAllPages<AdminProduct>("/api/admin/products", {}),
      ]);
      products.sort((a, b) => a.name.localeCompare(b.name));
      saved.current = ids;
      setLoaded({ branch, products });
      setHere(ids);
      setFailed("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return setMissing(true);
      setFailed(messageOf(err, "The shelf didn’t load. Check your connection and try again."));
    }
  }, [path]);

  useEffect(() => {
    // State is only set after the request comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (waiting.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  if (missing)
    return (
      <div className="empty">
        <h1 className="h2">We can’t find that branch</h1>
        <Link href="/admin/branches" className="btn pri">
          All branches
        </Link>
      </div>
    );
  if (failed)
    return (
      <div className="empty" role="alert">
        <p className="hint e">{failed}</p>
        <button type="button" className="btn sec2" onClick={() => void load()}>
          Try again
        </button>
      </div>
    );
  if (!loaded)
    return (
      <p className="mut" role="status">
        Loading the shelf…
      </p>
    );

  const { branch, products } = loaded;

  function move(ids: string[], to: Place, undoing = false) {
    const add = to === "shelf";
    const back: Place = add ? "away" : "shelf";
    const what =
      ids.length === 1
        ? (products.find((p) => p.id === ids[0])?.name ?? "It")
        : plural(ids.length, "product");
    setHere((now) =>
      add ? [...new Set([...now, ...ids])] : now.filter((other) => !ids.includes(other)),
    );
    setLanded(ids);
    // Only the last move can be undone, so its message replaces the one before.
    toast.dismiss(notice.current);
    const shown = toast.success(add ? `${what} put on the shelf` : `${what} taken off the shelf`, {
      action: undoing ? undefined : { label: "Undo", onClick: () => move(ids, back, true) },
    });
    notice.current = shown;

    waiting.current++;
    queue.current = queue.current.then(async () => {
      try {
        saved.current = await apiClient.patch<string[]>(
          `${path}/products`,
          add ? { add: ids } : { remove: ids },
        );
      } catch (err) {
        toast.dismiss(shown);
        toast.error(messageOf(err, `${what} wasn’t moved. Try again.`));
      }
      if (--waiting.current === 0) setHere(saved.current);
    });
  }

  const text = q.trim().toLowerCase();
  const found = products.filter((p) =>
    `${p.name} ${p.code ?? ""} ${p.brand?.name ?? ""} ${p.category.name}`
      .toLowerCase()
      .includes(text),
  );
  const onShelf = found.filter((p) => here.includes(p.id));
  const away = found.filter((p) => !here.includes(p.id));
  const count = products.filter((p) => here.includes(p.id)).length;
  const from: Place | null = dragged && (here.includes(dragged.id) ? "shelf" : "away");

  const tile = (p: AdminProduct, place: Place) => (
    <Tile
      key={p.id}
      product={p}
      place={place}
      landed={landed.includes(p.id)}
      onMove={() => move([p.id], place === "shelf" ? "away" : "shelf")}
    />
  );

  return (
    <>
      <MoreNav />
      <div className="shelf-head">
        <Link href="/admin/branches" className="ib" aria-label="Back to branches">
          <Icon name="back" />
        </Link>
        <span className="t shopfront">
          {branch.imageUrl ? <Pic src={branch.imageUrl} /> : <Icon name="store" size={24} />}
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className="h2">{branch.name}</h1>
          <p className="mut" style={{ marginTop: 4 }}>
            {branch.city}
            {!branch.active && ". Shoppers don’t see this branch yet."}
          </p>
        </div>
        {products.length > 0 && <SearchBox label="Search products" value={q} onChange={setQ} />}
      </div>

      {products.length === 0 ? (
        <div className="empty">
          <h2 className="h3">Nothing to put on the shelf yet</h2>
          <Link href="/admin/products/new" className="btn pri">
            Add a product
          </Link>
        </div>
      ) : (
        <DndContext
          id="shelf"
          sensors={sensors}
          collisionDetection={pointerWithin}
          onDragStart={({ active }) => setDragged(products.find((p) => p.id === active.id) ?? null)}
          onDragCancel={() => setDragged(null)}
          onDragEnd={({ active, over }) => {
            setDragged(null);
            if (over && over.id !== from) move([String(active.id)], over.id as Place);
          }}
        >
          <div className="shelf-cols">
            <Zone id="shelf" inviting={from === "away"}>
              <div className="row between wr" style={{ marginBottom: 18 }}>
                <h2 className="h3">
                  {count ? `${plural(count, "product")} on the shelf` : "The shelf is empty"}
                </h2>
                <p className="sm mut">
                  {from === "away" ? "Drop it here" : count > 0 && "Tap or drag one to take it off"}
                </p>
              </div>
              <ul className="shelf">
                {onShelf.map((p) => tile(p, "shelf"))}
                {onShelf.length === 0 && (
                  <li className="shelf-note mut">
                    {count ? "Nothing here matches." : "Tap a product, or drag it here."}
                  </li>
                )}
              </ul>
            </Zone>
            <Zone id="away" inviting={from === "shelf"}>
              <div className="row between wr" style={{ marginBottom: 18 }}>
                <h2 className="h3">Not here yet</h2>
                {from === "shelf" ? (
                  <p className="sm mut">Drop it here to take it off</p>
                ) : (
                  away.length > 1 && (
                    <button
                      type="button"
                      className="btn sec2 s"
                      onClick={() =>
                        move(
                          away.map((p) => p.id),
                          "shelf",
                        )
                      }
                    >
                      Put all {away.length} on the shelf
                    </button>
                  )
                )}
              </div>
              <ul className="shelf-away">{away.map((p) => tile(p, "away"))}</ul>
              {away.length === 0 && (
                <p className="mut">
                  {count === products.length
                    ? "Everything you sell is on this shelf."
                    : "Nothing here matches."}
                </p>
              )}
            </Zone>
          </div>
          <DragOverlay dropAnimation={null}>
            {dragged && (
              <div className="shelf-tile held">
                <Face product={dragged} />
              </div>
            )}
          </DragOverlay>
        </DndContext>
      )}
    </>
  );
}

function Zone({ id, inviting, children }: { id: Place; inviting: boolean; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section
      ref={setNodeRef}
      className={`shelf-zone${inviting ? " inviting" : ""}${inviting && isOver ? " over" : ""}`}
    >
      {children}
    </section>
  );
}

function Tile({
  product,
  place,
  landed,
  onMove,
}: {
  product: AdminProduct;
  place: Place;
  landed: boolean;
  onMove: () => void;
}) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: product.id });

  function press(e: MouseEvent<HTMLButtonElement>) {
    // With a keyboard, stay in this list: the pressed button is about to leave it.
    if (e.detail === 0) {
      const item = e.currentTarget.closest("li");
      const next = item?.nextElementSibling ?? item?.previousElementSibling;
      next?.querySelector("button")?.focus();
    }
    onMove();
  }

  return (
    <li>
      <button
        ref={setNodeRef}
        type="button"
        className={`shelf-tile${landed ? " landed" : ""}${isDragging ? " gone" : ""}`}
        aria-label={
          place === "shelf"
            ? `Take ${product.name} off the shelf`
            : `Put ${product.name} on the shelf`
        }
        {...listeners}
        onClick={press}
      >
        <Face product={product} />
        <span className="sign">
          <Icon name={place === "shelf" ? "minus" : "plus"} size={14} strokeWidth={2.6} />
        </span>
      </button>
    </li>
  );
}

function Face({ product: p }: { product: AdminProduct }) {
  const photo = p.colours.find((c) => c.images.length)?.images[0];
  return (
    <>
      <span className="photo">{photo ? <Pic src={photo} /> : <Icon name="box" size={30} />}</span>
      <span className="name">{p.name}</span>
      {!p.visible && <span className="hid">Hidden from shop</span>}
    </>
  );
}
