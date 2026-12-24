"use client";

import { CHOICE } from "@/components/auth/styles";
import { TradeIcon } from "@/components/worker/icons";
import { customerContent } from "@/data/customerContent";
import type { WorkCategory } from "@/lib/api";
import { categoryName } from "@/lib/format";
import { useLanguage } from "@/lib/language";

interface KindFilterProps {
  categories: WorkCategory[];
  /** Null means all kinds. */
  value: number | null;
  onChange: (id: number | null) => void;
}

/** One row of kinds of work with pictures, it scrolls sideways on phones. */
export function KindFilter({ categories, value, onChange }: KindFilterProps) {
  const [lang] = useLanguage();
  const copy = customerContent[lang].home;
  const option = `${CHOICE} flex h-12 shrink-0 items-center gap-2 whitespace-nowrap px-4 text-base`;
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{copy.kinds}</legend>
      <div className="relative -mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        <label className={option}>
          <input type="radio" name="kind" checked={value === null} onChange={() => onChange(null)} className="sr-only" />
          {copy.allWork}
        </label>
        {categories.map((category) => (
          <label key={category.id} className={option}>
            <input
              type="radio"
              name="kind"
              checked={value === category.id}
              onChange={() => onChange(category.id)}
              className="sr-only"
            />
            <TradeIcon trade={category.name} className="h-5 w-5 text-emerald-800" />
            {categoryName(category, lang)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
