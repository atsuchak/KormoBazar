"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { WorkerSheet } from "@/components/customer/WorkerSheet";
import { PointMap } from "@/components/shared/PointMap";
import { Icon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { workerContent } from "@/data/workerContent";
import { ApiError, fetchWorkerMap, type MapWorker, type WorkerMapData } from "@/lib/api";
import { categoryName, formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";
import { getPoint, type GeoPoint } from "@/lib/location";

/** How soon the open map shows that a worker went online or offline. */
const POLL_MS = 5000;

interface NearbyWorkersProps {
  hasSavedPlace: boolean;
  /** Only workers who do this work, null for all. */
  kind: number | null;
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

/** A button with the number of online workers nearby. It expands into their map, a tap on a pin opens the worker. */
export function NearbyWorkers({ hasSavedPlace, kind }: NearbyWorkersProps) {
  const [lang] = useLanguage();
  const { home: homeCopy, map: copy, nav } = customerContent[lang];
  const { retry } = workerContent[lang].common;
  const [data, setData] = useState<WorkerMapData | null>(null);
  const [selected, setSelected] = useState<MapWorker[]>([]);
  const [error, setError] = useState<"location" | "failed" | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  // The map stays until the closing animation is over.
  const [shown, setShown] = useState(false);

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

  const toggle = () => {
    if (!open) {
      setShown(true);
      if (data || hasSavedPlace) void refresh();
      else void locate();
    }
    setOpen(!open);
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-ink/10 bg-white">
      <h1>
        <button
          type="button"
          aria-expanded={open}
          onClick={toggle}
          className={`flex min-h-18 w-full items-center gap-3 px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4 ${
            open
              ? "hover:bg-ink/3 focus-visible:outline-emerald-700"
              : "bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:outline-white"
          }`}
        >
          <Icon name="map" className="h-7 w-7" />
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-semibold leading-7">{homeCopy.nearby}</span>
            <span aria-live="polite" className={`block text-sm leading-5 ${open ? "text-ink-soft" : ""}`}>
              {!data ? copy.note : workers.length > 0 ? copy.count(formatNumber(workers.length, lang)) : copy.empty(formatNumber(data.radiusKm, lang))}
            </span>
          </span>
          {open ? (
            <span className="flex shrink-0 items-center gap-1 text-base font-medium">
              {copy.close}
              <Icon name="close" className="h-5 w-5" />
            </span>
          ) : (
            <Icon name="next" className="h-5 w-5 rotate-90" />
          )}
        </button>
      </h1>

      <div
        inert={!open}
        onTransitionEnd={(e) => e.target === e.currentTarget && !open && setShown(false)}
        className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          {shown &&
            (data ? (
              <>
                <div className="relative h-[max(46dvh,18rem)]">
                  {/* A new map per kind, so it shows the nearest workers of that kind. */}
                  <PointMap
                    key={kind}
                    center={data.center}
                    points={workers}
                    dotLabel={copy.here}
                    pinOf={pinOf}
                    onSelect={setSelected}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void locate()}
                    className="absolute bottom-3 left-3 flex h-12 items-center gap-2 rounded-xl border border-ink/15 bg-white px-4 text-base font-medium shadow-md transition-colors hover:border-ink/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                  >
                    <Icon name="map" className="h-5 w-5 text-blue-700" />
                    {busy ? copy.locating : copy.myPlace}
                  </button>
                </div>
                <div className="px-4 py-3 text-base leading-6 text-ink-soft">
                  {error && (
                    <p role="alert" className="text-red-700">
                      {copy.old}
                    </p>
                  )}
                  {workers.length > 0 ? (
                    <p>{copy.tapPin}</p>
                  ) : (
                    <p>
                      {homeCopy.noGigsNote}{" "}
                      <Link href={`/jobs/new${kind ? `?work=${kind}` : ""}`} className={TEXT_LINK}>
                        {nav.post}
                      </Link>
                    </p>
                  )}
                </div>
              </>
            ) : error === "location" ? (
              <div className="flex flex-col gap-3 p-4">
                <p role="alert" className="text-base leading-6">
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
            ))}
        </div>
      </div>
      {selected.length > 0 && (
        <WorkerSheet
          workers={selected}
          kindOf={(worker) => kindOf(worker, kind)}
          isOnline={({ workerId }) => data?.workers.some((worker) => worker.workerId === workerId) ?? false}
          onClose={() => setSelected([])}
        />
      )}
    </section>
  );
}
