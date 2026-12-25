"use client";

import Link from "next/link";
import { TradeIcon } from "@/components/worker/icons";
import { isWithAdmin } from "@/components/shared/AdminHelp";
import { caseContent } from "@/data/caseContent";
import { customerContent } from "@/data/customerContent";
import type { WorkRequest } from "@/lib/api";
import { categoryName, formatMoney, formatWhen, isPast } from "@/lib/format";
import { useLanguage } from "@/lib/language";

const STATUS_COLOR: Record<WorkRequest["status"], string> = {
  OPEN: "text-amber-800",
  REQUESTED: "text-amber-800",
  HELD: "text-amber-800",
  AWAITING_PAYMENT: "text-amber-800",
  CONFIRMED: "text-emerald-800",
  COMPLETED: "text-ink-soft",
  DECLINED: "text-ink-soft",
  CANCELLED: "text-ink-soft",
  EXPIRED: "text-ink-soft",
};

/** One request in a list. */
export function RequestRow({ request }: { request: WorkRequest }) {
  const [lang] = useLanguage();
  const copy = customerContent[lang].status;
  const { id, status, category, worker, offerAmount, startAt, endAt, completionBy, startedAt, help } = request;
  const withAdmin = isWithAdmin(help);
  // Both need the customer to say whether the work is done.
  const asking = status === "CONFIRMED" && completionBy === "WORKER";
  const waiting = status === "CONFIRMED" && completionBy === "CUSTOMER";
  const over = status === "CONFIRMED" && isPast(endAt);
  return (
    <li>
      <Link
        href={`/requests/${id}`}
        className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-ink/3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
      >
        <TradeIcon trade={category.icon} className="h-6 w-6 text-ink-soft" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-medium leading-6">
            {categoryName(category, lang)}
            {worker && <span className="font-normal text-ink-soft"> · {worker.fullName}</span>}
          </span>
          <span className="block text-sm leading-5 text-ink-soft">{formatWhen(startAt, endAt, lang)}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-base font-medium leading-6 tabular-nums">{formatMoney(offerAmount, lang)}</span>
          <span className={`block text-sm leading-5 ${withAdmin || asking || waiting || over ? "text-amber-800" : STATUS_COLOR[status]}`}>
            {withAdmin ? caseContent[lang].help.lookingShort : asking ? copy.submittedShort : waiting ? copy.waiting : over ? copy.over : status === "CONFIRMED" && startedAt ? copy.working : copy.short[status]}
          </span>
        </span>
      </Link>
    </li>
  );
}
