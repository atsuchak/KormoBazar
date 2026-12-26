"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { SECONDARY_BUTTON } from "@/components/auth/styles";
import { Dropdown } from "@/components/shared/Dropdown";
import { Icon } from "@/components/worker/icons";
import { JobRow } from "@/components/worker/JobCard";
import { NearbyMap, NearbyResults, useNearbyJobs, type AppliedJobs } from "@/components/worker/NearbyJobs";
import { LoadState, PageTitle } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { workerContent } from "@/data/workerContent";
import { fetchJobs, fetchWorkerAccount, type JobItem, type WorkCategory } from "@/lib/api";
import { categoryName } from "@/lib/format";
import { useLanguage } from "@/lib/language";
import { ownKindsFirst } from "@/lib/trades";

const PATHS = { list: "/worker/jobs", map: "/worker/jobs/map" };
type View = keyof typeof PATHS;

/** Open jobs as a list, or on a map with its own address. A small button leads from the list to the map. */
export function FindWork({ view }: { view: View }) {
  const [lang] = useLanguage();
  const { jobs: copy, map } = workerContent[lang];
  const { kinds, allWork } = customerContent[lang].home;
  const router = useRouter();
  const kind = Number(useSearchParams().get("category")) || null;
  const [categories, setCategories] = useState<WorkCategory[]>([]);
  const [applied, setApplied] = useState<number[]>([]);
  const pathOf = (to: View, id: number | null) => `${PATHS[to]}${id ? `?category=${id}` : ""}`;
  const own = { applied, onApplied: (id: number) => setApplied((ids) => [...ids, id]) };

  useEffect(() => {
    // Without the kinds the list still works, only the filter is missing.
    fetchWorkerAccount()
      .then((account) => setCategories(ownKindsFirst(account)))
      .catch(() => undefined);
  }, []);

  return (
    <>
      {view === "list" ? <PageTitle>{copy.title}</PageTitle> : <PageTitle back={PATHS.list}>{map.title}</PageTitle>}
      <div className="flex items-center gap-3 px-5 pb-4">
        {categories.length > 0 && (
          <div className="min-w-0 flex-1">
            <Dropdown
              label={kinds}
              value={String(kind ?? "")}
              onChange={(id) => router.replace(pathOf(view, Number(id) || null), { scroll: false })}
              options={[
                { value: "", label: allWork },
                ...categories.map((item) => ({ value: String(item.id), label: categoryName(item, lang) })),
              ]}
            />
          </div>
        )}
        {view === "list" && (
          <Link
            href={pathOf("map", kind)}
            className="flex h-13 shrink-0 items-center gap-2 rounded-[20px] border border-ink/10 bg-white px-4 text-base font-semibold text-lagoon-deep transition-colors hover:bg-lagoon-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 max-md:fixed max-md:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] max-md:right-3 max-md:z-30 max-md:shadow-lg max-md:shadow-ink/20"
          >
            <Icon name="map" />
            {map.open}
          </Link>
        )}
      </div>
      {view === "map" ? (
        <JobsOnMap kind={kind} {...own} />
      ) : (
        <>
          {/* A new list per kind, so a slow answer for another kind cannot show up here. */}
          <JobList key={kind} kind={kind} {...own} />
          {/* Room to scroll the last job clear of the map button. */}
          <div className="h-10 md:hidden" />
        </>
      )}
    </>
  );
}

function JobsOnMap({ kind, ...own }: { kind: number | null } & AppliedJobs) {
  const nearby = useNearbyJobs(kind);
  const { load } = nearby;
  useEffect(() => load(), [load]);
  return (
    <div className="pb-6">
      <div className="h-[max(58dvh,18rem)] overflow-hidden rounded-br-[72px] md:mx-5 md:rounded-[28px] md:rounded-br-[72px] [&_.leaflet-bottom]:right-14!">
        <NearbyMap nearby={nearby} />
      </div>
      <NearbyResults nearby={nearby} {...own} />
    </div>
  );
}

function JobList({ kind, applied, onApplied }: { kind: number | null } & AppliedJobs) {
  const [lang] = useLanguage();
  const copy = workerContent[lang].jobs;
  const [jobs, setJobs] = useState<JobItem[] | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback((nextPage: number) => {
    fetchJobs(nextPage, kind)
      .then((data) => {
        setFailed(false);
        setPage(nextPage);
        setHasMore(data.hasMore);
        // New posts can shift pages, so drop rows that are already listed.
        setJobs((prev) => {
          const kept = nextPage === 0 ? [] : (prev ?? []);
          return [...kept, ...data.items.filter((job) => !kept.some((old) => old.id === job.id))];
        });
      })
      .catch(() => setFailed(true));
  }, [kind]);

  useEffect(() => load(0), [load]);

  return (
    <>
      {jobs?.length === 0 && (
        <div className="px-5 py-12 text-center">
          <p className="text-lg font-medium">{copy.empty}</p>
          <p className="mt-1 text-base text-ink-soft">{copy.emptyNote}</p>
        </div>
      )}
      <div className="px-5 pb-6">
        {jobs && jobs.length > 0 && (
          <ul className="divide-y divide-ink/10 border-y border-ink/10">
            {jobs.map((job) => (
              <JobRow key={job.id} job={job} applied={job.applied || applied.includes(job.id)} onApplied={() => onApplied(job.id)} />
            ))}
          </ul>
        )}
        {jobs && hasMore && !failed && (
          <button type="button" onClick={() => load(page + 1)} className={`${SECONDARY_BUTTON} mt-5`}>
            {copy.more}
          </button>
        )}
      </div>
      {(!jobs || failed) && <LoadState failed={failed} onRetry={() => load(jobs ? page + 1 : 0)} />}
    </>
  );
}
