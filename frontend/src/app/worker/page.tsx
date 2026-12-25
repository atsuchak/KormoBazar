"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { TEXT_LINK } from "@/components/auth/styles";
import { BrandLogo } from "@/components/BrandLogo";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { isWithAdmin } from "@/components/shared/AdminHelp";
import { Icon } from "@/components/worker/icons";
import { JobRow } from "@/components/worker/JobCard";
import { LiveWorkCard } from "@/components/worker/WorkCard";
import { useWorker } from "@/components/worker/WorkerProvider";
import { LoadState } from "@/components/worker/WorkerShell";
import { caseContent } from "@/data/caseContent";
import { workerContent, type WorkerCopy } from "@/data/workerContent";
import {
  fetchJobs,
  fetchWork,
  fetchWorkerOverview,
  type JobItem,
  type WorkerOverview,
  type WorkItem,
  type WorkList,
} from "@/lib/api";
import { formatNumber, isPast } from "@/lib/format";
import { useLanguage } from "@/lib/language";

const COUNTS = [
  { key: "upcomingWork", href: "/worker/history" },
  { key: "pendingApplications", href: "/worker/applications" },
  { key: "activeGigs", href: "/worker/work" },
] as const;
const JOBS_SHOWN = 4;

interface HomeData {
  overview: WorkerOverview;
  jobs: JobItem[];
  requests: WorkItem[];
  receivedAt: number;
}

/** What the worker has to do about this work now. */
function nextStep({ status, completionBy, startedAt, endAt, help }: WorkItem, copy: WorkerCopy, withAdmin: string): string {
  if (isWithAdmin(help)) return withAdmin;
  if (status === "REQUESTED") return copy.home.toAnswer;
  if (status !== "CONFIRMED" || completionBy === "WORKER") return copy.home.waiting;
  if (completionBy === "CUSTOMER" || isPast(endAt)) return copy.home.unfinished;
  return startedAt ? copy.work.working : copy.home.current;
}

