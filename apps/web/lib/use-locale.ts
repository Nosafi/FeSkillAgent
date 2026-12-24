import { useSyncExternalStore } from "react";
import type { Locale } from "./copy";

const listeners = new Set<() => void>();
const storageKey = "feqa.web.locale";

function getSnapshot(): Locale {
  const saved = window.localStorage.getItem(storageKey);
  return saved === "ru" ? "ru" : "en";
}

function getServerSnapshot(): Locale {
  return "en";
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLocale(): [Locale, (locale: Locale) => void] {
  const locale = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const update = (next: Locale) => {
    window.localStorage.setItem(storageKey, next);
    for (const listener of listeners) listener();
  };
  return [locale, update];
}
