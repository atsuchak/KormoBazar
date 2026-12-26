"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { Avatar } from "@/components/customer/Avatar";
import { ReportButton } from "@/components/shared/ReportButton";
import { Icon, TradeIcon } from "@/components/worker/icons";
import { useWorker } from "@/components/worker/WorkerProvider";
import { workerContent } from "@/data/workerContent";
import { ApiError, applyToJob, type JobItem } from "@/lib/api";
import { categoryName, formatDistance, formatMoment, formatMoney, formatNumber, formatWhen } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** Only the photo, the name of the customer comes with the booking. */
export function CustomerPhoto({ src }: { src: string | null }) {
  return src ? (
    <Avatar name="" src={src} className="h-12 w-12" />
  ) : (
    <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-face text-on-face">
      <Icon name="profile" className="h-6 w-6" />
    </span>
  );
}

interface ApplyProps {
  job: JobItem;
  applied: boolean;
  onApplied: () => void;
}

export function ApplyButton({ jobId, again = false, onApplied }: { jobId: number; again?: boolean; onApplied: () => void }) {
  const [lang] = useLanguage();
  const { jobs: copy, common, notices } = workerContent[lang];
  const { home } = useWorker();
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<"closed" | "failed" | null>(null);

  const apply = async () => {
    setApplying(true);
    setError(null);
    try {
      await applyToJob(jobId);
      onApplied();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? "closed" : "failed");
    } finally {
      setApplying(false);
    }
  };

  return (
    <>
      {home && !home.ready ? (
        <Link href="/worker/profile" className={SECONDARY_BUTTON}>
          {common.fillProfile}
        </Link>
      ) : (
        <button type="button" disabled={applying} onClick={() => void apply()} className={PRIMARY_BUTTON}>
          {again ? copy.applyAgain : copy.apply}
        </button>
      )}
      {error && (
        <p role="alert" className="mt-3 text-base text-red-700">
          {error === "closed" ? copy.closed : notices.failed}
        </p>
      )}
    </>
  );
}

/** What the customer wrote about the job, and the apply button. Only who applied can report it. */
function JobDetails({ job, applied, onApplied }: ApplyProps) {
  const [lang] = useLanguage();
  const copy = workerContent[lang].jobs;
  return (
    <>
      {job.workersNeeded > 1 && (
        <p className="text-base leading-6 text-ink-soft">
          {formatNumber(job.workersNeeded, lang)} {copy.workers}
        </p>
      )}
      {job.description && <p className="mt-2 line-clamp-3 text-base leading-6 break-words">{job.description}</p>}
      {applied ? (
        <div className="-mb-3 mt-2 flex items-center justify-between gap-4">
          <Link
            href="/worker/applications"
            className="flex h-12 items-center gap-1.5 rounded-lg text-base font-medium text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            <Icon name="check" className="h-5 w-5" />
            {copy.applied}
            <Icon name="next" className="h-5 w-5" />
          </Link>
          <ReportButton target="JOB_POST" targetId={job.id} name={job.title} />
        </div>
      ) : (
        <div className="mt-4">
          <ApplyButton jobId={job.id} again={job.withdrawn} onApplied={onApplied} />
        </div>
      )}
    </>
  );
}

