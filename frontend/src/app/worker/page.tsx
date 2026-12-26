"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { TEXT_LINK } from "@/components/auth/styles";
import { isOpenRental, isRentedOut, ownerMeetsAt, rentalColor, rentalStatus } from "@/components/machines/MachineParts";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { isWithAdmin } from "@/components/shared/AdminHelp";
import { Icon, TradeIcon, tradeColor } from "@/components/worker/icons";
import { JobSheet } from "@/components/worker/JobCard";
import { WeekStrip } from "@/components/worker/WeekStrip";
import { isWorkOver, workState } from "@/components/worker/WorkCard";
import { isWaiting } from "@/components/worker/MyWork";
import { useRouteTo } from "@/components/worker/useRouteTo";
import { useWorker } from "@/components/worker/WorkerProvider";
import { LoadState, OwnPhoto } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { machineContent } from "@/data/machineContent";
import { workerContent } from "@/data/workerContent";
import {
  fetchBooking,
  fetchJobMap,
  fetchJobs,
  fetchRentals,
  fetchWork,
  fetchGigs,
  fetchWorkerProfile,
  type JobItem,
  type JobMapData,
  type MapJob,
  type Gig,
  type JobApplication,
  type Rental,
  type WorkerProfileData,
  type WorkItem,
} from "@/lib/api";
import { categoryName, formatDay, formatDistance, formatMoment, formatMoney, formatNumber, workName } from "@/lib/format";
import { useLanguage } from "@/lib/language";
import type { GeoPoint } from "@/lib/location";

const PointMap = dynamic(() => import("@/components/shared/PointMap").then((module) => module.PointMap<MapJob>), { ssr: false });
const PlaceMap = dynamic(() => import("@/components/shared/PointMap").then((module) => module.PointMap<GeoPoint>), { ssr: false });
const JOBS_SHOWN = 5;
const ROWS_SHOWN = 3;
/** The cards below the map look this far ahead, like the columns under them. */
const DAYS_AHEAD = 7;
/** From this long before confirmed work, the map shows the way to it in place of other jobs. */
const ROUTE_BEFORE_MS = 15 * 60_000;
const LOOK_AGAIN_MS = 30_000;
/** Pixels at the top of the map below the state and the bell. */
const STATE_ROW = 60;
/** And for the length of the way below them. */
const WAY_ROW = 48;

interface HomeData {
  gigs: Gig[];
  applications: JobApplication[];
  jobs: JobItem[];
  requests: WorkItem[];
  rentals: Rental[];
}

/** Confirmed work that is about to start or running, not yet reported as done. */
const isNow = ({ status, startedAt, startAt, endAt, completionBy, help }: WorkItem, now: number) =>
  status === "CONFIRMED" &&
  completionBy === null &&
  !isWithAdmin(help) &&
  (startedAt !== null || (Date.parse(startAt) - ROUTE_BEFORE_MS <= now && now < Date.parse(endAt)));

