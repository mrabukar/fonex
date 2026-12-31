export type Pixels = { data: Uint8ClampedArray; width: number; height: number };

/** How far apart two shades may be and still count as background, for strength 0 to 100. */
const tolerance = (strength: number) => 6 + strength * 0.9;
/** Beyond the tolerance, edges fade over this distance instead of being cut hard. */
const SOFT = 40;

function edgePixels({ width, height }: Pixels) {
  const edge: number[] = [];
  for (let x = 0; x < width; x++) edge.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) edge.push(y * width, y * width + width - 1);
  return edge;
}

/** "cut" is already transparent, "plain" is one colour all round, and "busy" can't be removed. */
export function backgroundOf(image: Pixels): { kind: "cut" | "plain" | "busy"; colour: number[] } {
  const { data } = image;
  const edge = edgePixels(image);
  const clear = edge.filter((i) => data[i * 4 + 3] < 128).length;
  if (clear > edge.length * 0.3) return { kind: "cut", colour: [] };
  // The middle value of each channel ignores a product that touches one side.
  const colour = [0, 1, 2].map((channel) => {
    const values = edge.map((i) => data[i * 4 + channel]).sort((a, b) => a - b);
    return values[values.length >> 1];
  });
  const close = edge.filter(
    (i) =>
      Math.hypot(
        data[i * 4] - colour[0],
        data[i * 4 + 1] - colour[1],
        data[i * 4 + 2] - colour[2],
      ) < 40,
  ).length;
  return { kind: close > edge.length * 0.7 ? "plain" : "busy", colour };
}

/**
 * Makes a plain background transparent, working inwards from the edges of the photo.
 * White parts inside the product stay, because the background never reaches them.
 */
export function removeBackground(image: Pixels, colour: number[], strength: number): Pixels {
  const { width, height } = image;
  const data = new Uint8ClampedArray(image.data);
  const limit = tolerance(strength);
  const distance = (i: number) =>
    Math.hypot(data[i * 4] - colour[0], data[i * 4 + 1] - colour[1], data[i * 4 + 2] - colour[2]);

  const gone = new Uint8Array(width * height);
  const queue: number[] = [];
  const visit = (i: number) => {
    if (gone[i] || distance(i) > limit) return;
    gone[i] = 1;
    queue.push(i);
  };
  edgePixels(image).forEach(visit);
  while (queue.length) {
    const i = queue.pop()!;
    const x = i % width;
    if (x > 0) visit(i - 1);
    if (x < width - 1) visit(i + 1);
    if (i >= width) visit(i - width);
    if (i < width * (height - 1)) visit(i + width);
  }

  // The two pixels next to the background are a mix of both. Fade them and take the background out.
  let rim = gone;
  for (let ring = 0; ring < 2; ring++) {
    const next = new Uint8Array(rim);
    for (let i = 0; i < rim.length; i++) {
      if (rim[i]) continue;
      const x = i % width;
      const touches =
        (x > 0 && rim[i - 1]) ||
        (x < width - 1 && rim[i + 1]) ||
        (i >= width && rim[i - width]) ||
        (i < width * (height - 1) && rim[i + width]);
      if (!touches) continue;
      next[i] = 1;
      const alpha = Math.min(1, Math.max(0, (distance(i) - limit * 0.5) / (limit * 0.5 + SOFT)));
      if (alpha === 1) continue;
      for (let c = 0; c < 3; c++)
        data[i * 4 + c] = alpha && (data[i * 4 + c] - (1 - alpha) * colour[c]) / alpha;
      data[i * 4 + 3] *= alpha;
    }
    rim = next;
  }
  for (let i = 0; i < gone.length; i++) if (gone[i]) data[i * 4 + 3] = 0;
  return { data, width, height };
}

/** The box around everything that can be seen, or null when nothing is left. */
export function visibleBox({ data, width, height }: Pixels) {
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3] > 24) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
  return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}
