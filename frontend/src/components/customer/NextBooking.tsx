"use client";

import Link from "next/link";
import { requestStatus } from "@/components/customer/RequestRow";
import { TradeIcon } from "@/components/worker/icons";
import { hasDeadline, type WorkRequest } from "@/lib/api";
import { categoryName, formatMoney, formatTime, formatWhen } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** The booking that comes first, led by its time. The others are RequestRows below it. */
export function NextBooking({ request }: { request: WorkRequest }) {
  const [lang] = useLanguage();
  const { id, status, category, worker, offerAmount, startAt, endAt } = request;
  const { text, color } = requestStatus(request, lang);
  return (
    <Link
      href={`/requests/${id}`}
      className="block overflow-hidden rounded-2xl border border-ink/10 bg-white transition-colors hover:border-ink/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
    >
      <span className={`block px-5 py-2.5 text-base font-medium leading-6 ${color} ${hasDeadline(status) ? "bg-amber-100" : "bg-lagoon-tint"}`}>
        {text}
      </span>
      <span className="block px-5 pb-5 pt-4">
        <span className="flex items-start justify-between gap-4">
          <span className="text-[32px] font-semibold leading-[1.25] tabular-nums">{formatTime(new Date(startAt), lang)}</span>
          <span className="shrink-0 pt-2 text-lg font-medium leading-7 tabular-nums">{formatMoney(offerAmount, lang)}</span>
        </span>
        <span className="block text-base leading-6 text-ink-soft">{formatWhen(startAt, endAt, lang)}</span>
        <span className="mt-4 flex items-center gap-3 border-t border-ink/10 pt-4 text-base font-medium leading-6">
          <TradeIcon trade={category.icon} className="h-6 w-6" />
          <span className="min-w-0 truncate">
            {categoryName(category, lang)}
            {worker && <span className="font-normal text-ink-soft"> · {worker.fullName}</span>}
          </span>
        </span>
      </span>
    </Link>
  );
}
