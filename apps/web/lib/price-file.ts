import type { AdminDeliveryRegion } from "@fonex/shared";
import { toDollars, toFee } from "./catalogue";

type District = AdminDeliveryRegion["districts"][number];

export type PriceFile = {
  /** Typed dollars by district ID, only where the file's price is new. */
  prices: Record<string, string>;
  /** Districts whose price in the file is already saved. */
  same: string[];
  /** What to fix, one sentence for each row. */
  problems: string[];
  /** Prices for regions that aren't open. */
  elsewhere: number;
};

export const priceColumns = ["Region", "District", "Price in dollars"];

export const priceRows = (regions: AdminDeliveryRegion[], priceOf: (d: District) => string) => [
  priceColumns,
  ...regions.flatMap((r) => r.districts.map((d) => [r.name, d.name, priceOf(d)])),
];

/** The same letters, whatever the capitals, spaces and apostrophes. */
const plain = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Splits a CSV file. Some computers put a semicolon or a tab between the columns. */
function readCsv(text: string, only?: string) {
  const first = text.split(/\r?\n|\r/).find((line) => line.trim()) ?? "";
  const separator = only ?? [";", "\t", ","].find((s) => first.includes(s)) ?? ",";
  const rows: string[][] = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const row = rows[rows.length - 1];
    if (quoted) {
      if (char !== '"') row[row.length - 1] += char;
      else if (text[i + 1] === '"') row[row.length - 1] += text[++i];
      else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === separator) row.push("");
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      rows.push([""]);
    } else row[row.length - 1] += char;
  }
  return rows.map((row) => row.map((cell) => cell.trim()));
}

/** "$3", "3.50" and "3,50" are prices. "3 dollars" and "1,000" are not clear enough. */
function readPrice(text: string) {
  const match = /^\$?\s*(\d{1,4})(?:[.,](\d{1,2}))?\s*\$?$/.exec(text);
  return match ? toFee(`${match[1]}.${match[2] ?? 0}`) : null;
}

/** How many letters must change to turn one name into the other. */
function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

function similar(name: string, districts: District[]) {
  const [best] = districts
    .map((d) => ({ name: d.name, off: distance(plain(name), plain(d.name)) }))
    .sort((a, b) => a.off - b.off);
  return best && best.off <= 2 ? ` Did you mean ${best.name}?` : "";
}

const howToExport =
  "In Numbers, choose File, Export To, CSV. In Excel, choose Save As, CSV. Then upload that file.";

/** Reads rows with a title above each column. Null when there's no district or price column. */
function readRows(rows: string[][], open: AdminDeliveryRegion[], all: AdminDeliveryRegion[]) {
  const top = rows.findIndex((row) => row.some(Boolean));
  const column = (word: string) =>
    (rows[top] ?? []).findIndex((cell) => cell.toLowerCase().includes(word));
  const [regionAt, districtAt, priceAt] = ["region", "district", "price"].map(column);
  if (districtAt < 0 || priceAt < 0) return null;

  const result: PriceFile = { prices: {}, same: [], problems: [], elsewhere: 0 };
  const seen = new Set<string>();
  let filled = false;
  rows.forEach((row, i) => {
    if (i <= top || !row.some(Boolean)) return;
    const [regionName, name, price] = [regionAt, districtAt, priceAt].map((at) => row[at] ?? "");
    const problem = (message: string) => result.problems.push(`Row ${i + 1}: ${message}`);

    if (!price) return;
    filled = true;
    let within = open;
    if (regionName) {
      const region = all.find((r) => plain(r.name) === plain(regionName));
      if (!region) return void problem(`there’s no region called “${regionName}”.`);
      if (!open.includes(region)) return void result.elsewhere++;
      within = [region];
    }
    if (!name) return void problem("the district’s name is missing.");
    const districts = within.flatMap((r) => r.districts);
    const matches = districts.filter((d) => plain(d.name) === plain(name));
    if (!matches.length)
      return void problem(`there’s no district called “${name}”.${similar(name, districts)}`);
    if (matches.length > 1)
      return void problem(`add the region, because ${name} is in more than one.`);
    const [district] = matches;
    if (seen.has(district.id))
      return void problem(`${district.name} is in the file twice. The first price is used.`);
    const fee = readPrice(price);
    if (fee === null)
      return void problem(`“${price}” isn’t a price for ${district.name}. Type a number, like 3.`);
    seen.add(district.id);
    if (fee === district.feeCents) result.same.push(district.id);
    else result.prices[district.id] = toDollars(fee);
  });
  return { ...result, filled };
}

/** Reads a filled-in price file. An empty price is left as it is. Throws a message for a file that can't be used. */
export async function readPriceFile(
  file: File,
  open: AdminDeliveryRegion[],
  all: AdminDeliveryRegion[],
): Promise<PriceFile> {
  if (file.size > 1_000_000) throw new Error("This file is too big to be a price file.");
  const text = (await file.text()).replace(/^\uFEFF/, "");
  if (text.startsWith("PK")) throw new Error(`This file isn’t a CSV file. ${howToExport}`);
  const result = readRows(readCsv(text), open, all);
  if (!result)
    throw new Error(
      "This isn’t a price file. Download one here, fill in the prices and upload it.",
    );
  // Numbers keeps what was typed in its own copy, so the downloaded file stays empty beside the exported one.
  if (!result.filled) {
    const changed = new Date(file.lastModified).toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
    throw new Error(
      `This ${file.name} has no prices in it. It was last changed on ${changed}. If you exported a newer one with the same name, choose that one. You can also copy the prices and paste them here.`,
    );
  }
  return result;
}

/** Reads cells copied from a spreadsheet. One column fills down from a district. With names, each price finds its own. */
export function readPastedPrices(
  text: string,
  from: District,
  open: AdminDeliveryRegion[],
  all: AdminDeliveryRegion[],
): PriceFile {
  const rows = readCsv(text.replace(/[\r\n]+$/, ""), "\t");
  const width = Math.max(...rows.map((row) => row.length));
  if (width > 1) {
    const titles = width === 2 ? priceColumns.slice(1) : priceColumns;
    const named = readRows(rows, open, all) ?? readRows([titles, ...rows], open, all);
    if (named) return named;
  }

  const result: PriceFile = { prices: {}, same: [], problems: [], elsewhere: 0 };
  const districts = open.flatMap((r) => r.districts);
  const cells = rows.map(([cell]) => cell);
  // The column's title may be copied with it.
  if (cells.length > 1 && cells[0].toLowerCase().includes("price")) cells.shift();
  const start = districts.indexOf(from);
  cells.forEach((cell, i) => {
    if (!cell) return;
    const district = districts[start + i];
    if (!district) return void result.problems.push(`“${cell}” is left out. The list has ended.`);
    const fee = readPrice(cell);
    if (fee === null)
      result.problems.push(`“${cell}” isn’t a price for ${district.name}. Type a number, like 3.`);
    else if (fee === district.feeCents) result.same.push(district.id);
    else result.prices[district.id] = toDollars(fee);
  });
  return result;
}
