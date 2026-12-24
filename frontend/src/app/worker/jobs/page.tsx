"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { Icon } from "@/components/worker/icons";
import { JobCard } from "@/components/worker/JobCard";
import { LoadState, PageTitle } from "@/components/worker/WorkerShell";
import { workerContent } from "@/data/workerContent";
import { fetchJobs, type JobItem } from "@/lib/api";
import { useLanguage } from "@/lib/language";

export default function WorkerJobsPage() {
  const [lang] = useLanguage();
  const { jobs: copy, home } = workerContent[lang];
  const [jobs, setJobs] = useState<JobItem[] | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback((nextPage: number) => {
    fetchJobs(nextPage)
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
  }, []);

  useEffect(() => load(0), [load]);

  return (
    <>
      <PageTitle>{copy.title}</PageTitle>
      <div className="px-5 pb-4">
        <Link href="/worker/jobs/map" className={`${PRIMARY_BUTTON} h-16 gap-3 text-lg`}>
          <Icon name="map" className="h-7 w-7" />
          {home.nearbyJobs}
        </Link>
      </div>
      {jobs?.length === 0 && (
        <div className="px-5 py-12 text-center">
          <p className="text-lg font-medium">{copy.empty}</p>
          <p className="mt-1 text-base text-ink-soft">{copy.emptyNote}</p>
        </div>
      )}
      <div className="flex flex-col gap-3 px-5 pb-6">
        {jobs?.map((job) => (
          <JobCard key={job.id} job={job} />
        ))}
        {jobs && hasMore && !failed && (
          <button type="button" onClick={() => load(page + 1)} className={SECONDARY_BUTTON}>
            {copy.more}
          </button>
        )}
      </div>
      {(!jobs || failed) && <LoadState failed={failed} onRetry={() => load(jobs ? page + 1 : 0)} />}
    </>
  );
}