export default function WorkerHomePage() {
  const [lang] = useLanguage();
  const copy = workerContent[lang];
  const { home } = useWorker();
  const { version } = useNotifications();
  const [data, setData] = useState<HomeData | null>(null);
  const [failed, setFailed] = useState(false);
  // Null while loading, "none" when the server knows no place of this worker.
  const [map, setMap] = useState<JobMapData | "none" | null>(null);
  const [opened, setOpened] = useState<JobItem[] | null>(null);
  /** The map is not loaded again after applying. */
  const [appliedIds, setAppliedIds] = useState<number[]>([]);
  const online = home?.online ?? false;
  // The way appears with time, without any news from the server.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), LOOK_AGAIN_MS);
    return () => clearInterval(timer);
  }, []);

  const load = useCallback(() => {
    Promise.all([fetchGigs(), fetchJobs(0, null, true), fetchWork(), fetchRentals()])
      .then(([gigs, jobs, { requests, applications }, rentals]) => {
        setData({ gigs, applications, jobs: jobs.items.slice(0, JOBS_SHOWN), requests, rentals });
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  // Reload when something changed while this screen is open.
  const currentKey = `${home?.current?.id}-${home?.current?.status}-${version}`;
  useEffect(() => load(), [load, currentKey]);

  // Uses the place that the server knows, so opening the app never asks for the location. Going online updates it.
  useEffect(() => {
    let active = true;
    fetchJobMap(null)
      .then((found) => active && setMap(found))
      .catch(() => active && setMap((prev) => prev ?? "none"));
    return () => {
      active = false;
    };
  }, [online]);

  // The next work is polled, so it is newer than the same one in the list.
  const current = home?.current;
  const others = data?.requests.filter(({ id }) => id !== current?.id) ?? [];
  const active = [...(current ? [current] : []), ...others].find((item) => isNow(item, now));
  // What can wait stays out until its week, what needs an answer does not.
  const today = new Date(now);
  const limit = new Date(today.getFullYear(), today.getMonth(), today.getDate() + DAYS_AHEAD);
  const cards = [
    ...[...(current ? [current] : []), ...others]
      .filter((item) => !isWorkOver(item))
      .map((work) => ({ key: `work-${work.id}`, at: new Date(work.startAt), urgent: work === current || work.status !== "CONFIRMED", work, rental: null })),
    ...(data?.rentals ?? [])
      .filter(isOpenRental)
      .map((rental) => ({ key: `rental-${rental.id}`, at: ownerMeetsAt(rental), urgent: rental.status !== "CONFIRMED", work: null, rental })),
  ]
    .filter(({ at, urgent }) => urgent || at < limit)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const isNew = data && home && (!home.ready || (data.requests.length === 0 && !data.gigs.some(({ active }) => active)));
  const waiting = data?.applications.filter(isWaiting).slice(0, ROWS_SHOWN) ?? [];

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_auto_1fr] lg:gap-x-8 lg:px-8">
      <section className="relative h-[54dvh] min-h-80 md:mx-5 lg:mx-0 lg:h-[34rem]">
        {active ? (
          <WayMap key={active.id} id={active.id} />
        ) : (
          // Before the first answer, jobs could show for a moment although there is work now.
          <JobsMap map={home ? map : null} online={online} onOpen={setOpened} />
        )}
        {/* The open list of the bell has to cover the cards and the bar at the bottom. */}
        <header className="absolute inset-x-3 top-3 z-10 flex items-center gap-2 has-aria-expanded:z-50">
          <OwnPhoto />
          <h1
            aria-live="polite"
            className="flex h-12 min-w-0 items-center gap-2.5 rounded-[18px] bg-white px-4 text-lg font-semibold shadow-sm shadow-ink/20"
          >
            <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${online ? "bg-emerald-600" : "bg-clay"}`} />
            <span className="truncate">{!home
                ? copy.common.loading
                : active
                  ? online
                    ? copy.home.statusOnline
                    : copy.home.statusOffline
                  : online
                    ? copy.home.online
                    : copy.home.offline}</span>
          </h1>
          <div className="ml-auto">
            <NotificationBell />
          </div>
        </header>
      </section>

      <section className="relative z-10 -mt-14 min-w-0 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-0">
        {cards.length > 0 ? (
          <CardRow>
            {cards.map(({ key, work, rental }) => (
              <li key={key} className={`shrink-0 snap-start ${cards.length === 1 ? "w-full" : "w-[82%] sm:w-80 lg:w-full"}`}>
                {work ? <WorkCard item={work} /> : <RentalCard rental={rental} />}
              </li>
            ))}
          </CardRow>
        ) : isNew ? (
          <div className="px-3 md:px-8 lg:px-0">
            <FirstSteps ready={home.ready} posted={data.gigs.some(({ active }) => active)} online={online} />
          </div>
        ) : null}
        {data && cards.length === 0 && !isNew && (
          <div className="mx-3 flex items-center gap-4 rounded-[28px] rounded-tr-[64px] bg-white p-5 shadow-sm shadow-ink/10 md:mx-8 lg:mx-0">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-lagoon-tint text-lagoon-deep">
              <Icon name="jobs" className="h-7 w-7" />
            </span>
            <p className="min-w-0 pr-6 text-lg font-semibold leading-7">
              {copy.work.empty}
              <span className="block text-base font-normal leading-6 text-ink-soft">{online ? copy.home.onlineNote : copy.home.offlineNote}</span>
            </p>
          </div>
        )}
        {(!data || failed) && <LoadState failed={failed} onRetry={load} />}
      </section>

      {data && (
        <>
          <section className="min-w-0 px-5 pt-8 md:px-8 lg:px-0">
            <h2 className="mb-3 text-[22px] font-semibold leading-8">{copy.home.week}</h2>
            <WeekStrip items={data.requests} rentals={data.rentals} />
          </section>
          <div className="flex min-w-0 flex-col gap-8 px-5 pt-8 md:px-8 lg:px-0">
            <Reputation />
            {waiting.length > 0 && (
              <Rows title={copy.applications.title} href="/worker/applications" all={copy.home.seeAll}>
                {waiting.map(({ id, title, category, wage, startAt }) => (
                  <Row
                    key={id}
                    href="/worker/applications"
                    trade={category.icon}
                    title={title}
                    note={`${copy.applications.PENDING} · ${formatMoment(startAt, lang)}`}
                    amount={formatMoney(wage, lang)}
                  />
                ))}
              </Rows>
            )}
            <Rows title={copy.home.forYou} href="/worker/jobs" all={copy.home.seeAll}>
              {data.jobs.map((job) => (
                <Row
                  key={job.id}
                  onOpen={() => setOpened([job])}
                  trade={job.category.icon}
                  title={job.title}
                  note={[formatMoment(job.startAt, lang), job.distanceKm !== null && formatDistance(job.distanceKm, lang)].filter(Boolean).join(" · ")}
                  amount={formatMoney(job.wage, lang)}
                />
              ))}
              {data.jobs.length === 0 && <li className="py-5 text-base text-ink-soft">{copy.jobs.empty}</li>}
            </Rows>
          </div>
        </>
      )}

      {opened && (
        <JobSheet
          jobs={opened}
          appliedIds={appliedIds}
          onApplied={(id) => setAppliedIds((prev) => [...prev, id])}
          onClose={() => {
            setOpened(null);
            load();
          }}
        />
      )}
    </div>
  );
}

const MAP_FRAME = "absolute inset-0 overflow-hidden rounded-br-[88px] bg-lagoon-tint md:rounded-[32px] md:rounded-br-[88px]";
/** Keeps the buttons of the map out of the round corner and above the card. */
const MAP_CONTROLS = "h-full [&_.leaflet-bottom]:right-20! [&_.leaflet-bottom]:max-lg:bottom-14!";

/** The way to the customer, in place of other jobs while there is work to go to. */
function WayMap({ id }: { id: number }) {
  const [lang] = useLanguage();
  const { work: copy, common } = workerContent[lang];
  const [place, setPlace] = useState<GeoPoint | null>(null);
  const [failed, setFailed] = useState(false);
  const { route, from, error, retry } = useRouteTo(place);

  const load = useCallback(() => {
    fetchBooking(id)
      .then(({ latitude, longitude }) => {
        setPlace({ latitude, longitude });
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [id]);
  useEffect(() => load(), [load]);

  const points = useMemo(() => (place ? [place] : []), [place]);
  // A straight line when the route server does not answer, as on the customer's map.
  const path = useMemo(
    () => route?.path ?? (error === "routeFailed" && from && place ? [from, place] : undefined),
    [route, error, from, place]
  );
  const problem = failed ? common.loadError : !route && error ? copy[error] : null;

  return (
    <div className={MAP_FRAME}>
      {place && (
        <div className={MAP_CONTROLS}>
          <PlaceMap center={place} hideCenter points={points} path={path} dotLabel={copy.place} coveredTop={STATE_ROW + WAY_ROW} embedded />
        </div>
      )}
      <div role="status" className="absolute left-3 top-18 z-10 max-w-[calc(100%-1.5rem)] rounded-[18px] bg-white px-4 py-2 text-base leading-6 shadow-sm shadow-ink/20">
        {problem ? (
          <>
            {problem}{" "}
            <button type="button" onClick={failed ? load : retry} className={`h-11 ${TEXT_LINK}`}>
              {common.retry}
            </button>
          </>
        ) : route ? (
          <span className="font-semibold">
            {copy.routeLength} {formatDistance(route.distanceKm, lang)}
          </span>
        ) : (
          copy.routeLoading
        )}
      </div>
    </div>
  );
}

/** Open jobs around the worker, each kind of work with its own picture. One corner is cut round, the card below sits over its edge. */
function JobsMap({ map, online, onOpen }: { map: JobMapData | "none" | null; online: boolean; onOpen: (jobs: JobItem[]) => void }) {
  const [lang] = useLanguage();
  const { map: copy, home } = workerContent[lang];
  const pinOf = useCallback(({ job: { category } }: MapJob) => ({ trade: category.icon, label: categoryName(category, lang) }), [lang]);
  const open = useCallback((found: MapJob[]) => onOpen(found.map(({ job }) => job)), [onOpen]);

  return (
    <div className={MAP_FRAME}>
      {map === "none" ? (
        <div className="flex h-full flex-col items-center justify-center gap-2 px-8 pb-10 text-center">
          <Icon name="map" className="h-12 w-12 text-lagoon" />
          <Link href="/worker/profile" className={`flex h-11 items-center text-lg ${TEXT_LINK}`}>
            {copy.setArea}
          </Link>
        </div>
      ) : (
        map && (
          <div className={`${MAP_CONTROLS} ${online ? "" : "map-off"}`}>
            <PointMap coveredTop={STATE_ROW} center={map.center} points={map.jobs} dotLabel={copy.jobsHere} pinOf={pinOf} embedded onSelect={open} />
          </div>
        )
      )}
      {map && map !== "none" && (
        <Link
          href="/worker/jobs/map"
          aria-label={home.openMap}
          className="absolute right-3 top-18 z-10 flex h-12 w-12 items-center justify-center rounded-[18px] border border-ink/10 bg-white transition-colors hover:bg-lagoon-tint focus-visible:outline-2 focus-visible:outline-emerald-700"
        >
          <Icon name="map" />
        </Link>
      )}
    </div>
  );
}

/** Cards to swipe through on phones, below each other on computers. */
function CardRow({ children }: { children: ReactNode }) {
  return (
    <ul className="flex snap-x snap-mandatory scroll-px-3 items-start gap-2 overflow-x-auto px-3 pb-2 [scrollbar-width:none] md:scroll-px-8 md:px-8 lg:flex-col lg:px-0">
      {children}
    </ul>
  );
}

interface OwnCardProps {
  href: string;
  amount: number;
  title: string;
  when: string;
  /** The picture in the round corner. */
  icon: ReactNode;
  color: string;
  /** Only what the day does not say already. */
  children?: ReactNode;
}

/** Accepted work or a rented out machine in short. The whole card leads to its screen, where the actions are. */
function OwnCard({ href, amount, title, when, icon, color, children }: OwnCardProps) {
  const [lang] = useLanguage();
  return (
    <Link
      href={href}
      className="relative block overflow-hidden rounded-[28px] bg-white p-5 shadow-sm shadow-ink/10 transition-colors hover:bg-emerald-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
    >
      <span
        aria-hidden="true"
        className="absolute right-0 top-0 flex h-24 w-24 items-center justify-center rounded-bl-[56px] pb-2 pl-3 text-white"
        style={{ background: color }}
      >
        {icon}
      </span>
      <span className="block text-[40px] font-semibold leading-[1.25] tabular-nums">{formatMoney(amount, lang)}</span>
      <span className="mt-1 block truncate pr-20 text-lg font-semibold leading-7">{title}</span>
      <span className="mt-3 flex flex-wrap items-center justify-between gap-x-3 text-base leading-6 text-ink-soft">
        {when}
        {children}
      </span>
    </Link>
  );
}

function WorkCard({ item }: { item: WorkItem }) {
  const [lang] = useLanguage();
  const { text, waiting } = workState(item, lang);
  return (
    <OwnCard
      href={`/worker/bookings/${item.id}`}
      amount={item.offerAmount}
      title={workName(item, lang)}
      when={formatMoment(item.startAt, lang)}
      icon={<TradeIcon trade={item.category.icon} className="h-10 w-10" />}
      color={tradeColor(item.category.icon)}
    >
      {(waiting || item.startedAt) && <span className={`font-medium ${waiting ? "text-amber-800" : "text-emerald-800"}`}>{text}</span>}
    </OwnCard>
  );
}

/** Says whether the machine goes out or comes back, unless someone still has to answer. */
function RentalCard({ rental }: { rental: Rental }) {
  const [lang] = useLanguage();
  const { rental: copy } = machineContent[lang];
  const at = ownerMeetsAt(rental);
  const color = rentalColor(rental);
  const waiting = color === "text-amber-800";
  return (
    <OwnCard
      href={`/worker/rentals/${rental.id}`}
      amount={rental.price}
      title={rental.machineName}
      when={rental.rentUnit === "HOURLY" ? formatMoment(at.toISOString(), lang) : formatDay(at, lang)}
      icon={<Icon name="machine" className="h-10 w-10" />}
      color="var(--color-clay)"
    >
      <span className={`font-medium ${color}`}>
        {waiting ? rentalStatus(rental, lang) : isRentedOut(rental) ? copy.takeBack : copy.give}
      </span>
    </OwnCard>
  );
}

/** What customers think of this worker. Shows nothing before the first review. */
function Reputation() {
  const [lang] = useLanguage();
  const copy = customerContent[lang].worker;
  const username = useWorker().profile?.username;
  const [own, setOwn] = useState<WorkerProfileData | null>(null);

  useEffect(() => {
    if (!username) return;
    let active = true;
    // Only an extra on this screen, so it stays away when it cannot be loaded.
    fetchWorkerProfile(username)
      .then((found) => active && setOwn(found))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [username]);

  if (!own || own.totalReviews === 0) return null;
  const latest = own.reviews.find(({ comment }) => comment);
  return (
    <section>
      <h2 className="text-[22px] font-semibold leading-8">{copy.reviews}</h2>
      <div className="mt-3 flex items-center gap-5 border-t border-ink/10 pt-4">
        <p className="shrink-0">
          <span className="sr-only">{copy.rating(formatNumber(own.averageRating, lang, 1))}</span>
          <span aria-hidden="true" className="flex items-center gap-1.5 text-[40px] font-semibold leading-[1.2] tabular-nums">
            {formatNumber(own.averageRating, lang, 1)}
            <span className="text-2xl text-amber-500">★</span>
          </span>
          <span className="block text-sm leading-5 text-ink-soft">
            {formatNumber(own.totalReviews, lang)} {copy.reviews}
          </span>
        </p>
        <div className="min-w-0 flex-1 border-l border-ink/10 pl-5 text-base leading-6">
          {latest && (
            <>
              <p className="line-clamp-2 break-words">{latest.comment}</p>
              <p className="truncate text-sm leading-5 text-ink-soft">{latest.reviewerName}</p>
            </>
          )}
          {own.completedJobsCount > 0 && (
            <p className={latest ? "mt-1 text-sm leading-5 text-ink-soft" : ""}>{copy.completed(formatNumber(own.completedJobsCount, lang))}</p>
          )}
        </div>
      </div>
    </section>
  );
}

function Rows({ title, href, all, children }: { title: string; href: string; all: string; children: ReactNode }) {
  return (
    <section>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-[22px] font-semibold leading-8">{title}</h2>
        <Link href={href} className={`flex h-11 shrink-0 items-center text-base ${TEXT_LINK}`}>
          {all}
          <span className="sr-only">: {title}</span>
        </Link>
      </div>
      <ul className="mt-1 divide-y divide-ink/10 border-y border-ink/10">{children}</ul>
    </section>
  );
}

interface RowProps {
  /** Leads to another screen, or `onOpen` shows more on this one. */
  href?: string;
  onOpen?: () => void;
  trade: string;
  title: string;
  note: string;
  amount: string;
}

function Row({ href, onOpen, trade, title, note, amount }: RowProps) {
  const look =
    "flex min-h-18 w-full items-center gap-3 rounded-lg py-3 text-left transition-colors hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700";
  const inside = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-lagoon-tint text-lagoon-deep">
        <TradeIcon trade={trade} className="h-6 w-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium leading-6">{title}</span>
        <span className="block truncate text-sm leading-5 text-ink-soft">{note}</span>
      </span>
      <span className="shrink-0 text-base font-semibold leading-6 tabular-nums">{amount}</span>
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className={look}>
          {inside}
        </Link>
      ) : (
        <button type="button" onClick={onOpen} className={look}>
          {inside}
        </button>
      )}
    </li>
  );
}

/** What is left before work can come. */
function FirstSteps({ ready, posted, online }: { ready: boolean; posted: boolean; online: boolean }) {
  const [lang] = useLanguage();
  const { home: copy } = workerContent[lang];
  const steps = [
    { label: copy.stepProfile, done: ready, href: "/worker/profile" },
    { label: copy.stepGig, done: posted, href: "/worker/work/new" },
    { label: copy.stepOnline, done: online, href: null },
  ];
  const now = steps.findIndex(({ done }) => !done);
  return (
    <section className="rounded-[28px] rounded-tr-[64px] bg-white p-5 shadow-md shadow-ink/10">
      <h2 className="pr-10 text-[22px] font-semibold leading-8">{copy.steps}</h2>
      <ol className="mt-3 flex flex-col gap-2">
        {steps.map(({ label, done, href }, i) => {
          const row = (
            <>
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] text-lg font-semibold ${
                  done ? "bg-lagoon text-white" : i === now ? "bg-white text-clay-deep" : "bg-ink/5"
                }`}
              >
                {done ? <Icon name="check" className="h-5 w-5" /> : formatNumber(i + 1, lang)}
              </span>
              <span className="min-w-0 flex-1 text-base font-medium leading-6">
                {label}
                {done && <span className="sr-only">. {copy.stepDone}</span>}
              </span>
            </>
          );
          const look = `flex min-h-16 items-center gap-3 rounded-[20px] px-3 py-2 ${
            i === now ? "bg-clay text-white" : done ? "text-ink-soft" : ""
          }`;
          return (
            <li key={label}>
              {href && !done ? (
                <Link href={href} className={`${look} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700`}>
                  {row}
                  <Icon name="next" className="h-5 w-5" />
                </Link>
              ) : (
                <div className={look}>{row}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
