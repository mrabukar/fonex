"use client";

import { useState } from "react";
import { MAX_PHOTOS } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { Pic } from "@/components/fx/pic";
import { FileButton } from "./file-button";
import { photoSrc, type ColourDraft, type PhotoDraft } from "./product-draft";

/** One colour's photos: add, reorder, remove, and try a failed upload again. */
export function PhotoGrid({
  colour,
  onAdd,
  onEdit,
  onChange,
  onRetry,
}: {
  colour: ColourDraft;
  onAdd: (files: File[]) => void;
  onEdit: (photo: PhotoDraft) => void;
  onChange: (images: PhotoDraft[]) => void;
  onRetry: (photo: PhotoDraft) => void;
}) {
  const { images } = colour;
  const [removing, setRemoving] = useState("");
  // Looked up by key, because an upload can finish while the question is open.
  const asked = images.findIndex((p) => p.key === removing);

  function move(from: number, by: -1 | 1) {
    const next = [...images];
    [next[from], next[from + by]] = [next[from + by], next[from]];
    onChange(next);
  }

  return (
    <>
      <ul className="photos" aria-label={`Photos of ${colour.name}`}>
        {images.map((photo, i) => (
          <li key={photo.key}>
            <div className="frame" style={{ background: colour.tile ?? "#F4F6FB" }}>
              <Pic
                src={photoSrc(photo)}
                alt={`${colour.name}, photo ${i + 1}`}
                className={photo.url ? undefined : "wait"}
              />
              {photo.failed ? (
                <span className="state" role="alert">
                  <b>Didn’t upload</b>
                  <button type="button" className="btn sec2 s" onClick={() => onRetry(photo)}>
                    Try again
                  </button>
                </span>
              ) : (
                !photo.url && (
                  <b className="state" role="status">
                    Uploading…
                  </b>
                )
              )}
              {i === 0 && photo.url && <span className="tag">Main photo</span>}
            </div>
            <div className="row" style={{ gap: 0 }}>
              <button
                type="button"
                className="ib"
                aria-label={`Move photo ${i + 1} earlier`}
                disabled={i === 0}
                onClick={() => move(i, -1)}
              >
                <Icon name="back" size={18} />
              </button>
              <button
                type="button"
                className="ib"
                aria-label={`Move photo ${i + 1} later`}
                disabled={i === images.length - 1}
                onClick={() => move(i, 1)}
              >
                <Icon name="arrow" size={18} />
              </button>
              <button
                type="button"
                className="ib"
                aria-label={`Crop photo ${i + 1}`}
                disabled={!photo.url}
                onClick={() => onEdit(photo)}
              >
                <Icon name="edit" size={18} />
              </button>
              <button
                type="button"
                className="ib"
                aria-label={`Remove photo ${i + 1}`}
                onClick={() => setRemoving(photo.key)}
              >
                <Icon name="trash" size={18} />
              </button>
            </div>
          </li>
        ))}
        {images.length < MAX_PHOTOS && (
          <li>
            <FileButton
              multiple
              className="frame add2"
              aria-label={`Add photos of ${colour.name}`}
              onFiles={onAdd}
            >
              <Icon name="image" size={24} />
              Add photos
            </FileButton>
          </li>
        )}
      </ul>
      <p className="hint" style={{ marginTop: 10 }}>
        JPG, PNG or WebP, up to {MAX_PHOTOS} for each colour. Shoppers see the first one in lists.
      </p>
      {asked >= 0 && (
        <Overlay label="Remove photo" className="dlg" onClose={() => setRemoving("")}>
          <h2 className="h2">Remove this photo?</h2>
          <div className="ask-photo" style={{ background: colour.tile ?? "#F4F6FB" }}>
            <Pic src={photoSrc(images[asked])} alt={`${colour.name}, photo ${asked + 1}`} />
          </div>
          <p className="mut" style={{ margin: "14px 0 22px" }}>
            It’s deleted for good when you save the product.
            {asked === 0 && images.length > 1 && " The next photo becomes the main one."}
          </p>
          <div className="row wr">
            <button
              type="button"
              className="btn sec2"
              style={{ color: "#B3261E" }}
              onClick={() => {
                onChange(images.filter((p) => p.key !== removing));
                setRemoving("");
              }}
            >
              Remove photo
            </button>
            <button type="button" className="btn" onClick={() => setRemoving("")}>
              Keep it
            </button>
          </div>
        </Overlay>
      )}
    </>
  );
}
