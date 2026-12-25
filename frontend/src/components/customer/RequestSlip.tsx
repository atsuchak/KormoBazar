"use client";

import { TradeIcon } from "@/components/worker/icons";
import type { WorkCategory } from "@/lib/api";
import { categoryName, formatMoney, formatWhen } from "@/lib/format";
import { useLanguage } from "@/lib/language";

interface RequestSlipProps {
  title: string;
  category?: WorkCategory;
  /** Shown while no trade is chosen. */
  placeholder?: string;
  amount: number;
  place: string;
  startAt: string;
  endAt: string;
  note?: string | null;
}

/** The request as the worker sees it on the phone. */
export function RequestSlip({ title, category, placeholder, amount, place, startAt, endAt, note }: RequestSlipProps) {
  const [lang] = useLanguage();
  return (
    <section aria-label={title} className="rounded-2xl border border-ink/10 bg-white p-5">
      <p className="text-base leading-6 text-ink-soft">{title}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="flex items-center gap-2 text-lg font-medium leading-7">
          {category && <TradeIcon trade={category.icon} className="h-6 w-6 text-emerald-700" />}
          {category ? categoryName(category, lang) : <span className="text-ink-soft">{placeholder}</span>}
        </p>
        {amount > 0 && <p className="text-2xl font-semibold leading-8 tabular-nums">{formatMoney(amount, lang)}</p>}
      </div>
      <div className="mt-4 flex flex-col gap-2 border-t border-ink/8 pt-4 text-base leading-6 [overflow-wrap:anywhere]">
        <p>{formatWhen(startAt, endAt, lang)}</p>
        {place && <p>{place}</p>}
        {note && <p className="text-ink-soft">{note}</p>}
      </div>
    </section>
  );
}
