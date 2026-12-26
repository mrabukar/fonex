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
function clock(time: string) {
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

/** Reads "2.0347, 45.3029", or the exact pin in a full Google Maps link. */
export function readPosition(text: string) {
  const found =
    text.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) ?? text.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
  return found ? { latitude: Number(found[1]), longitude: Number(found[2]) } : null;
}

export const mapLink = (latitude: number, longitude: number) =>
  `https://www.google.com/maps?q=${latitude},${longitude}`;
