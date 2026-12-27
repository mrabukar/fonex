import { useEffect } from "react";

const EVERY = 30_000;

/** Loads now, and again every half minute while someone is looking at the page. */
export function usePoll(load: () => void) {
  useEffect(() => {
    const look = () => {
      if (document.visibilityState === "visible") load();
    };
    load();
    const timer = setInterval(look, EVERY);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [load]);
}
