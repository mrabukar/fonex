"use client";

import { useEffect, useRef, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { toast } from "sonner";
import { Overlay } from "@/components/fx/overlay";
import { cropPhoto, cutOut, fitSquare, pixelsOf, toBlob } from "@/lib/prepare-photo";
import { openImage } from "@/lib/read-image";
import { backgroundOf } from "@/lib/remove-background";

const START_STRENGTH = 20;
/** Fewer pixels than this look soft on a product page. */
const SHARP = 600;
/** The shape of a photo of a place. */
const SCENE = 4 / 3;

/** Prepares photos one after another: takes the background away, crops, and makes them one size. */
export function PhotoStudio({
  photos,
  tile,
  scene = false,
  shape = SCENE,
  onUse,
  onClose,
}: {
  photos: Blob[];
  tile: string | null;
  /** For a place instead of a product: a wide photo that keeps its background. */
  scene?: boolean;
  /** Width divided by height, for a photo of a place. */
  shape?: number;
  onUse: (photo: Blob) => void;
  onClose: () => void;
}) {
  const [at, setAt] = useState(0);
  const next = () => (at + 1 < photos.length ? setAt(at + 1) : onClose());
  const title = photos.length > 1 ? `Photo ${at + 1} of ${photos.length}` : "Prepare the photo";

  return (
    <Overlay label={title} className="dlg" onClose={onClose}>
      <div className="studio">
        <h2 className="h2">{title}</h2>
        <Photo
          key={at}
          file={photos[at]}
          tile={tile ?? "#F4F6FB"}
          scene={scene}
          shape={shape}
          onUse={(photo) => {
            onUse(photo);
            next();
          }}
          onSkip={next}
          skipLabel={photos.length > 1 ? "Skip this one" : "Cancel"}
        />
      </div>
    </Overlay>
  );
}

type Opened = {
  canvas: HTMLCanvasElement;
  pixels: ImageData;
  background: ReturnType<typeof backgroundOf>;
};
type View = { canvas: HTMLCanvasElement; url: string; cut: boolean };

function Photo({
  file,
  tile,
  scene,
  shape,
  onUse,
  onSkip,
  skipLabel,
}: {
  file: Blob;
  tile: string;
  scene: boolean;
  shape: number;
  onUse: (photo: Blob) => void;
  onSkip: () => void;
  skipLabel: string;
}) {
  const [opened, setOpened] = useState<Opened | null>(null);
  const [remove, setRemove] = useState(true);
  const [strength, setStrength] = useState(START_STRENGTH);
  const [view, setView] = useState<View | null>(null);
  const [empty, setEmpty] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [saving, setSaving] = useState(false);
  const aspect = scene ? shape : 1;
  const skip = useRef(onSkip);

  useEffect(() => {
    skip.current = onSkip;
  }, [onSkip]);

  useEffect(() => {
    let left = false;
    openImage(file, 1600).then(
      (canvas) => {
        if (left) return;
        const pixels = pixelsOf(canvas);
        setOpened({
          canvas,
          pixels,
          background: scene ? { kind: "busy", colour: [] } : backgroundOf(pixels),
        });
      },
      (err: Error) => {
        if (left) return;
        toast.error(file instanceof File ? `${file.name}: ${err.message}` : err.message);
        skip.current();
      },
    );
    return () => {
      left = true;
    };
  }, [file, scene]);

  // Waits for the slider to rest before working the photo out again.
  useEffect(() => {
    if (!opened) return;
    let left = false;
    const { canvas, pixels, background } = opened;
    const timer = setTimeout(async () => {
      const cut = background.kind === "cut" || (background.kind === "plain" && remove);
      const colour = background.kind === "plain" ? background.colour : null;
      const whole = colour ? fitSquare(canvas, colour) : canvas;
      const result = cut ? cutOut(pixels, colour, strength) : whole;
      if (!result) return setEmpty(true);
      const url = URL.createObjectURL(await toBlob(result, "image/png"));
      if (left) return URL.revokeObjectURL(url);
      setEmpty(false);
      setView({ canvas: result, url, cut });
    }, 100);
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [opened, remove, strength]);

  useEffect(() => {
    if (view) return () => URL.revokeObjectURL(view.url);
  }, [view]);

  function use() {
    if (!view || !area || saving) return;
    setSaving(true);
    cropPhoto(view.canvas, area, view.cut, aspect).then(onUse, (err: Error) => {
      toast.error(err.message);
      setSaving(false);
    });
  }

  const kind = opened?.background.kind;
  return (
    <>
      <div
        className={scene ? "stage scene" : "stage"}
        style={{ background: tile, ...(scene && { aspectRatio: aspect }) }}
      >
        {view ? (
          <Cropper
            image={view.url}
            crop={crop}
            zoom={zoom}
            aspect={aspect}
            objectFit="cover"
            minZoom={view.cut ? 0.5 : 1}
            maxZoom={3}
            restrictPosition={!view.cut}
            showGrid={false}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, pixels) => setArea(pixels)}
            style={{ mediaStyle: { maxWidth: "none" }, cropAreaStyle: { border: 0 } }}
          />
        ) : (
          <p className="mut" role="status">
            {empty ? "Nothing to show" : "Opening the photo…"}
          </p>
        )}
      </div>
      <p className="hint">Drag to move it. Everything inside the frame is kept.</p>

      <label className="slide">
        <span>Zoom</span>
        <input
          type="range"
          min={view?.cut ? 0.5 : 1}
          max={3}
          step={0.05}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
        />
      </label>

      {kind === "plain" && (
        <div className="row between">
          <b>Remove the background</b>
          <button
            type="button"
            className={remove ? "tgl on" : "tgl"}
            role="switch"
            aria-checked={remove}
            aria-label="Remove the background"
            onClick={() => {
              setRemove(!remove);
              setCrop({ x: 0, y: 0 });
              setZoom(1);
            }}
          />
        </div>
      )}
      {kind === "plain" && remove && (
        <label className="slide">
          <span>Strength</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={strength}
            onChange={(e) => setStrength(Number(e.target.value))}
          />
        </label>
      )}
      <p className={empty ? "hint e" : "hint"} role="status">
        {empty
          ? "Nothing would be left. Lower the strength."
          : kind === "busy" && !scene
            ? "This background isn’t one plain colour, so it can’t be removed. Shoppers will see it as a box."
            : kind === "plain" && !remove
              ? "Shoppers will see the background as a box."
              : kind === "plain"
                ? "Lower the strength if part of the product disappears."
                : ""}
      </p>
      {area && area.width < SHARP && (
        <p className="hint">
          This photo is small, so it may look blurry. Use a bigger one if you can.
        </p>
      )}

      <div className="row wr">
        <button
          type="button"
          className="btn pri"
          disabled={!view || !area || empty || saving}
          onClick={use}
        >
          {saving ? "Saving…" : "Use photo"}
        </button>
        <button type="button" className="btn" onClick={onSkip}>
          {skipLabel}
        </button>
      </div>
    </>
  );
}
