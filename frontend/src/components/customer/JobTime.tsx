"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FormError } from "@/components/auth/Field";
import { PRIMARY_BUTTON, SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { Calendar } from "@/components/customer/Calendar";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { customerContent } from "@/data/customerContent";
import { ApiError, cancelJobPost, fetchJobPosts, rescheduleJobPost, type JobPost } from "@/lib/api";
import { dayAfter, formatMoney, formatNumber, formatTime, hoursOf, lastBookingDay, toDateInput } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** A new time, or the end, for a post whose start has passed with free places. */
export function JobTimeForm({ job, onDone }: { job: JobPost; onDone?: () => void }) {
  const [lang] = useLanguage();
  const { jobs: copy, form } = customerContent[lang];
  const { home } = useCustomer();
  const { markChanged } = useNotifications();
  const [now, setNow] = useState(() => new Date().toISOString());
  const today = toDateInput(new Date(now));
  const firstDay = hoursOf(today, now).length > 0 ? today : dayAfter(today);
  const [chosenDay, setDay] = useState(firstDay);
  const [start, setStart] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const day = chosenDay < firstDay ? firstDay : chosenDay;
  const starts = hoursOf(day, now);
  const chosen = starts.includes(start) ? start : starts[0];

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      const code = err instanceof ApiError ? err.status : 0;
      // 410: already answered from another tab or device.
      if (code !== 410) {
        setError(copy.failed);
        setBusy(false);
        return;
      }
    }
    onDone?.();
    markChanged();
  };

  const save = () => {
    if (new Date(chosen) <= new Date()) {
      setNow(new Date().toISOString());
      setError(form.errors.start);
      return;
    }
    void run(() => rescheduleJobPost(job.id, chosen));
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-base leading-6 text-ink-soft">{copy.unfilledNote(formatNumber(job.workersLeft, lang))}</p>
      <div role="group" aria-label={form.day}>
        <Calendar value={day} onChange={setDay} min={firstDay} max={lastBookingDay()} />
      </div>
      <div>
        <label htmlFor={`job-time-${job.id}`} className="mb-2 block text-base font-medium">
          {form.time}
        </label>
        <select
          id={`job-time-${job.id}`}
          value={chosen}
          onChange={(e) => setStart(e.target.value)}
          className="h-13 w-full rounded-xl border border-ink/20 bg-white px-4 text-base outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700"
        >
          {starts.map((value) => (
            <option key={value} value={value}>
              {formatTime(new Date(value), lang)}
            </option>
          ))}
        </select>
      </div>
      {day > today && home && (
        <p className="rounded-xl bg-amber-100 px-4 py-3 text-base leading-6 text-amber-950">
          {copy.advance(formatMoney(home.advanceAmount, lang))}
        </p>
      )}
      <FormError message={error} />
      <button type="button" disabled={busy} onClick={save} className={PRIMARY_BUTTON}>
        {copy.saveTime}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => void run(() => cancelJobPost(job.id))}
        className={`${SECONDARY_BUTTON} border-red-700/40! text-red-800!`}
      >
        {copy.close}
      </button>
    </div>
  );
}

/** Comes up on any screen once the start of a post has passed with free places. */
export function JobTimePrompt() {
  const pathname = usePathname();
  const { version } = useNotifications();
  const [jobs, setJobs] = useState<JobPost[]>([]);
  // Only until the app is opened again, since the post stays hidden from workers without an answer.
  const [skipped, setSkipped] = useState<number[]>([]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let left = false;
    const load = () =>
      fetchJobPosts().then(
        (list) => {
          if (left) return;
          setJobs(list);
          const next = Math.min(
            ...list
              .filter(({ status }) => status === "OPEN" || status === "PARTIALLY_FILLED")
              .map(({ startAt }) => Date.parse(startAt) - Date.now())
          );
          // Look again right after the next start. The browser cannot wait longer than 24 days.
          if (next < 2 ** 31 - 10_000) timer = setTimeout(load, Math.max(next + 1000, 5000));
        },
        () => undefined
      );
    void load();
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [version, pathname]);

  // The page of the post has the same form.
  const job = jobs.find(({ id, status }) => status === "UNFILLED" && !skipped.includes(id) && pathname !== `/jobs/${id}`);
  if (!job) return null;
  return <JobTimeDialog key={job.id} job={job} onClose={() => setSkipped((ids) => [...ids, job.id])} />;
}

function JobTimeDialog({ job, onClose }: { job: JobPost; onClose: () => void }) {
  const [lang] = useLanguage();
  const copy = customerContent[lang].jobs;
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => dialogRef.current?.showModal(), []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="job-time-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="mx-0 mb-0 mt-auto w-full max-w-none rounded-t-[28px] bg-white text-ink backdrop:bg-ink/50 sm:m-auto sm:max-w-md sm:rounded-2xl"
    >
      <div className="px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-6">
        <h2 id="job-time-title" className="text-xl font-semibold leading-8">
          {copy.unfilledTitle}
        </h2>
        <p className="mb-3 text-base font-medium leading-6 [overflow-wrap:anywhere]">{job.title}</p>
        <JobTimeForm job={job} onDone={onClose} />
        <button type="button" onClick={onClose} className={`mt-2 h-12 w-full ${TEXT_LINK}`}>
          {copy.later}
        </button>
      </div>
    </dialog>
  );
}
