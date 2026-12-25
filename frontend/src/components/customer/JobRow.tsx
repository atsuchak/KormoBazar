"use client";

import Link from "next/link";
import { TradeIcon } from "@/components/worker/icons";
import { customerContent } from "@/data/customerContent";
import type { Language } from "@/data/landingContent";
import type { JobPost } from "@/lib/api";
import { formatNumber, formatWhen, isPast } from "@/lib/format";
import { useLanguage } from "@/lib/language";

export function jobStatus(status: JobPost["status"], lang: Language): string {
  const copy = customerContent[lang].jobs;
  return {
    OPEN: copy.open,
    PARTIALLY_FILLED: copy.open,
    FILLED: copy.filled,
    UNFILLED: copy.unfilled,
    CANCELLED: copy.cancelled,
    EXPIRED: copy.expired,
  }[status];
}

/** Still takes applications, waits for a new time, or everyone is found and the work is not over. */
export function isOngoingJob({ status, endAt }: JobPost): boolean {
  return status === "OPEN" || status === "PARTIALLY_FILLED" || status === "UNFILLED" || (status === "FILLED" && !isPast(endAt));
}

/** One job post in a list. New applications stand out. */
export function JobRow({ job }: { job: JobPost }) {
  const [lang] = useLanguage();
  const copy = customerContent[lang].jobs;
  const active = job.status === "OPEN" || job.status === "PARTIALLY_FILLED";
  return (
    <li>
      <Link
        href={`/jobs/${job.id}`}
        className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-ink/3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
      >
        <TradeIcon trade={job.category.icon} className="h-6 w-6 text-ink-soft" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-medium leading-6">{job.title}</span>
          <span className="block text-sm leading-5 text-ink-soft">{formatWhen(job.startAt, job.endAt, lang)}</span>
          {active && job.pendingApplications > 0 && (
            <span className="block text-sm leading-5 text-amber-800">
              {copy.waiting(formatNumber(job.pendingApplications, lang))}
            </span>
          )}
        </span>
        <span className={`max-w-32 shrink-0 text-right text-sm leading-5 ${job.status === "UNFILLED" ? "text-amber-800" : "text-ink-soft"}`}>
          {active
            ? copy.left(formatNumber(job.workersLeft, lang), formatNumber(job.workersNeeded, lang))
            : jobStatus(job.status, lang)}
        </span>
      </Link>
    </li>
  );
}
