"use client";

import { Icon, TradeIcon, tradeColor } from "@/components/worker/icons";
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

/** Kinds of work as tiles with pictures, in the colors of the map pins. */
export function KindFilter({ categories, value, onChange }: KindFilterProps) {
  const [lang] = useLanguage();
  const copy = customerContent[lang].home;
  const option =
    "flex h-22 cursor-pointer flex-col items-center justify-center gap-2 rounded-[10px] px-1 text-center text-sm font-medium leading-5 transition-colors hover:bg-ink/4 has-checked:bg-lagoon has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-emerald-700 [&:has(:checked)_span]:text-white!";
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{copy.kinds}</legend>
      <div className="relative grid grid-cols-3 gap-1 sm:grid-cols-5">
        <label className={option}>
          <input type="radio" name="kind" checked={value === null} onChange={() => onChange(null)} className="sr-only" />
          <Icon name="grid" />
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
            <span style={{ color: tradeColor(category.icon) }}>
              <TradeIcon trade={category.icon} className="h-6 w-6" />
            </span>
            {categoryName(category, lang)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
