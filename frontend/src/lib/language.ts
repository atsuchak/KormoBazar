import { useEffect, useSyncExternalStore } from "react";
import type { Language } from "@/data/landingContent";

const STORAGE_KEY = "kormobazar_lang";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readLanguage(): Language {
  return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "bn";
}

/** Language choice that survives moving between pages. Bangla is the default. */
export function useLanguage(): [Language, () => void] {
  const lang = useSyncExternalStore<Language>(subscribe, readLanguage, () => "bn");

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const toggleLanguage = () => {
    localStorage.setItem(STORAGE_KEY, lang === "bn" ? "en" : "bn");
    listeners.forEach((listener) => listener());
  };

  return [lang, toggleLanguage];
}
