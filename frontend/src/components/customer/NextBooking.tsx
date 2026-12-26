"use client";

import Link from "next/link";
import { requestStatus } from "@/components/customer/RequestRow";
import { TradeIcon } from "@/components/worker/icons";
import { hasDeadline, type WorkRequest } from "@/lib/api";
import { categoryName, formatMoment, formatMoney } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** A booking as a small card led by its start: the first one in My work, all of them on home. */
export function NextBooking({ request }: { request: WorkRequest }) {
  const [lang] = useLanguage();
  const { id, status, category, worker, offerAmount, startAt } = request;
  const { text, color } = requestStatus(request, lang);
  return (
    <Link
      href={`/requests/${id}`}
      className="block overflow-hidden rounded-2xl border border-ink/10 bg-white transition-colors hover:border-ink/30 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
    >
      <span
        className={`flex items-center justify-between gap-3 px-4 py-1.5 text-sm font-medium leading-5 ${color} ${hasDeadline(status) ? "bg-amber-100" : "bg-lagoon-tint"}`}
      >
        <span className="truncate">{text}</span>
        <span className="shrink-0 text-base font-semibold leading-6 tabular-nums text-ink">{formatMoney(offerAmount, lang)}</span>
      </span>
      <span className="block px-4 pb-3 pt-2.5">
        <span className="block truncate text-[22px] font-semibold leading-8 tabular-nums">{formatMoment(startAt, lang)}</span>
        <span className="mt-1 flex items-center gap-2 text-base font-medium leading-6">
          <TradeIcon trade={category.icon} className="h-5 w-5" />
          <span className="min-w-0 truncate">
            {categoryName(category, lang)}
            {worker && <span className="font-normal text-ink-soft"> · {worker.fullName}</span>}
          </span>
        </span>
      </span>
    </Link>
  );
}
