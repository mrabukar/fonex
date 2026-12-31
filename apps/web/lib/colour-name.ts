/** Everyday names for the colours phones and accessories come in. */
const names: Record<string, string> = {
  Black: "#111111",
  Graphite: "#3B3C40",
  Grey: "#808080",
  Silver: "#C4C6CA",
  "Light grey": "#E6E7E9",
  White: "#FAFAFA",
  Cream: "#F3E9D2",
  Beige: "#D9C3A0",
  Gold: "#D4AF37",
  "Rose gold": "#C98A86",
  Bronze: "#A9743A",
  Brown: "#6B4226",
  Maroon: "#6E1423",
  Red: "#D0202E",
  Coral: "#FF7F61",
  Orange: "#F0681E",
  Yellow: "#F7D21E",
  Lime: "#A4D233",
  Green: "#1E9E4A",
  "Dark green": "#1F4A33",
  Olive: "#6B7030",
  Mint: "#A8E0C8",
  Teal: "#148080",
  Turquoise: "#35C9C4",
  "Sky blue": "#8CC4EE",
  "Light blue": "#BBD6EC",
  Blue: "#1F5FD6",
  Navy: "#1F2450",
  Purple: "#6A2FA0",
  Lavender: "#C3B1E1",
  Magenta: "#C2188B",
  Pink: "#F29CB7",
  "Light pink": "#F8D3DC",
};

/** Oklab, where the distance between two colours is close to how different they look. */
function lab(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const known = Object.entries(names).map(([name, hex]) => ({ name, at: lab(hex) }));

/** The closest name for "#262A5C", with a number when the product already uses it: "Navy 2". */
export function colourName(hex: string, taken: string[]) {
  const at = lab(hex);
  const distance = (c: number[]) => Math.hypot(c[0] - at[0], c[1] - at[1], c[2] - at[2]);
  const { name } = known.reduce((a, b) => (distance(b.at) < distance(a.at) ? b : a));
  let next = name;
  for (let n = 2; taken.includes(next); n++) next = `${name} ${n}`;
  return next;
}