export default function WorkerHomePage() {
  const [lang] = useLanguage();
  const copy = workerContent[lang];
  const { home, receivedAt, refresh } = useWorker();
  const { version } = useNotifications();
  const [data, setData] = useState<HomeData | null>(null);
  const [failed, setFailed] = useState(false);
  const online = home?.online ?? false;

  const load = useCallback(() => {
    Promise.all([fetchWorkerOverview(), fetchJobs(0, null, true), fetchWork()])
      .then(([overview, jobs, { requests }]) => {
        setData({
          overview,
          jobs: jobs.items.slice(0, JOBS_SHOWN),
          requests,
          receivedAt: Date.now(),
        });
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  // Reload when something changed while this screen is open.
  const currentKey = `${home?.current?.id}-${home?.current?.status}-${version}`;
  useEffect(() => load(), [load, currentKey]);

  const onAnswered = ({ requests }: WorkList) => {
    setData((prev) => prev && { ...prev, requests, receivedAt: Date.now() });
    refresh();
  };

  // Bookings that wait for an answer, work whose time is over, then the next work. That one is polled, so it is newer.
  const current = home?.current;
  const others = data?.requests.filter(({ id }) => id !== current?.id) ?? [];
  const todo = [
    ...others.filter(({ status }) => status === "REQUESTED"),
    ...others.filter(({ status, endAt }) => status === "CONFIRMED" && isPast(endAt)),
    ...(current ? [current] : []),
  ].map((item) => ({ item, step: nextStep(item, copy, caseContent[lang].help.looking) }));

  return (
    <>
      <header className="flex h-14 items-center justify-between border-b border-ink/8 bg-white pl-5 pr-3 md:border-0 md:bg-transparent md:pr-0">
        <BrandLogo size="sm" className="md:invisible" />
        <NotificationBell />
      </header>

      <div className="px-5 pb-6 pt-5 md:px-0">
        <div aria-live="polite">
          <h1 className="flex items-center gap-2.5 text-[22px] font-semibold leading-8">
            {home && (
              <span aria-hidden="true" className={`h-3 w-3 shrink-0 rounded-full ${online ? "bg-emerald-600" : "bg-orange-600"}`} />
            )}
            {home ? (online ? copy.home.online : copy.home.offline) : copy.common.loading}
          </h1>
          {home && (
            <p className="text-base leading-6 text-ink-soft">
              {online ? copy.home.onlineNote : home.ready ? copy.home.offlineNote : copy.notices.notReady}
            </p>
          )}
        </div>

        {todo.map(({ item, step }, i) => (
          <section key={item.id} className={step === todo[i - 1]?.step ? "mt-3" : "mt-5"}>
            {step !== todo[i - 1]?.step && <h2 className="mb-2 text-lg font-semibold">{step}</h2>}
            <LiveWorkCard
              item={item}
              receivedAt={item === current ? receivedAt : (data?.receivedAt ?? receivedAt)}
              onAnswered={onAnswered}
            />
          </section>
        ))}

        <ul className="mt-5 grid grid-cols-3 divide-x divide-ink/10 rounded-xl border border-ink/10 bg-white">
          {COUNTS.map(({ key, href }) => (
            <li key={key}>
              <Link
                href={href}
                className="flex min-h-12 h-full flex-wrap items-center justify-center gap-x-1.5 rounded-xl px-1 py-1 text-center text-sm leading-5 transition-colors hover:text-emerald-800 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
              >
                <span className="text-lg font-semibold tabular-nums">
                  {data ? formatNumber(data.overview[key], lang) : "-"}
                </span>
                {copy.home[key]}
              </Link>
            </li>
          ))}
        </ul>

        {data && home && (!home.ready || (data.requests.length === 0 && data.overview.activeGigs === 0)) && (
          <section className="mt-6">
            <h2 className="mb-3 text-lg font-semibold">{copy.home.steps}</h2>
            <ol className="divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-white px-4">
              <Step number={1} done={home.ready} href="/worker/profile" label={copy.home.stepProfile} />
              <Step number={2} done={data.overview.activeGigs > 0} href="/worker/work/new" label={copy.home.stepGig} />
              <Step number={3} done={online} label={copy.home.stepOnline} />
            </ol>
          </section>
        )}

        <Link
          href="/worker/jobs"
          className="mt-5 flex min-h-18 items-center gap-3 rounded-2xl bg-emerald-700 px-4 py-3 text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          <Icon name="jobs" className="h-7 w-7" />
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-semibold leading-7">{copy.jobs.title}</span>
            <span className="block text-sm leading-5">{copy.home.findNote}</span>
          </span>
          <Icon name="next" className="h-5 w-5" />
        </Link>

        {data && (
          <section className="mt-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-semibold">{copy.home.forYou}</h2>
              <Link href="/worker/jobs" className={`flex h-12 items-center ${TEXT_LINK}`}>
                {copy.home.seeAll}
              </Link>
            </div>
            <div className="divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-white">
              {data.jobs.map((job) => (
                <JobRow key={job.id} job={job} />
              ))}
              {data.jobs.length === 0 && (
                <p className="p-4 text-base leading-6">
                  {copy.jobs.empty}
                  <span className="block text-ink-soft">{copy.jobs.emptyNote}</span>
                </p>
              )}
            </div>
          </section>
        )}
        {(!data || failed) && <LoadState failed={failed} onRetry={load} />}
      </div>
    </>
  );
}

/** One thing to do before work can come. Links to the screen where it is done. */
function Step({ number, done, href, label }: { number: number; done: boolean; href?: string; label: string }) {
  const [lang] = useLanguage();
  const row = (
    <>
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base font-semibold ${
          done ? "bg-emerald-700 text-white" : "bg-emerald-100 text-emerald-900"
        }`}
      >
        {done ? <Icon name="check" className="h-5 w-5" /> : formatNumber(number, lang)}
      </span>
      <span className="flex-1 text-base leading-6">
        {label}
        {done && <span className="block text-sm text-emerald-800">{workerContent[lang].home.stepDone}</span>}
      </span>
    </>
  );
  const className = "flex min-h-16 items-center gap-3 py-3";
  return (
    <li>
      {href && !done ? (
        <Link href={href} className={`${className} focus-visible:outline-2 focus-visible:outline-emerald-700`}>
          {row}
          <Icon name="next" className="h-5 w-5 text-ink-soft" />
        </Link>
      ) : (
        <div className={className}>{row}</div>
      )}
    </li>
  );
}
