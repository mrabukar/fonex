import { useSyncExternalStore } from "react";

const PREFIX = "fonex-mock-1:";
const resets = new Set<() => void>();

export type Store<T> = {
  get: () => T;
  set: (next: T | ((current: T) => T)) => void;
  use: () => T;
};

/** A value shared by every screen and kept in this browser's localStorage. */
export function createStore<T>(key: string, initial: T): Store<T> {
  const storageKey = PREFIX + key;
  const listeners = new Set<() => void>();
  let value = initial;
  let loaded = false;

  function load() {
    loaded = true;
    try {
      const saved = window.localStorage.getItem(storageKey);
      value = saved ? (JSON.parse(saved) as T) : initial;
    } catch {
      value = initial;
    }
  }

  function get() {
    if (!loaded && typeof window !== "undefined") load();
    return value;
  }

  function emit() {
    listeners.forEach((listener) => listener());
  }

  function set(next: T | ((current: T) => T)) {
    value = typeof next === "function" ? (next as (current: T) => T)(get()) : next;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      // Storage is full or blocked: the change still shows until the page is reloaded.
    }
    emit();
  }

  function subscribe(listener: () => void) {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== storageKey && event.key !== null) return;
      load();
      listener();
    };
    listeners.add(listener);
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }

  resets.add(() => {
    window.localStorage.removeItem(storageKey);
    value = initial;
    emit();
  });

  return {
    get,
    set,
    use: () => useSyncExternalStore(subscribe, get, () => initial),
  };
}

/** Puts every store back to its sample records. */
export function resetMockData() {
  resets.forEach((reset) => reset());
}

const noop = () => () => {};

/** False on the server and during hydration, true afterwards. */
export function useHydrated() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
