const allowed = ["image/jpeg", "image/png", "image/webp"];

/** Opens a photo the right way up. The errors it throws are written for the person choosing it. */
export async function openImage(file: Blob, longestSide: number): Promise<HTMLCanvasElement> {
  if (!allowed.includes(file.type)) throw new Error("Choose a JPG, PNG or WebP photo.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This photo can’t be opened. Try another one.");
  });
  const scale = Math.min(1, longestSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas
    .getContext("2d", { willReadFrequently: true })!
    .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}
