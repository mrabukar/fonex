import { useEffect } from "react";

const EVERY = 30_000;

/** Loads now, and again every half minute, or `every` milliseconds, while someone is looking at the page. */
export function usePoll(load: () => void, every = EVERY) {
  useEffect(() => {
    const look = () => {
      if (document.visibilityState === "visible") load();
    };
    load();
    const timer = setInterval(look, every);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [load, every]);
}
