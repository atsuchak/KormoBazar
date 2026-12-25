"use client";

import Link from "next/link";
import { useState } from "react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { ReportButton } from "@/components/shared/ReportButton";
import { Icon, TradeIcon } from "@/components/worker/icons";
import { WorkCard } from "@/components/worker/WorkCard";
import { useWorker } from "@/components/worker/WorkerProvider";
import { workerContent } from "@/data/workerContent";
import { ApiError, applyToJob, type JobItem } from "@/lib/api";
import { formatDistance, formatMoment, formatMoney, formatNumber, formatWhen } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** What the customer wrote about the job, and the apply button. */
function JobDetails({ job }: { job: JobItem }) {
  const [lang] = useLanguage();
  const { jobs: copy, common, notices } = workerContent[lang];
  const { home } = useWorker();
  const [applied, setApplied] = useState(job.applied);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<"closed" | "failed" | null>(null);

  const apply = async () => {
    setApplying(true);
    setError(null);
    try {
      await applyToJob(job.id);
      setApplied(true);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? "closed" : "failed");
    } finally {
      setApplying(false);
    }
  };

  return (
    <>
      {job.workersNeeded > 1 && (
        <p className="text-base leading-6 text-ink-soft">
          {formatNumber(job.workersNeeded, lang)} {copy.workers}
        </p>
      )}
      {job.description && <p className="mt-2 line-clamp-3 text-base leading-6 break-words">{job.description}</p>}
      <div className="mt-4">
        {applied || job.applied ? (
          <Link
            href="/worker/applications"
            className="flex h-13 w-fit items-center gap-2 rounded-lg text-base font-medium text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            <Icon name="check" className="h-5 w-5" />
            {copy.applied}
            <Icon name="next" className="h-5 w-5" />
          </Link>
        ) : home && !home.ready ? (
          <Link href="/worker/profile" className={SECONDARY_BUTTON}>
            {common.fillProfile}
          </Link>
        ) : (
          <button type="button" disabled={applying} onClick={() => void apply()} className={PRIMARY_BUTTON}>
            {copy.apply}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-base text-red-700">
          {error === "closed" ? copy.closed : notices.failed}
        </p>
      )}
      <ReportButton target="JOB_POST" targetId={job.id} name={job.title} className="-mb-2 mt-1" />
    </>
  );
}

/** A customer's job post with the apply button. */
export function JobCard({ job }: { job: JobItem }) {
  return (
    <WorkCard
      title={job.title}
      category={job.category}
      amount={job.wage}
      area={job.area}
      distanceKm={job.distanceKm}
      startAt={job.startAt}
      endAt={job.endAt}
    >
      <JobDetails job={job} />
    </WorkCard>
  );
}

/** The same post in two short lines. A tap opens the rest. */
export function JobRow({ job }: { job: JobItem }) {
  const [lang] = useLanguage();
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700 [&::-webkit-details-marker]:hidden">
        <TradeIcon trade={job.category.icon} className="h-7 w-7 text-emerald-700" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-semibold leading-6">{job.title}</span>
          <span className="block truncate text-sm leading-5 text-ink-soft">
            {job.distanceKm !== null && `${formatDistance(job.distanceKm, lang)} · `}
            {formatMoment(job.startAt, lang)}
          </span>
        </span>
        <span className="text-lg font-semibold tabular-nums">{formatMoney(job.wage, lang)}</span>
        <Icon name="next" className="h-5 w-5 rotate-90 text-ink-soft transition-transform group-open:-rotate-90 motion-reduce:transition-none" />
      </summary>
      <div className="px-4 pb-4">
        <p className="text-base leading-6 text-ink-soft break-words">{job.area}</p>
        <p className="text-base leading-6 text-ink-soft">{formatWhen(job.startAt, job.endAt, lang)}</p>
        <JobDetails job={job} />
      </div>
    </details>
  );
}
