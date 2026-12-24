"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/worker/icons";
import type { Language } from "@/data/landingContent";
import { workerContent } from "@/data/workerContent";
import { useLanguage } from "@/lib/language";
import { useRingEnabled } from "@/lib/ring";

const LANGUAGES: { value: Language; label: string; font: string }[] = [
  { value: "bn", label: "বাংলা", font: "font-bangla-mode" },
  { value: "en", label: "English", font: "font-english-mode" },
];
export const MENU_ROW =
  "flex h-16 w-full items-center gap-4 text-lg transition-colors focus-visible:outline-2 focus-visible:outline-emerald-700";

export function LanguageChoice() {
  const [lang, toggleLanguage] = useLanguage();
  return (
    <fieldset>
      <legend className="mb-2 text-base text-ink-soft">{workerContent[lang].more.language}</legend>
      <div className="grid grid-cols-2 gap-3">
        {LANGUAGES.map(({ value, label, font }) => (
          <label
            key={value}
            lang={value}
            className={`flex h-20 cursor-pointer items-center justify-center rounded-xl border border-ink/20 bg-white text-2xl font-semibold transition-colors has-checked:border-emerald-700 has-checked:bg-emerald-100 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-emerald-700 ${font}`}
          >
            <input type="radio" name="language" checked={lang === value} onChange={toggleLanguage} className="sr-only" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SoundToggle({ label }: { label: string }) {
  const [enabled, setEnabled] = useRingEnabled();
  return (
    <label className={`${MENU_ROW} cursor-pointer`}>
      <Icon name="sound" />
      <span className="flex-1">{label}</span>
      <input
        type="checkbox"
        checked={enabled}
        onChange={(e) => setEnabled(e.target.checked)}
        className="h-6 w-6 accent-emerald-700"
      />
    </label>
  );
}

export function MenuLink({ href, icon, label, badge }: { href: string; icon: IconName; label: string; badge?: ReactNode }) {
  return (
    <Link href={href} className={MENU_ROW}>
      <Icon name={icon} />
      <span className="flex-1">{label}</span>
      {badge}
      <Icon name="next" className="h-5 w-5 text-ink-soft" />
    </Link>
  );
}
