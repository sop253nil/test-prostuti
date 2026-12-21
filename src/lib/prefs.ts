import { useSyncExternalStore } from "react";

/** Display choices kept on this device, like the theme: text size and the language of the settings pages. */
export type TextSize = "s" | "m" | "l";
export type Lang = "bn" | "en";

const SIZE_KEY = "prostuti-text-size";
const LANG_KEY = "prostuti-lang";
export const TEXT_SCALE: Record<TextSize, number> = { s: 0.92, m: 1, l: 1.1 };

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* The choice still applies to this visit. */
  }
  listeners.forEach((listener) => listener());
}

let sessionSize: TextSize | null = null;
let sessionLang: Lang | null = null;

const currentSize = (): TextSize => {
  if (sessionSize) return sessionSize;
  const stored = read(SIZE_KEY);
  return stored === "s" || stored === "l" ? stored : "m";
};
const currentLang = (): Lang => sessionLang ?? (read(LANG_KEY) === "en" ? "en" : "bn");

/** Applies the saved text size to the signed-in pages. */
export function applyTextSize() {
  document.documentElement.style.setProperty("--zs", String(TEXT_SCALE[currentSize()]));
}

export function setTextSize(size: TextSize) {
  sessionSize = size;
  write(SIZE_KEY, size);
  applyTextSize();
}

export function setLang(lang: Lang) {
  sessionLang = lang;
  write(LANG_KEY, lang);
}

export const useTextSize = () => useSyncExternalStore(subscribe, currentSize, (): TextSize => "m");
export const useLang = () => useSyncExternalStore(subscribe, currentLang, (): Lang => "bn");
