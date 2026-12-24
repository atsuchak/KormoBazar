"use client";

import { authContent } from "@/data/authContent";
import { useLanguage } from "@/lib/language";

/** Shows the language you can switch to. */
export function LanguageSwitch() {
  const [lang, toggleLanguage] = useLanguage();

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      lang={lang === "bn" ? "en" : "bn"}
      className="-mr-3 flex h-11 items-center rounded-lg px-3 text-sm font-medium text-ink-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-emerald-700"
    >
      {authContent[lang].switchLanguage}
    </button>
  );
}
