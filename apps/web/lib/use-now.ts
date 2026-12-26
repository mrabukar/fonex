import { useSyncExternalStore } from "react";

const MINUTE = 60_000;

const everyMinute = (tick: () => void) => {
  const timer = setInterval(tick, MINUTE / 2);
  return () => clearInterval(timer);
};
/** The current minute, or null on the server, which can't know when the page will be read. */
export function useNow() {
  const minute = useSyncExternalStore(
    everyMinute,
    () => Math.floor(Date.now() / MINUTE),
    () => null,
  );
  return minute === null ? null : new Date(minute * MINUTE);
}
