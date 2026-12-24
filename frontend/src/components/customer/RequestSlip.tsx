"use client";

import { Awning } from "@/components/customer/Awning";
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
    <section aria-label={title} className="overflow-hidden rounded-2xl border border-ink/10 bg-white">
      <div className="bg-[#006045]">
        <Awning stripes={13} color="#fbbf24" />
        <p className="py-3 text-center text-[15px] text-white">{title}</p>
      </div>
      <div className="p-5">
        <p className="flex items-center gap-2 text-lg font-medium leading-7">
          {category && <TradeIcon trade={category.name} className="h-6 w-6 text-emerald-700" />}
          {category ? categoryName(category, lang) : <span className="text-ink-soft">{placeholder}</span>}
        </p>
        <p className="mt-2 text-4xl font-semibold leading-12 tabular-nums">{formatMoney(amount, lang)}</p>
        <div className="mt-4 divide-y divide-ink/8 border-t border-ink/8 text-base leading-6 [overflow-wrap:anywhere]">
          {place && <p className="py-3">{place}</p>}
          <p className="py-3">{formatWhen(startAt, endAt, lang)}</p>
          {note && <p className="pt-3 text-ink-soft">{note}</p>}
        </div>
      </div>
    </section>
  );
}
