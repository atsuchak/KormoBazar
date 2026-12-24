"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { Icon } from "@/components/worker/icons";
import { CountBadge, useNotifications } from "@/components/notifications/NotificationProvider";
import { JobCard } from "@/components/worker/JobCard";
import { NearbyMap, NearbyResults, useNearbyJobs } from "@/components/worker/NearbyJobs";
import { LiveWorkCard } from "@/components/worker/WorkCard";
import { useWorker } from "@/components/worker/WorkerProvider";
import { LoadState } from "@/components/worker/WorkerShell";
import { WorkerStall } from "@/components/worker/WorkerStall";
import { notificationContent } from "@/data/notificationContent";
import { workerContent } from "@/data/workerContent";
import { fetchJobs, fetchWork, fetchWorkerOverview, type JobItem, type WorkerOverview, type WorkItem, type WorkList } from "@/lib/api";
import { formatNumber, isPast } from "@/lib/format";
import { useLanguage } from "@/lib/language";

const TILES = [
  { key: "upcomingWork", href: "/worker/history" },
  { key: "pendingApplications", href: "/worker/history" },
  { key: "activeGigs", href: "/worker/work" },
] as const;
const CARDS_PER_SECTION = 2;
const MAP_HEIGHT = "h-[max(48dvh,20rem)]";
const SLIDE = "duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

interface HomeData {
  overview: WorkerOverview;
  jobs: JobItem[];
  asked: WorkItem[];
  /** The time is over, but nobody has completed it. */
  unfinished: WorkItem[];
  past: WorkItem[];
  receivedAt: number;
}

function splitWork({ requests }: WorkList): Pick<HomeData, "asked" | "unfinished" | "past"> {
  return {
    asked: requests.filter(({ status }) => status === "REQUESTED"),
    unfinished: requests.filter(({ status, endAt }) => status === "CONFIRMED" && isPast(endAt)),
    past: requests.filter(({ status }) => status === "COMPLETED").slice(0, CARDS_PER_SECTION),
  };
}

