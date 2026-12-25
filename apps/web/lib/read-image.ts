const allowed = ["image/jpeg", "image/png", "image/webp"];

/**
 * Turns a chosen photo into a small WebP data URL, so it can be kept in the browser.
 * Real uploads will go to the API instead.
 */
export async function readImage(file: File, longestSide = 900): Promise<string> {
  if (!allowed.includes(file.type)) throw new Error("Choose a JPG, PNG or WebP photo.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This photo can’t be opened. Try another one.");
  });
  const scale = Math.min(1, longestSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/webp", 0.82);
}
