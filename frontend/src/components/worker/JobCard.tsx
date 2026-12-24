"use client";

import Link from "next/link";
import { useState } from "react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { Icon } from "@/components/worker/icons";
import { WorkCard } from "@/components/worker/WorkCard";
import { useWorker } from "@/components/worker/WorkerProvider";
import { workerContent } from "@/data/workerContent";
import { ApiError, applyToJob, type JobItem } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** A customer's job post with the apply button. */
export function JobCard({ job }: { job: JobItem }) {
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
    <WorkCard
      title={job.title}
      category={job.category}
      amount={job.wage}
      area={job.area}
      distanceKm={job.distanceKm}
      startAt={job.startAt}
      endAt={job.endAt}
    >
      {job.workersNeeded > 1 && (
        <p className="text-base leading-6 text-ink-soft">
          {formatNumber(job.workersNeeded, lang)} {copy.workers}
        </p>
      )}
      {job.description && <p className="mt-2 line-clamp-3 text-base leading-6 break-words">{job.description}</p>}
      <div className="mt-4">
        {applied || job.applied ? (
          <p className="flex h-13 items-center gap-2 text-base font-medium text-emerald-800">
            <Icon name="check" className="h-5 w-5" />
            {copy.applied}
          </p>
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
    </WorkCard>
  );
}
