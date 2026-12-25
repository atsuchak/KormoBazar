"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CHOICE, TEXT_LINK } from "@/components/auth/styles";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { WorkCard } from "@/components/worker/WorkCard";
import { LoadState, PageTitle } from "@/components/worker/WorkerShell";
import { workerContent } from "@/data/workerContent";
import { fetchWork, type JobApplication } from "@/lib/api";
import { formatNumber, isPast } from "@/lib/format";
import { useLanguage } from "@/lib/language";

const FILTERS = ["all", "PENDING", "ACCEPTED", "REJECTED"] as const;

/** Every job post this worker applied for, newest first. */
export default function WorkerApplicationsPage() {
  const [lang] = useLanguage();
  const { applications: copy, nav } = workerContent[lang];
  const { version } = useNotifications();
  const [items, setItems] = useState<JobApplication[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");

  const load = useCallback(() => {
    fetchWork()
      .then(({ applications }) => {
        setItems(applications);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);
  // A new notification can be the answer to an application.
  useEffect(() => load(), [load, version]);

  const matching = (key: (typeof FILTERS)[number]) =>
    items?.filter(({ status }) => key === "all" || status === key) ?? [];
  const shown = matching(filter);

  return (
    <>
      <PageTitle back="/worker/more">{copy.title}</PageTitle>
      {items && items.length > 0 && (
        <fieldset className="min-w-0">
          <legend className="sr-only">{copy.filter}</legend>
          <div className="flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none]">
            {FILTERS.map((key) => (
              <label key={key} className={`${CHOICE} flex h-12 shrink-0 items-center gap-2 whitespace-nowrap px-4 text-base`}>
                <input
                  type="radio"
                  name="status"
                  checked={filter === key}
                  onChange={() => setFilter(key)}
                  className="sr-only"
                />
                {copy[key]}
                <span className="text-ink-soft tabular-nums">{formatNumber(matching(key).length, lang)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {items && shown.length === 0 && (
        <p className="px-5 py-12 text-center text-lg">
          {items.length === 0 ? copy.empty : copy.emptyFilter}
          <Link href="/worker/jobs" className={`mt-3 block ${TEXT_LINK}`}>
            {nav.jobs}
          </Link>
        </p>
      )}
      <div className="flex flex-col gap-3 px-5 pb-6 pt-4">
        {shown.map((item) => (
          <WorkCard
            key={item.id}
            title={item.title}
            category={item.category}
            amount={item.wage}
            area={item.area}
            startAt={item.startAt}
            endAt={item.endAt}
          >
            <Answer item={item} />
          </WorkCard>
        ))}
      </div>
      {(!items || failed) && <LoadState failed={failed} onRetry={load} />}
    </>
  );
}

function Answer({ item }: { item: JobApplication }) {
  const [lang] = useLanguage();
  const copy = workerContent[lang].applications;
  if (item.status === "ACCEPTED") {
    return (
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 border-t border-ink/10 pt-1">
        <p className="text-base font-medium text-emerald-800">{copy.acceptedNote}</p>
        <Link href="/worker/history" className={`flex h-12 items-center text-base ${TEXT_LINK}`}>
          {copy.seeWork}
        </Link>
      </div>
    );
  }
  const text =
    item.status === "REJECTED" ? copy.rejectedNote : isPast(item.startAt) ? copy.overNote : copy.pendingNote;
  return <p className="mt-3 border-t border-ink/10 pt-3 text-base text-ink-soft">{text}</p>;
}
