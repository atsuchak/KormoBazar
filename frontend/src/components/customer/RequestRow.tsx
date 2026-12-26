"use client";

import Link from "next/link";
import { isWithAdmin } from "@/components/shared/AdminHelp";
import { caseContent } from "@/data/caseContent";
import { customerContent } from "@/data/customerContent";
import type { Language } from "@/data/landingContent";
import { isOngoing, type WorkRequest } from "@/lib/api";
import { categoryName, formatMoney, formatNumber, formatTime, isPast } from "@/lib/format";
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

/** Where a request stands, in a few words and their color. */
export function requestStatus({ status, endAt, completionBy, startedAt, help }: WorkRequest, lang: Language): { text: string; color: string } {
  const copy = customerContent[lang].status;
  const withAdmin = isWithAdmin(help);
  // Both need the customer to say whether the work is done.
  const asking = status === "CONFIRMED" && completionBy === "WORKER";
  const waiting = status === "CONFIRMED" && completionBy === "CUSTOMER";
  const over = status === "CONFIRMED" && isPast(endAt);
  return {
    text: withAdmin
      ? caseContent[lang].help.lookingShort
      : asking
        ? copy.submittedShort
        : waiting
          ? copy.waiting
          : over
            ? copy.over
            : status === "CONFIRMED" && startedAt
              ? copy.working
              : copy.short[status],
    color: withAdmin || asking || waiting || over ? "text-amber-800" : STATUS_COLOR[status],
  };
}

/** The day of a piece of work as a small calendar page. It leads every row of work. */
export function DayMark({ iso, quiet }: { iso: string; quiet?: boolean }) {
  const [lang] = useLanguage();
  const month = new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { month: "short" });
  const date = new Date(iso);
  return (
    <span
      className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl ${
        quiet ? "bg-ink/5 text-ink-soft" : "bg-lagoon-tint text-emerald-900"
      }`}
    >
      <span className="text-[22px] font-semibold leading-7 tabular-nums">{formatNumber(date.getDate(), lang)}</span>
      <span className="text-[13px] leading-4">{month.format(date)}</span>
    </span>
  );
}

/** "10 AM to 1 PM", for places that already show the day. */
export const formatHours = (startAt: string, endAt: string, lang: Language) =>
  `${formatTime(new Date(startAt), lang)} – ${formatTime(new Date(endAt), lang)}`;

/** One request in a list. */
export function RequestRow({ request }: { request: WorkRequest }) {
  const [lang] = useLanguage();
  const { id, category, worker, offerAmount, startAt, endAt } = request;
  const { text, color } = requestStatus(request, lang);
  return (
    <li>
      <Link
        href={`/requests/${id}`}
        className="flex items-center gap-4 px-4 py-4 transition-colors hover:bg-ink/3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
      >
        <DayMark iso={startAt} quiet={!isOngoing(request)} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-medium leading-6">
            {categoryName(category, lang)}
            {worker && <span className="font-normal text-ink-soft"> · {worker.fullName}</span>}
          </span>
          <span className="block text-sm leading-5 text-ink-soft">{formatHours(startAt, endAt, lang)}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-base font-medium leading-6 tabular-nums">{formatMoney(offerAmount, lang)}</span>
          <span className={`block text-sm leading-5 ${color}`}>{text}</span>
        </span>
      </Link>
    </li>
  );
}
