"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { FormError } from "@/components/auth/Field";
import { LEAVE, QUIET_BUTTON, SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { Avatar } from "@/components/customer/Avatar";
import { BackLink } from "@/components/customer/BackLink";
import { Banner } from "@/components/customer/Banner";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { isOngoingJob, jobStatus } from "@/components/customer/JobRow";
import { JobTimeForm } from "@/components/customer/JobTime";
import { RequestSlip } from "@/components/customer/RequestSlip";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { HiddenNote } from "@/components/shared/HiddenNote";
import { LoadState } from "@/components/worker/WorkerShell";
import { caseContent } from "@/data/caseContent";
import { customerContent } from "@/data/customerContent";
import {
  answerApplication,
  ApiError,
  cancelJobPost,
  fetchJobPost,
  type Applicant,
  type JobPostDetails,
} from "@/lib/api";
import { formatDistance, formatMoney, formatNumber, toDateInput } from "@/lib/format";
import { useLanguage } from "@/lib/language";

export default function JobPostPage() {
  const { id } = useParams<{ id: string }>();
  // A new key per post, so an open question or an old error does not carry over.
  return <JobPostView key={id} id={Number(id)} />;
}

function JobPostView({ id }: { id: number }) {
  const [lang] = useLanguage();
  const { jobs: copy, status: common, nav } = customerContent[lang];
  const { home, refresh } = useCustomer();
  const { version } = useNotifications();
  const [data, setData] = useState<JobPostDetails | null>(null);
  const [loadError, setLoadError] = useState<"notFound" | "failed" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetchJobPost(id)
      .then((details) => {
        setData(details);
        setLoadError(null);
      })
      .catch((err) =>
        setLoadError(err instanceof ApiError && (err.status === 404 || err.status === 400) ? "notFound" : "failed")
      );
  }, [id]);
  // A new notification can be a new application or a freed place.
  useEffect(() => load(), [load, version]);

  if (loadError === "notFound") {
    return (
      <div className="py-12 text-center">
        <p className="text-lg">{copy.notFound}</p>
        <Link href="/requests/posts" className={`mx-auto mt-1 flex h-11 w-fit items-center ${TEXT_LINK}`}>
          {nav.work}
        </Link>
      </div>
    );
  }
  if (!data) return <LoadState failed={loadError !== null} onRetry={load} />;

  const { job, applicants } = data;
  const active = job.status === "OPEN" || job.status === "PARTIALLY_FILLED";
  const status = jobStatus(job.status, lang);
  const advance = toDateInput(new Date(job.startAt)) > toDateInput(new Date());

  const run = async (action: () => Promise<JobPostDetails>) => {
    setBusy(true);
    setError(null);
    try {
      setData(await action());
      setAsking(false);
      void refresh();
    } catch (err) {
      const code = err instanceof ApiError ? err.status : 0;
      setError(code === 409 ? copy.busyWorker : code === 410 ? copy.gone : copy.failed);
      load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <Banner plain className="pt-2 lg:pb-10 lg:pt-6">
        <BackLink href={isOngoingJob(job) ? "/requests/posts" : "/requests/history"} />
        <h1 className="max-w-2xl text-[30px] font-semibold leading-[1.3] text-balance lg:text-[40px] [overflow-wrap:anywhere]">
          {job.title}
        </h1>
        <p role="status" className="mt-2 text-lg leading-7 text-ink-soft">
          {status}
          {active && ` · ${copy.left(formatNumber(job.workersLeft, lang), formatNumber(job.workersNeeded, lang))}`}
        </p>
      </Banner>

      <div className="mt-1 grid items-start gap-6 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
        <div className="flex min-w-0 flex-col gap-4">
          <HiddenNote reason={job.hiddenReason} extra={caseContent[lang].hidden.job} />
          {active && advance && home && (
            <p className="rounded-xl bg-amber-100 px-4 py-3 text-base leading-6 text-amber-950">
              {copy.advance(formatMoney(home.advanceAmount, lang))}
            </p>
          )}
          <FormError message={error} />

          {job.status === "UNFILLED" && !job.hiddenReason && (
            <section className="mb-4 max-w-md">
              <h2 className="mb-1 text-[22px] font-semibold leading-8">{copy.unfilledTitle}</h2>
              <JobTimeForm job={job} />
            </section>
          )}

          <section>
            <h2 className="mb-3 text-[22px] font-semibold leading-8">{copy.applicants}</h2>
            {applicants.length === 0 ? (
              <div className="rounded-2xl border border-ink/10 bg-white p-5 text-center">
                <p className="text-lg font-medium">{copy.noApplicants}</p>
                {active && <p className="mt-1 text-base text-ink-soft">{copy.noApplicantsNote}</p>}
              </div>
            ) : (
              <ul className="-mx-4 divide-y divide-ink/10 border-y border-ink/10 sm:mx-0">
                {applicants.map((applicant) => (
                  <ApplicantRow
                    key={applicant.applicationId}
                    applicant={applicant}
                    canAnswer={active && !job.hiddenReason}
                    busy={busy}
                    onAnswer={(answer) => void run(() => answerApplication(id, applicant.applicationId, answer))}
                  />
                ))}
              </ul>
            )}
          </section>

          {(active || job.status === "FILLED") &&
            (asking ? (
              <div role="group" aria-label={copy.closeAsk}>
                <p className="mb-3 text-base font-medium">{copy.closeAsk}</p>
                <div className="flex gap-3">
                  <button type="button" disabled={busy} onClick={() => setAsking(false)} className={SECONDARY_BUTTON}>
                    {common.cancelNo}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run(() => cancelJobPost(id))}
                    className={`${SECONDARY_BUTTON} border-red-700/40! text-red-800!`}
                  >
                    {copy.closeYes}
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setAsking(true)} className={LEAVE}>
                {copy.close}
              </button>
            ))}
        </div>
        <RequestSlip
          title={copy.title}
          category={job.category}
          amount={job.wage}
          place={job.area}
          startAt={job.startAt}
          endAt={job.endAt}
          note={job.description}
        />
      </div>
    </div>
  );
}

