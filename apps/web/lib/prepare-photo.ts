import { removeBackground, visibleBox } from "./remove-background";

/** Every photo in the shop is a square of this many pixels. */
export const PHOTO_SIZE = 1200;
/** How much of the square a product fills, so they all look the same size. */
const FILL = 0.94;

const newCanvas = (width: number, height: number) =>
  Object.assign(document.createElement("canvas"), { width, height });

export const pixelsOf = (canvas: HTMLCanvasElement) =>
  canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);

/**
 * The product on its own, in the middle of a transparent square. Null when nothing is left.
 * Leave out the background colour for a photo that is already cut out.
 */
export function cutOut(photo: ImageData, background: number[] | null, strength: number) {
  const pixels = background ? removeBackground(photo, background, strength) : photo;
  const box = visibleBox(pixels);
  if (!box) return null;
  const whole = newCanvas(photo.width, photo.height);
  const image = new ImageData(photo.width, photo.height);
  image.data.set(pixels.data);
  whole.getContext("2d")!.putImageData(image, 0, 0);
  const side = Math.ceil(Math.max(box.width, box.height) / FILL);
  const square = newCanvas(side, side);
  square
    .getContext("2d")!
    .drawImage(whole, (side - box.width) / 2 - box.x, (side - box.height) / 2 - box.y);
  return square;
}

/** The whole photo in a square, with the empty sides in its own background colour. */
export function fitSquare(photo: HTMLCanvasElement, [red, green, blue]: number[]) {
  const side = Math.max(photo.width, photo.height);
  const square = newCanvas(side, side);
  const context = square.getContext("2d")!;
  context.fillStyle = `rgb(${red} ${green} ${blue})`;
  context.fillRect(0, 0, side, side);
  context.drawImage(photo, (side - photo.width) / 2, (side - photo.height) / 2);
  return square;
}

export function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("This photo can’t be saved. Try again."))),
      type,
      quality,
    ),
  );
}

/** The chosen part of the photo, always at the same size. A square, unless told another shape. */
export async function cropPhoto(
  photo: HTMLCanvasElement,
  area: { x: number; y: number; width: number },
  transparent: boolean,
  aspect = 1,
): Promise<Blob> {
  const canvas = newCanvas(PHOTO_SIZE, Math.round(PHOTO_SIZE / aspect));
  const context = canvas.getContext("2d")!;
  const scale = PHOTO_SIZE / area.width;
  context.imageSmoothingQuality = "high";
  context.drawImage(
    photo,
    -area.x * scale,
    -area.y * scale,
    photo.width * scale,
    photo.height * scale,
  );
  const blob = await toBlob(canvas, "image/webp", 0.85);
  // Safari can't write WebP and gives a PNG instead, which is far too big for a full photo.
  return blob.type === "image/webp" || transparent ? blob : toBlob(canvas, "image/jpeg", 0.85);
}
