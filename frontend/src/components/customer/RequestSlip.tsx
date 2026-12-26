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
  /** Instead of the start and end. */
  when?: string;
  note?: string | null;
}

/** The request as the worker sees it on the phone. */
export function RequestSlip({ title, category, placeholder, amount, place, startAt, endAt, when, note }: RequestSlipProps) {
  const [lang] = useLanguage();
  return (
    <section aria-label={title} className="overflow-hidden rounded-2xl border border-ink/10 bg-white">
      <p className="bg-lagoon px-5 py-2.5 text-base font-medium leading-6 text-white">{title}</p>
      <div className="p-5">
        <p className="flex items-center gap-2 text-lg font-medium leading-7">
          {category && <TradeIcon trade={category.icon} className="h-6 w-6 text-emerald-700" />}
          {category ? categoryName(category, lang) : <span className="text-ink-soft">{placeholder}</span>}
        </p>
        {amount > 0 && <p className="mt-1 text-[36px] font-semibold leading-[1.25] tabular-nums">{formatMoney(amount, lang)}</p>}
        <div className="mt-4 divide-y divide-ink/10 border-t border-ink/10 text-base leading-6 [overflow-wrap:anywhere] *:py-3 *:last:pb-0">
          <p>{when ?? formatWhen(startAt, endAt, lang)}</p>
          {place && <p>{place}</p>}
          {note && <p className="text-ink-soft">{note}</p>}
        </div>
      </div>
    </section>
  );
}