/** A job post in a list: what and when on the left, pay on the right. A tap opens the details and the apply button in place. */
export function JobRow({ job, startsOpen = false, applied, onApplied }: ApplyProps & { startsOpen?: boolean }) {
  const [lang] = useLanguage();
  const [open, setOpen] = useState(startsOpen);
  const id = useId();
  const kind = categoryName(job.category, lang);
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 rounded-lg py-3 text-left transition-colors hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
      >
        <CustomerPhoto src={job.customerImageUrl} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className={`min-w-0 text-base font-semibold leading-7 ${open ? "break-words" : "truncate"}`}>{job.title}</span>
            <span className="shrink-0 text-xl font-semibold leading-7 tabular-nums">{formatMoney(job.wage, lang)}</span>
          </span>
          <span className="flex flex-wrap justify-between gap-x-1.5 text-sm leading-5 text-ink-soft">
            {formatMoment(job.startAt, lang)}
            {applied && !open ? (
              <span className="flex items-center gap-0.5 font-medium text-emerald-800">
                <Icon name="check" className="h-4 w-4" />
                {workerContent[lang].jobs.applied}
              </span>
            ) : (
              job.distanceKm !== null && <span>{formatDistance(job.distanceKm, lang)}</span>
            )}
          </span>
        </span>
        <Icon name="next" className={`h-5 w-5 shrink-0 text-ink-soft transition-transform duration-150 ${open ? "-rotate-90" : "rotate-90"}`} />
      </button>
      {open && (
        <div id={id} className="pb-4">
          {kind !== job.title && (
            <p className="flex items-center gap-2 text-base font-medium leading-6">
              <TradeIcon trade={job.category.icon} className="h-5 w-5 text-lagoon-deep" />
              {kind}
            </p>
          )}
          <p className="text-base leading-6 break-words">{job.area}</p>
          <p className="text-base leading-6 text-ink-soft">{formatWhen(job.startAt, job.endAt, lang)}</p>
          <JobDetails job={job} applied={applied} onApplied={onApplied} />
        </div>
      )}
    </li>
  );
}

interface JobSheetProps {
  /** Several when a pin on the map stands for more than one job. */
  jobs: JobItem[];
  /** Applied for since the jobs were loaded. */
  appliedIds: number[];
  onApplied: (id: number) => void;
  onClose: () => void;
}

/** Opened from a pin on the map or a row of home. Several jobs are rows that open in place, like in Find work. */
export function JobSheet({ jobs, appliedIds, onApplied, onClose }: JobSheetProps) {
  const [lang] = useLanguage();
  const { home } = workerContent[lang];
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => dialogRef.current?.showModal(), []);
  const isApplied = (job: JobItem) => job.applied || appliedIds.includes(job.id);
  const [job] = jobs;
  const several = jobs.length > 1;
  const title = several ? home.daysWork(formatNumber(jobs.length, lang)) : job.title;
  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      onClose={onClose}
      // The dialog itself is only hit beside its content.
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      className="m-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-[32px] bg-white text-ink backdrop:bg-ink/40 md:m-auto md:max-w-md md:rounded-[32px]"
    >
      <div className="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className={`flex justify-between gap-4 ${several ? "items-center" : "items-start"}`}>
          {several ? (
            <h2 className="text-[22px] font-semibold leading-8">{title}</h2>
          ) : (
            <div className="flex min-w-0 items-center gap-4">
              <CustomerPhoto src={job.customerImageUrl} />
              <p className="text-[40px] font-semibold leading-[1.25] tabular-nums">{formatMoney(job.wage, lang)}</p>
            </div>
          )}
          <button
            type="button"
            aria-label={home.close}
            onClick={() => dialogRef.current?.close()}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[18px] bg-ink/5 focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            <Icon name="close" />
          </button>
        </div>
        {several ? (
          <ul className="mt-2 divide-y divide-ink/10">
            {jobs.map((item) => (
              <JobRow key={item.id} job={item} applied={isApplied(item)} onApplied={() => onApplied(item.id)} />
            ))}
          </ul>
        ) : (
          <>
            <h2 className="mt-2 text-xl font-semibold leading-8 break-words">{title}</h2>
            <p className="mt-1 text-base leading-6 text-ink-soft break-words">
              {job.area}
              {job.distanceKm !== null && ` · ${formatDistance(job.distanceKm, lang)}`}
            </p>
            <p className="text-base leading-6 text-ink-soft">{formatWhen(job.startAt, job.endAt, lang)}</p>
            <JobDetails job={job} applied={isApplied(job)} onApplied={() => onApplied(job.id)} />
          </>
        )}
      </div>
    </dialog>
  );
}