export default function WorkerHomePage() {
  const [lang] = useLanguage();
  const { home: copy, work: workCopy, common, notices } = workerContent[lang];
  const { home, receivedAt, refresh } = useWorker();
  const { version, unread } = useNotifications();
  const news = notificationContent[lang];
  const [data, setData] = useState<HomeData | null>(null);
  const [failed, setFailed] = useState(false);
  const nearby = useNearbyJobs();
  const [mapOpen, setMapOpen] = useState(false);
  // Stays mounted after the first opening, so closing can slide away smoothly.
  const [mapUsed, setMapUsed] = useState(false);
  const online = home?.online ?? false;

  const load = useCallback(() => {
    Promise.all([fetchWorkerOverview(), fetchJobs(0), fetchWork()])
      .then(([overview, jobs, work]) => {
        setData({
          overview,
          jobs: jobs.items.slice(0, CARDS_PER_SECTION),
          ...splitWork(work),
          receivedAt: Date.now(),
        });
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  // Reload when something changed while this screen is open.
  const currentKey = `${home?.current?.id}-${home?.current?.status}-${version}`;
  useEffect(() => load(), [load, currentKey]);

  const nothingToShow = data && !home?.current && data.asked.length + data.unfinished.length + data.jobs.length + data.past.length === 0;

  const onAnswered = (work: WorkList) => {
    setData((prev) => prev && { ...prev, ...splitWork(work), receivedAt: Date.now() });
    refresh();
  };

  const toggleMap = () => {
    if (!mapOpen) {
      nearby.load();
      setMapUsed(true);
      window.scrollTo({ top: 0 });
    }
    setMapOpen(!mapOpen);
  };

  return (
    <>
      {/* The closed height is the banner's own shape: 224 / 360 of the width, up to 18rem. */}
      <div
        className={`relative overflow-hidden transition-[height] md:rounded-2xl ${SLIDE} ${mapOpen ? MAP_HEIGHT : "h-[min(62.2vw,18rem)]"}`}
      >
        <div inert={!mapOpen} className={`absolute inset-x-0 top-0 bg-canvas ${MAP_HEIGHT}`}>
          {mapUsed && <NearbyMap nearby={nearby} />}
        </div>
        <div
          aria-hidden={mapOpen}
          className={`absolute inset-0 transition-[opacity,transform] ${SLIDE} ${mapOpen ? "pointer-events-none -translate-y-1/4 opacity-0" : ""}`}
        >
          <WorkerStall open={online} label={online ? copy.stallOpen : copy.stallClosed} />
        </div>
      </div>
      <div
        inert={!mapOpen}
        className={`grid transition-[grid-template-rows] ${SLIDE} ${mapOpen && nearby.data ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="min-h-0 overflow-hidden">
          <NearbyResults nearby={nearby} />
        </div>
      </div>

      <div className="px-5 pb-6 pt-5 md:px-0">
        <div className="flex items-start justify-between gap-3">
          <div aria-live="polite" className="min-w-0">
            <h1 className="text-[28px] font-semibold leading-9">
              {home ? (online ? copy.online : copy.offline) : common.loading}
            </h1>
            {home && (
              <p className="mt-1 text-base leading-6 text-ink-soft">
                {online ? copy.onlineNote : home.ready ? copy.offlineNote : notices.notReady}
              </p>
            )}
          </div>
          <Link
            href="/worker/notifications"
            className="flex min-h-14 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-ink/10 bg-white px-3 py-2 text-[13px] leading-4 transition-colors hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            <span className="relative px-2">
              <Icon name="bell" />
              <CountBadge count={unread} label={news.unread} className="absolute -top-1.5 right-0" />
            </span>
            {news.title}
          </Link>
        </div>

        <button
          type="button"
          aria-expanded={mapOpen}
          onClick={toggleMap}
          className={`${mapOpen ? SECONDARY_BUTTON : PRIMARY_BUTTON} mt-4 h-16 gap-3 text-lg`}
        >
          <Icon name="map" className="h-7 w-7" />
          {mapOpen ? copy.closeMap : copy.nearbyJobs}
        </button>

        <ul className="mt-4 grid grid-cols-3 divide-x divide-ink/10 rounded-2xl border border-ink/10 bg-white">
          {TILES.map(({ key, href }) => (
            <li key={key}>
              <Link
                href={href}
                className="flex h-full flex-col items-center rounded-2xl px-1 py-2 text-center transition-colors hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
              >
                <span className="text-xl font-semibold leading-7 tabular-nums">
                  {data ? formatNumber(data.overview[key], lang) : "-"}
                </span>
                <span className="text-sm leading-5">{copy[key]}</span>
              </Link>
            </li>
          ))}
        </ul>

        {data && data.asked.length > 0 && (
          <section className="mt-6">
            <h2 className="mb-3 text-lg font-semibold">{workCopy.askedTitle}</h2>
            <div className="flex flex-col gap-3">
              {data.asked.map((item) => (
                <LiveWorkCard key={item.id} item={item} receivedAt={data.receivedAt} onAnswered={onAnswered} />
              ))}
            </div>
          </section>
        )}

        {home?.current && (
          <section className="mt-6">
            <h2 className="mb-3 text-lg font-semibold">{copy.current}</h2>
            <LiveWorkCard item={home.current} receivedAt={receivedAt} onAnswered={onAnswered} />
          </section>
        )}

        {data && data.unfinished.length > 0 && (
          <section className="mt-6">
            <h2 className="mb-3 text-lg font-semibold">{copy.unfinished}</h2>
            <div className="flex flex-col gap-3">
              {data.unfinished.map((item) => (
                <LiveWorkCard key={item.id} item={item} receivedAt={data.receivedAt} onAnswered={onAnswered} />
              ))}
            </div>
          </section>
        )}

        {data && home && (nothingToShow || !home.ready) && (
          <section className="mt-6">
            <h2 className="mb-3 text-lg font-semibold">{copy.steps}</h2>
            <ol className="divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-white px-4">
              <Step number={1} done={home.ready} href="/worker/profile" label={copy.stepProfile} />
              <Step number={2} done={data.overview.activeGigs > 0} href="/worker/work/new" label={copy.stepGig} />
              <Step number={3} done={online} label={copy.stepOnline} />
            </ol>
          </section>
        )}

        {data && data.jobs.length > 0 && (
          <CardSection title={copy.forYou} href="/worker/jobs">
            {data.jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </CardSection>
        )}
        {data && data.past.length > 0 && (
          <CardSection title={copy.recent} href="/worker/history">
            {data.past.map((item) => (
              <LiveWorkCard key={item.id} item={item} receivedAt={data.receivedAt} onAnswered={onAnswered} />
            ))}
          </CardSection>
        )}
        {(!data || failed) && <LoadState failed={failed} onRetry={load} />}
      </div>
    </>
  );
}

function CardSection({ title, href, children }: { title: string; href: string; children: ReactNode }) {
  const [lang] = useLanguage();
  return (
    <section className="mt-6">
      <div className="mb-1 flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Link href={href} className={`flex h-12 items-center ${TEXT_LINK}`}>
          {workerContent[lang].home.seeAll}
        </Link>
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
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
