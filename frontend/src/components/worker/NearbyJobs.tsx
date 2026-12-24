"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { PointMap } from "@/components/shared/PointMap";
import { JobCard } from "@/components/worker/JobCard";
import { LoadState } from "@/components/worker/WorkerShell";
import { SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { workerContent } from "@/data/workerContent";
import { ApiError, fetchJobMap, type JobMapData, type MapJob } from "@/lib/api";
import { useLanguage } from "@/lib/language";
import { getPoint } from "@/lib/location";

/** Open jobs around the worker, shared by the map and the cards below it. */
export function useNearbyJobs() {
  const [data, setData] = useState<JobMapData | null>(null);
  const [selected, setSelected] = useState<MapJob[]>([]);
  const [error, setError] = useState<"location" | "failed" | null>(null);

  const load = useCallback(() => {
    getPoint()
      .then((point) => fetchJobMap(point))
      .then((map) => {
        setSelected([]);
        setData(map);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError && err.status === 400 ? "location" : "failed"));
  }, []);

  return { data, selected, setSelected, error, load };
}

type NearbyJobs = ReturnType<typeof useNearbyJobs>;

/** Fills the height of its parent. */
export function NearbyMap({ nearby }: { nearby: NearbyJobs }) {
  const [lang] = useLanguage();
  const { map: copy, notices, common } = workerContent[lang];
  const { data, setSelected, error, load } = nearby;

  if (data) {
    return (
      <PointMap
        center={data.center}
        points={data.jobs}
        zones={data.hotZones}
        dotLabel={copy.jobsHere}
        onSelect={setSelected}
      />
    );
  }
  if (error !== "location") return <LoadState failed={error !== null} onRetry={load} />;
  return (
    <div className="px-5 py-8">
      <p role="alert" className="mb-4 text-base leading-6">
        {notices.location}
      </p>
      <button type="button" onClick={load} className={SECONDARY_BUTTON}>
        {common.retry}
      </button>
      <Link href="/worker/profile" className={`mt-3 flex h-12 items-center justify-center ${TEXT_LINK}`}>
        {copy.setArea}
      </Link>
    </div>
  );
}

/** What the map colors mean, then the jobs at the tapped dot. */
export function NearbyResults({ nearby }: { nearby: NearbyJobs }) {
  const [lang] = useLanguage();
  const { map: copy, jobs: jobsCopy } = workerContent[lang];
  const { data, selected } = nearby;
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selected.length > 0) listRef.current?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  if (!data) return null;
  return (
    <>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 px-5 py-3 text-base">
        <li className="flex items-center gap-2">
          <span className="h-4 w-4 rounded-full bg-emerald-700" />
          {copy.job}
        </li>
        <li className="flex items-center gap-2">
          <span className="h-5 w-5 rounded-full border-2 border-orange-700 bg-orange-500/25" />
          {copy.busy}
        </li>
        <li className="flex items-center gap-2">
          <span className="h-4 w-4 rounded-full bg-blue-700" />
          {copy.me}
        </li>
      </ul>
      <div ref={listRef} aria-live="polite" className="flex scroll-mb-32 flex-col gap-3 px-5">
        {selected.length > 0 ? (
          selected.map(({ job }) => <JobCard key={job.id} job={job} />)
        ) : (
          <p className="text-base text-ink-soft">{data.jobs.length > 0 ? copy.tapDot : jobsCopy.empty}</p>
        )}
      </div>
    </>
  );
}
