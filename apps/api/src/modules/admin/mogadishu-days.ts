export const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;

/** Mogadishu is three hours ahead of UTC all year. */
export const mogadishuDay = (at: Date) =>
  new Date(at.getTime() + 3 * HOUR).toISOString().slice(0, 10);
export const startOf = (day: string) => new Date(`${day}T00:00:00+03:00`);
export const addDays = (day: string, days: number) =>
  new Date(Date.parse(day) + days * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY);