interface ApplicantRowProps {
  applicant: Applicant;
  canAnswer: boolean;
  busy: boolean;
  onAnswer: (answer: "accept" | "reject") => void;
}

function ApplicantRow({ applicant, canAnswer, busy, onAnswer }: ApplicantRowProps) {
  const [lang] = useLanguage();
  const { jobs: copy, worker } = customerContent[lang];
  const { status, username, fullName, bookingId, distanceKm } = applicant;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4">
      <Link
        href={`/marketplace/workers/${username}`}
        className="flex min-w-0 flex-1 basis-56 items-center gap-4 rounded-lg focus-visible:outline-2 focus-visible:outline-emerald-700"
      >
        <Avatar name={fullName} src={applicant.profileImageUrl} className="h-12 w-12 text-lg" />
        <span className="min-w-0">
          <span className="block truncate text-lg font-medium leading-7">{fullName}</span>
          <span className="block text-base leading-6 text-ink-soft">
            {worker.experience(formatNumber(applicant.experienceYears, lang))}
            {distanceKm !== null && ` · ${formatDistance(distanceKm, lang)}`}
          </span>
        </span>
      </Link>
      {status === "PENDING" && canAnswer ? (
        <div className="flex w-full gap-3 sm:w-52">
          <button type="button" disabled={busy} onClick={() => onAnswer("reject")} className={SECONDARY_BUTTON}>
            {copy.reject}
            <span className="sr-only">: {fullName}</span>
          </button>
          <button type="button" disabled={busy} onClick={() => onAnswer("accept")} className={QUIET_BUTTON}>
            {copy.accept}
            <span className="sr-only">: {fullName}</span>
          </button>
        </div>
      ) : status === "ACCEPTED" ? (
        <span className="w-full pl-16 text-base sm:w-auto sm:pl-0">
          <span className="text-emerald-800">{copy.accepted}</span>
          {bookingId !== null && (
            <Link href={`/requests/${bookingId}`} className={`ml-4 inline-flex h-11 items-center ${TEXT_LINK}`}>
              {copy.booking}
            </Link>
          )}
        </span>
      ) : (
        status === "REJECTED" && <span className="w-full pl-16 text-base text-ink-soft sm:w-auto sm:pl-0">{copy.rejected}</span>
      )}
    </li>
  );
}
