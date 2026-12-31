import type { AdminBranch } from "@fonex/shared";

/** The Somali week, in order. 0 is Sunday and 6 is Saturday. */
export const week = [
  { day: 6, short: "Sat", name: "Saturday" },
  { day: 0, short: "Sun", name: "Sunday" },
  { day: 1, short: "Mon", name: "Monday" },
  { day: 2, short: "Tue", name: "Tuesday" },
  { day: 3, short: "Wed", name: "Wednesday" },
  { day: 4, short: "Thu", name: "Thursday" },
  { day: 5, short: "Fri", name: "Friday" },
];

/** "08:30" as "8:30 am". */
export function clock(time: string) {
  const [hours, minutes] = time.split(":");
  const hour = Number(hours);
  return `${hour % 12 || 12}${minutes === "00" ? "" : `:${minutes}`} ${hour < 12 ? "am" : "pm"}`;
}

/** "Sat to Thu, 8 am to 9 pm", or null when the hours aren't complete. */
export function hoursText(branch: Pick<AdminBranch, "openDays" | "opensAt" | "closesAt">) {
  const { openDays, opensAt, closesAt } = branch;
  if (!openDays.length || !opensAt || !closesAt) return null;
  const runs: string[][] = [];
  week.forEach(({ day, short }, i) => {
    if (!openDays.includes(day)) return;
    if (i > 0 && openDays.includes(week[i - 1].day)) runs[runs.length - 1].push(short);
    else runs.push([short]);
  });
  const days =
    openDays.length === 7
      ? "Every day"
      : runs
          .map((run) => (run.length > 2 ? `${run[0]} to ${run[run.length - 1]}` : run.join(", ")))
          .join(", ");
  return `${days}, ${clock(opensAt)} to ${clock(closesAt)}`;
}

/** Somalia is three hours ahead of UTC all year, so the UTC parts of this are the time there. */
export const inSomalia = (now: Date) => new Date(now.getTime() + 3 * 3_600_000);

/** "Open now, until 9 pm" or "Closed now, opens Saturday at 8 am". Hours are Mogadishu time. */
export function openText(
  { openDays, opensAt, closesAt }: Pick<AdminBranch, "openDays" | "opensAt" | "closesAt">,
  now: Date,
) {
  if (!openDays.length || !opensAt || !closesAt) return null;
  const there = inSomalia(now);
  const today = there.getUTCDay();
  const time = there.toISOString().slice(11, 16);
  if (openDays.includes(today) && time >= opensAt && time < closesAt)
    return { open: true, text: `Open now, until ${clock(closesAt)}` };
  const wait = [0, 1, 2, 3, 4, 5, 6, 7].find(
    (days) => openDays.includes((today + days) % 7) && (days > 0 || time < opensAt),
  )!;
  const name = week.find(({ day }) => day === (today + wait) % 7)!.name;
  const when = wait === 0 ? "" : wait === 1 ? " tomorrow" : ` ${name}`;
  return { open: false, text: `Closed now, opens${when} at ${clock(opensAt)}` };
}

/** Reads "2.0347, 45.3029", or the exact pin in a full Google Maps link. */
export function readPosition(text: string) {
  const found =
    text.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) ?? text.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
  return found ? { latitude: Number(found[1]), longitude: Number(found[2]) } : null;
}

export const mapLink = (latitude: number, longitude: number) =>
  `https://www.google.com/maps?q=${latitude},${longitude}`;

export const directionsLink = (latitude: number, longitude: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;

/** A straight line over the ground. The road is longer. */
export function kmBetween([lat1, lng1]: [number, number], [lat2, lng2]: [number, number]) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 12_742 * Math.asin(Math.sqrt(h));
}

/** The name is empty for the shopper's own location. */
export function awayText(km: number, name = "") {
  const where = name ? `from ${name}` : "from you";
  if (km < 1) return `Less than 1 km ${where}`;
  return `About ${km < 100 ? Math.round(km) : Math.round(km / 10) * 10} km ${where}`;
}

/** A WhatsApp chat with a branch. Its number always has the country code. */
export const whatsAppLink = (number: string, message: string) =>
  `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
