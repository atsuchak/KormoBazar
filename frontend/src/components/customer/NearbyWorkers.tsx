"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { Calligraphy } from "@/components/Calligraphy";
import { DistanceTape } from "@/components/customer/DistanceTape";
import { MapSheet } from "@/components/customer/MapSheet";
import { WorkerSheet } from "@/components/customer/WorkerSheet";
import { PointMap } from "@/components/shared/PointMap";
import { Icon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { workerContent } from "@/data/workerContent";
import { ApiError, fetchWorkerMap, type MapWorker, type WorkerMapData } from "@/lib/api";
import { categoryName, formatDistance, formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";
import { getPoint, type GeoPoint } from "@/lib/location";

/** How soon the open map shows that a worker went online or offline. */
const POLL_MS = 5000;

interface NearbyWorkersProps {
  hasSavedPlace: boolean;
  /** Only workers who do this work, null for all. */
  kind: number | null;
  /** The rest of the home screen, it moves down for the map. */
  children: ReactNode;
}

/** The kind of work a worker's pin stands for: the chosen one, or the first the worker does. */
const kindOf = (worker: MapWorker, kind: number | null) =>
  worker.skills.find(({ id }) => id === kind) ?? worker.skills[0];

/** Keeps what did not change, so the map is only touched when there is news. */
function merge(old: WorkerMapData | null, next: WorkerMapData): WorkerMapData {
  if (!old) return next;
  const samePlace = old.center.latitude === next.center.latitude && old.center.longitude === next.center.longitude;
  const sameWorkers = JSON.stringify(old.workers) === JSON.stringify(next.workers);
  if (samePlace && sameWorkers && old.radiusKm === next.radiusKm) return old;
  return { center: samePlace ? old.center : next.center, radiusKm: next.radiusKm, workers: sameWorkers ? old.workers : next.workers };
}

/** Of the line over the map, with its margin. */
const LINE_HEIGHT = 44;

/** The top of the home screen: online workers nearby on a measuring tape, and their map on request. */
export function NearbyWorkers({ hasSavedPlace, kind, children }: NearbyWorkersProps) {
  const [lang] = useLanguage();
  const { home: homeCopy, map: copy } = customerContent[lang];
  const { retry } = workerContent[lang].common;
  const [data, setData] = useState<WorkerMapData | null>(null);
  const [selected, setSelected] = useState<MapWorker[]>([]);
  const [error, setError] = useState<"location" | "failed" | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const openButton = useRef<HTMLButtonElement>(null);

  // Where the phone was found, null for the saved place.
  const point = useRef<GeoPoint | null>(null);
  const calls = useRef(0);
  const shownCall = useRef(0);

  const refresh = useCallback((recenter = false) => {
    const call = ++calls.current;
    // On a slow connection answers can overtake each other, an older one must not win.
    const isNews = () => {
      if (call < shownCall.current) return false;
      shownCall.current = call;
      return true;
    };
    return fetchWorkerMap(point.current).then(
      (map) => {
        if (!isNews()) return;
        setData((old) => (recenter ? map : merge(old, map)));
        setError(null);
      },
      (err) => {
        if (isNews()) setError(err instanceof ApiError && err.status === 400 ? "location" : "failed");
      }
    );
  }, []);

  // The saved place is enough for the number, so nobody is asked for their location before they tap.
  useEffect(() => {
    if (hasSavedPlace) void refresh();
  }, [hasSavedPlace, refresh]);

  const live = open && data !== null;
  useEffect(() => {
    if (!live) return;
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", refreshIfVisible);
    const timer = setInterval(refreshIfVisible, POLL_MS);
    return () => {
      document.removeEventListener("visibilitychange", refreshIfVisible);
      clearInterval(timer);
    };
  }, [live, refresh]);

  const locate = async () => {
    setBusy(true);
    point.current = (await getPoint()) ?? point.current;
    await refresh(true);
    setBusy(false);
  };

  const workers = useMemo(
    () => data?.workers.filter(({ skills }) => kind === null || skills.some(({ id }) => id === kind)) ?? [],
    [data, kind]
  );
  const pinOf = useCallback(
    (worker: MapWorker) => {
      const work = kindOf(worker, kind);
      return { trade: work.icon, label: categoryName(work, lang) };
    },
    [kind, lang]
  );

  const show = () => {
    if (data || hasSavedPlace) void refresh();
    else void locate();
    setOpen(true);
  };

  const count = !data
    ? homeCopy.nearby
    : workers.length > 0
      ? copy.count(formatNumber(workers.length, lang))
      : copy.empty(formatNumber(data.radiusKm, lang));
  const close = () => {
    setOpen(false);
    // The button is inert until the map has closed.
    requestAnimationFrame(() => openButton.current?.focus({ preventScroll: true }));
  };

  const banner = (
    <div className="on-lagoon full-bleed relative isolate pb-14 pt-5 lg:pb-8 lg:pt-8">
      <Calligraphy className="-inset-x-4! sm:-inset-x-8!" />
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 aria-live="polite" className="text-[30px] font-semibold leading-[1.3] lg:text-[40px]">
            {count}
          </h1>
          {(!data || workers.length > 0) && (
            <p className="mt-1 text-base leading-6 text-ink-soft">
              {data ? homeCopy.nearest(workers[0].fullName, formatDistance(workers[0].distanceKm, lang)) : copy.note}
            </p>
          )}
        </div>
        <button
          ref={openButton}
          type="button"
          onClick={show}
          className="flex h-12 w-fit shrink-0 items-center gap-2 rounded-[10px] border border-ink/40 px-4 text-base font-medium transition-colors hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Icon name="map" className="h-5 w-5" />
          {homeCopy.openMap}
        </button>
      </div>
      {workers.length > 0 && (
        <DistanceTape workers={workers} kindOf={(worker) => kindOf(worker, kind)} onSelect={(worker) => setSelected([worker])} />
      )}
    </div>
  );

  const map = () => (
    <>
      {data && (
        <>
          {/* A new map per kind, so it shows the nearest workers of that kind. */}
          <PointMap
            key={kind}
            center={data.center}
            coveredTop={LINE_HEIGHT}
            points={workers}
            dotLabel={copy.here}
            pinOf={pinOf}
            onSelect={setSelected}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void locate()}
            className="absolute bottom-[calc(var(--corner)+0.75rem)] left-3 flex h-12 items-center gap-2 rounded-xl border border-ink/15 bg-white px-4 text-base font-medium shadow-md transition-colors hover:border-ink/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <Icon name="map" className="h-5 w-5 text-blue-700" />
            {busy ? copy.locating : copy.myPlace}
          </button>
        </>
      )}
      {data ? (
        <p
          role="status"
          className="absolute left-1/2 top-3 flex h-8 -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-lg bg-white px-3 text-sm font-medium shadow-md"
        >
          <span aria-hidden="true" className={`h-2 w-2 rounded-full ${workers.length > 0 && !error ? "bg-emerald-600" : "bg-ink/35"}`} />
          {copy.online(formatNumber(workers.length, lang))}
          <span className="font-normal text-ink-soft">{formatDistance(data.radiusKm, lang)}</span>
          {error && <span className="text-red-700">{copy.old}</span>}
        </p>
      ) : (
        <div className="absolute inset-x-3 top-3 rounded-2xl bg-white p-4 shadow-md lg:right-auto lg:w-96">
          {error === "location" ? (
            <div className="flex flex-col gap-3">
              <p role="alert" className="text-center text-base leading-6">
                {copy.location}
              </p>
              <Link href="/profile" className={PRIMARY_BUTTON}>
                {copy.setLocation}
              </Link>
              <button type="button" disabled={busy} onClick={() => void locate()} className={SECONDARY_BUTTON}>
                {busy ? copy.locating : retry}
              </button>
            </div>
          ) : (
            <LoadState failed={error !== null} onRetry={() => void (hasSavedPlace ? refresh() : locate())} />
          )}
        </div>
      )}
    </>
  );

  return (
    <>
      <MapSheet
        open={open}
        onOpen={show}
        onClose={close}
        openLabel={homeCopy.openMap}
        closeLabel={copy.close}
        banner={banner}
        map={map}
      >
        {children}
      </MapSheet>
      {selected.length > 0 && (
        <WorkerSheet
          workers={selected}
          kindOf={(worker) => kindOf(worker, kind)}
          isOnline={({ workerId }) => data?.workers.some((worker) => worker.workerId === workerId) ?? false}
          onClose={() => setSelected([])}
        />
      )}
    </>
  );
}
