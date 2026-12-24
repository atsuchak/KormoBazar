"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { WorkerCard } from "@/components/customer/WorkerCard";
import { PointMap } from "@/components/shared/PointMap";
import { Icon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { workerContent } from "@/data/workerContent";
import { ApiError, fetchWorkerMap, type MapWorker, type WorkerMapData } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";
import { getPoint } from "@/lib/location";

const isOnline = ({ online }: MapWorker) => online;

/** Workers around the customer: how many there are, and a map that opens with the button. */
export function NearbyWorkers({ hasSavedPlace }: { hasSavedPlace: boolean }) {
  const [lang] = useLanguage();
  const { home: copy, map: mapCopy } = customerContent[lang];
  const { retry } = workerContent[lang].common;
  const [data, setData] = useState<WorkerMapData | null>(null);
  const [selected, setSelected] = useState<MapWorker[]>([]);
  const [error, setError] = useState<"location" | "failed" | null>(null);
  const [open, setOpen] = useState(false);

  const load = useCallback((askPhone: boolean) => {
    (askPhone ? getPoint() : Promise.resolve(null))
      .then(fetchWorkerMap)
      .then((map) => {
        setSelected([]);
        setData(map);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError && err.status === 400 ? "location" : "failed"));
  }, []);

  // The saved place is enough for the counts, so nobody is asked for their location before they tap.
  useEffect(() => {
    if (hasSavedPlace) load(false);
  }, [hasSavedPlace, load]);

  const toggle = () => {
    if (!open && !data) load(!hasSavedPlace);
    setOpen(!open);
  };
  const online = data?.workers.filter(isOnline).length ?? 0;

  return (
    <section aria-labelledby="nearby-title" className="overflow-hidden rounded-3xl border border-ink/10 bg-white">
      <div className="flex flex-col gap-4 bg-[#006045] p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div aria-live="polite">
          <h2 id="nearby-title" className="text-2xl font-semibold leading-9">
            {data ? copy.found(formatNumber(data.workers.length, lang)) : copy.nearby}
          </h2>
          <p className="text-base leading-6 text-white/85">
            {data ? copy.onlineCount(formatNumber(online, lang)) : copy.nearbyNote}
          </p>
        </div>
        <button
          type="button"
          aria-expanded={open}
          onClick={toggle}
          className="flex h-13 shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 text-base font-semibold text-ink transition-colors hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Icon name="map" />
          {open ? copy.closeMap : copy.nearby}
        </button>
      </div>

      {open &&
        (data ? (
          <>
            <div className="h-[max(44dvh,18rem)]">
              <PointMap
                center={data.center}
                points={data.workers}
                dotLabel={mapCopy.here}
                isStrong={isOnline}
                onSelect={setSelected}
              />
            </div>
            <div className="p-5">
              <ul className="flex flex-wrap gap-x-5 gap-y-1 text-base">
                {[
                  ["bg-emerald-700", mapCopy.online],
                  ["bg-stone-500", mapCopy.offline],
                  ["bg-blue-700", mapCopy.me],
                ].map(([color, label]) => (
                  <li key={label} className="flex items-center gap-2">
                    <span className={`h-4 w-4 rounded-full ${color}`} />
                    {label}
                  </li>
                ))}
                <li className="text-ink-soft">{mapCopy.privacy}</li>
              </ul>
              <div aria-live="polite" className="mt-4">
                {selected.length > 0 ? (
                  <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {selected.map((worker) => (
                      <li key={worker.workerId}>
                        <WorkerCard worker={worker} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-base text-ink-soft">{data.workers.length > 0 ? mapCopy.tapDot : mapCopy.empty}</p>
                )}
              </div>
            </div>
          </>
        ) : error === "location" ? (
          <div className="flex flex-col gap-3 p-5 sm:max-w-md">
            <p role="alert" className="text-base leading-6">
              {mapCopy.location}
            </p>
            <Link href="/profile" className={PRIMARY_BUTTON}>
              {mapCopy.setLocation}
            </Link>
            <button type="button" onClick={() => load(true)} className={SECONDARY_BUTTON}>
              {retry}
            </button>
          </div>
        ) : (
          <LoadState failed={error !== null} onRetry={() => load(!hasSavedPlace)} />
        ))}
    </section>
  );
}
