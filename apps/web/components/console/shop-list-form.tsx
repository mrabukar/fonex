"use client";

import { useEffect, useRef, useState } from "react";
import type { CategoryItemInput, ShopListItem } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { Pic } from "@/components/fx/pic";
import { FALLBACK_TILE } from "@/lib/cart";
import { uploadPhoto } from "@/lib/upload-photo";
import { FileButton } from "./file-button";
import { messageOf } from "./message-of";
import { PhotoStudio } from "./photo-studio";

const tiles = [
  { name: "Peach", code: "#FBE3D2" },
  { name: "Yellow", code: "#FFF3C4" },
  { name: "Green", code: "#DFE9E2" },
  { name: "Blue", code: "#DDE3F2" },
  { name: "Purple", code: "#ECE6F4" },
  { name: "Rose", code: "#F3E3DF" },
  { name: "Grey", code: FALLBACK_TILE },
];

/** Adds or edits one category or brand. A category also has a photo and the colour behind it. */
export function ShopListForm({
  item,
  one,
  photos,
  onSave,
  onClose,
}: {
  /** Left out when adding a new one. */
  item?: ShopListItem;
  one: string;
  photos: boolean;
  onSave: (input: CategoryItemInput) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [tile, setTile] = useState(item ? (item.tile ?? FALLBACK_TILE) : tiles[0].code);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState("");
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);
  // Kept, so trying again after a failed save doesn't upload the photo twice.
  const sent = useRef<{ blob: Blob; url: string } | null>(null);

  useEffect(() => {
    if (photo) return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  const title = item ? `Edit ${one}` : `Add a ${one}`;
  const shown = photo?.url ?? item?.imageUrl;
  const same = (code: string) => code.toLowerCase() === tile.toLowerCase();
  const choices = tiles.some((t) => same(t.code))
    ? tiles
    : [{ name: "Current colour", code: tile }, ...tiles];

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const text = name.trim();
    if (!text) return setProblem("Add a name first.");
    setBusy(true);
    setFailed("");
    try {
      if (photo && sent.current?.blob !== photo.blob)
        sent.current = { blob: photo.blob, url: await uploadPhoto(photo.blob, "categories") };
      await onSave({
        name: text,
        ...(photo && { imageUrl: sent.current?.url }),
        ...(photos && { tile }),
      });
    } catch (err) {
      setFailed(messageOf(err, `The ${one} wasn’t saved. Try again.`));
      setBusy(false);
    }
  }

  if (file)
    return (
      <PhotoStudio
        photos={[file]}
        tile={tile}
        onUse={(blob) => setPhoto({ blob, url: URL.createObjectURL(blob) })}
        onClose={() => setFile(null)}
      />
    );

  return (
    <Overlay label={title} className="dlg" onClose={() => !busy && onClose()}>
      <form className="item-form" onSubmit={(e) => void submit(e)}>
        <h2 className="h2">{title}</h2>
        {photos && (
          <FileButton
            className={shown ? "drop has" : "drop"}
            style={{ background: tile }}
            aria-label={shown ? "Change the photo" : "Add a photo"}
            disabled={busy}
            onFiles={([chosen]) => setFile(chosen)}
          >
            {shown ? (
              <>
                <Pic src={shown} />
                <span className="swap">
                  <Icon name="image" size={17} />
                  Change photo
                </span>
              </>
            ) : (
              <>
                <Icon name="upload" size={26} />
                <b>Add a photo</b>
                <span className="sm">Click, or drop one here. JPG, PNG or WebP.</span>
              </>
            )}
          </FileButton>
        )}
        <div className="fld">
          <label htmlFor="item-name">Name</label>
          <input
            id="item-name"
            className={problem ? "in err" : "in"}
            value={name}
            maxLength={60}
            autoComplete="off"
            aria-invalid={!!problem}
            aria-describedby={problem ? "item-problem" : undefined}
            onChange={(e) => {
              setName(e.target.value);
              setProblem("");
            }}
          />
          {problem && (
            <span id="item-problem" className="hint e" role="alert">
              {problem}
            </span>
          )}
        </div>
        {photos && (
          <fieldset className="tints">
            <legend>Colour behind the photo</legend>
            {choices.map((t) => (
              <label key={t.code} style={{ background: t.code }} title={t.name}>
                <input
                  type="radio"
                  name="tile"
                  className="sr"
                  checked={same(t.code)}
                  onChange={() => setTile(t.code)}
                />
                <span className="sr">{t.name}</span>
                {same(t.code) && <Icon name="check" size={18} strokeWidth={2.8} />}
              </label>
            ))}
          </fieldset>
        )}
        {failed && (
          <p className="hint e" role="alert">
            {failed}
          </p>
        )}
        <div className="row wr">
          <button type="submit" className="btn pri" disabled={busy}>
            {busy ? "Saving…" : item ? "Save changes" : `Add ${one}`}
          </button>
          <button type="button" className="btn" disabled={busy} onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Overlay>
  );
}
