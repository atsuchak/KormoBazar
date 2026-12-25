"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { KindFilter } from "@/components/customer/KindFilter";
import { Icon } from "@/components/worker/icons";
import { JobCard } from "@/components/worker/JobCard";
import { LoadState, PageTitle } from "@/components/worker/WorkerShell";
import { workerContent } from "@/data/workerContent";
import { fetchJobs, fetchWorkerAccount, type JobItem, type WorkCategory } from "@/lib/api";
import { useLanguage } from "@/lib/language";
import { ownKindsFirst } from "@/lib/trades";

export default function WorkerJobsPage() {
  const [lang] = useLanguage();
  const { jobs: copy, home } = workerContent[lang];
  const router = useRouter();
  const kind = Number(useSearchParams().get("category")) || null;
  const [categories, setCategories] = useState<WorkCategory[]>([]);

  useEffect(() => {
    // Without the kinds the list still works, only the filter is missing.
    fetchWorkerAccount()
      .then((account) => setCategories(ownKindsFirst(account)))
      .catch(() => undefined);
  }, []);

  return (
    <>
      <PageTitle>{copy.title}</PageTitle>
      {/* On phones it stays within thumb reach, just above the raised online button. */}
      <div className="px-5 max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(6.5rem+env(safe-area-inset-bottom))] max-md:z-30 md:pb-4">
        <Link href="/worker/jobs/map" className={`${PRIMARY_BUTTON} h-16 gap-3 text-lg`}>
          <Icon name="map" className="h-7 w-7" />
          {home.nearbyJobs}
        </Link>
      </div>
      {categories.length > 0 && (
        <div className="px-5 pb-4">
          <KindFilter
            categories={categories}
            value={kind}
            onChange={(id) => router.replace(id ? `/worker/jobs?category=${id}` : "/worker/jobs", { scroll: false })}
          />
        </div>
      )}
      {/* A new list per kind, so a slow answer for another kind cannot show up here. */}
      <JobList key={kind} kind={kind} />
      {/* Room to scroll the last job clear of the fixed button. */}
      <div className="h-[calc(4rem+env(safe-area-inset-bottom))] md:hidden" />
    </>
  );
}

function JobList({ kind }: { kind: number | null }) {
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
