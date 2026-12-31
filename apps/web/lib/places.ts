import { regions } from "./place-positions";

export type Place = {
  key: string;
  name: string;
  /** The region it's in. Empty for a region itself. */
  region: string;
  /** One point for a district. Every district of a region. */
  points: [latitude: number, longitude: number][];
  /** True when the district itself isn't on the map, so its whole region is shown. */
  unmapped: boolean;
};

/** Spellings people type that the rules below don't cover. */
const otherNames: Record<string, string> = {
  Baydhabo: "Baidoa",
  Burco: "Burao",
  Baraawe: "Brava",
  Ceerigaabo: "Erigavo",
  Marka: "Merca",
  Zeylac: "Zeila",
  Laascaanood: "Las Anod",
  Boosaaso: "Bosaso",
  Gaalkacyo: "Galkayo Galkacyo",
  Hargeysa: "Hargeisa",
  Beledweyne: "Beletweyne Belet Weyne",
  Kismaayo: "Kismayu",
  Buuloburte: "Bulo Burto",
  Xudur: "Hoddur",
  Xarardheere: "Haradhere",
  Heliwaa: "Huriwaa",
  "Warta Nabadda": "Wardhiigley",
  "Banaadir (Mogadishu)": "Muqdisho Benadir",
};

const points = (districts: (typeof regions)[number]["districts"]) =>
  districts.flatMap((d) => (d.at ? [d.at] : []));

const places: Place[] = [
  ...regions.map((r) => ({
    key: r.name,
    name: r.name,
    region: "",
    points: points(r.districts),
    unmapped: false,
  })),
  ...regions.flatMap((r) =>
    r.districts.map((d) => ({
      key: `${r.name}/${d.name}`,
      name: d.name,
      region: r.name,
      points: d.at ? [d.at] : points(r.districts),
      unmapped: !d.at,
    })),
  ),
];

/** Evens out common spellings, so Hamar finds Xamar, and Adado finds Cadaado. */
const fold = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z]/g, "")
    .replace(/x/g, "h")
    .replace(/c/g, "")
    .replace(/(.)\1+/g, "$1");

const spellings = (name: string) =>
  [name, ...(otherNames[name] ?? "").split(" ")].map(fold).filter(Boolean);

/** How well a name fits what was typed: 3 is the whole name, 2 its start, 1 a part, 0 not at all. */
export function placeMatch(name: string, text: string) {
  const query = fold(text);
  // Letters that are evened out, like a lone C, leave nothing to compare.
  if (!query) return name.toLowerCase().startsWith(text.trim().toLowerCase()) ? 2 : 0;
  const words = spellings(name);
  if (words.includes(query)) return 3;
  if (words.some((word) => word.startsWith(query))) return 2;
  return words.some((word) => word.includes(query)) ? 1 : 0;
}

const searchable = places.map((place) => ({
  place,
  name: fold(place.name),
  words: spellings(place.name).join(" "),
}));

/** Names that start with the text come first. Nothing typed gives the regions. */
export function findPlaces(text: string): Place[] {
  if (!text.trim()) return places.filter((p) => !p.region);
  const query = fold(text);
  if (!query) return [];
  return searchable
    .filter((s) => s.words.includes(query))
    .sort((a, b) => Number(b.name.startsWith(query)) - Number(a.name.startsWith(query)))
    .map((s) => s.place)
    .slice(0, 8);
}

/** The place with exactly this name, however it's spelled. Mogadishu is the whole region. */
export function placeNamed(name: string): Place | null {
  const query = fold(name);
  if (query.length < 3) return null;
  const found = searchable.find(
    (s) => s.name === query || s.words.split(" ").includes(query) || s.name.endsWith(query),
  );
  return found?.place ?? null;
}

/** Where a district is, however it's spelled. Null when it isn't on the map. */
export function pointOf(district: string, region: string) {
  const [name, within] = [fold(district), fold(region)];
  const found = searchable.find(
    (s) => s.name === name && !s.place.unmapped && fold(s.place.region) === within,
  );
  return found?.place.points[0] ?? null;
}
