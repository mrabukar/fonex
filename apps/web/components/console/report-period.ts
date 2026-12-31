const zone = "Africa/Mogadishu";
const DAY = 24 * 60 * 60 * 1000;

export type PeriodKind = "month" | "quarter" | "year" | "pick";
export type Range = { from: string; to: string };

/** Today in Mogadishu, as 2026-12-31. */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(new Date());

const iso = (year: number, month: number, day: number) =>
  new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
export const addDays = (day: string, days: number) =>
  new Date(Date.parse(day) + days * DAY).toISOString().slice(0, 10);

const monthsIn = { month: 1, quarter: 3, year: 12 };

/** The month, quarter or year that has this day, moved some steps. One that still runs ends today. */
export function periodOf(kind: keyof typeof monthsIn, day: string, step = 0): Range {
  const size = monthsIn[kind];
  const [y, m] = day.split("-").map(Number);
  const first = Math.floor((m - 1) / size) * size + step * size;
  const to = iso(y, first + size, 0);
  return { from: iso(y, first, 1), to: to > today() ? today() : to };
}

const say = (day: string, parts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...parts, timeZone: "UTC" }).format(new Date(day));

export const dayText = (day: string) =>
  say(day, { day: "numeric", month: "short", year: "numeric" });
export const shortDay = (day: string) => say(day, { day: "numeric", month: "short" });
export const shortMonth = (day: string) => say(day, { month: "short" });
export const monthText = (day: string) => say(day, { month: "long", year: "numeric" });

/** "November 2026", "October to December 2026", "2026" or "5 Nov to 11 Nov 2026". */
export function periodText({ from, to }: Range) {
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  if (!from.endsWith("-01") || !addDays(to, 1).endsWith("-01"))
    return from === to
      ? dayText(from)
      : `${(sameYear ? shortDay : dayText)(from)} to ${dayText(to)}`;
  if (from.slice(0, 7) === to.slice(0, 7)) return monthText(from);
  if (sameYear && from.slice(5) === "01-01" && to.slice(5) === "12-31") return from.slice(0, 4);
  return `${sameYear ? say(from, { month: "long" }) : monthText(from)} to ${monthText(to)}`;
}
