"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { JobRow } from "@/components/customer/JobRow";
import { RequestRow } from "@/components/customer/RequestRow";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { fetchJobPosts, type JobPost } from "@/lib/api";
import { useLanguage } from "@/lib/language";

const LIST = "divide-y divide-ink/8 overflow-hidden rounded-2xl border border-ink/10 bg-white";

export default function CustomerRequestsPage() {
  const [lang] = useLanguage();
  const copy = customerContent[lang];
  const { requests: all, failed, refresh } = useCustomer();
  const requests = all?.filter(({ status, replacedBy }) => status !== "COMPLETED" && !replacedBy);
  const { version } = useNotifications();
  const [jobs, setJobs] = useState<JobPost[] | null>(null);
  const [jobsFailed, setJobsFailed] = useState(false);

  const loadJobs = useCallback(() => {
    fetchJobPosts()
      .then((list) => {
        setJobs(list);
        setJobsFailed(false);
      })
      .catch(() => setJobsFailed(true));
  }, []);
  useEffect(() => loadJobs(), [loadJobs, version]);

  const retry = () => {
    loadJobs();
    void refresh();
  };

  return (
    <div className="mx-auto max-w-3xl max-lg:pb-16">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-[28px] font-semibold leading-10">{copy.nav.work}</h1>
        <Link href="/requests/history" className={`flex h-11 items-center text-base ${TEXT_LINK}`}>
          {copy.requests.history}
        </Link>
      </div>
      {!requests || !jobs ? (
        <LoadState failed={failed || jobsFailed} onRetry={retry} />
      ) : (
        <>
          {requests.length + jobs.length === 0 && (
            <div className="mt-4 rounded-2xl border border-ink/10 bg-white p-5">
              <p className="text-lg font-medium">{copy.requests.empty}</p>
              <p className="mt-1 text-base text-ink-soft">{copy.requests.emptyNote}</p>
            </div>
          )}
          {jobs.length > 0 && (
            <section>
              <h2 className="mb-3 mt-4 text-xl font-medium leading-8">{copy.jobs.title}</h2>
              <ul className={LIST}>
                {jobs.map((job) => (
                  <JobRow key={job.id} job={job} />
                ))}
              </ul>
            </section>
          )}
          {requests.length > 0 && (
            <section>
              <h2 className="mb-3 mt-6 text-xl font-medium leading-8">{copy.requests.bookings}</h2>
              <ul className={LIST}>
                {requests.map((request) => (
                  <RequestRow key={request.id} request={request} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      {/* Right above the bottom bar of the phone. Computers have both in the sidebar. */}
      <div className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 lg:hidden">
        <div className="mx-auto flex max-w-3xl gap-3 px-4 py-3 sm:px-8">
          <Link href="/jobs/new" className={`${SECONDARY_BUTTON} whitespace-nowrap px-2!`}>
            {copy.nav.post}
          </Link>
          <Link href="/requests/new" className={`${PRIMARY_BUTTON} whitespace-nowrap px-2!`}>
            {copy.nav.request}
          </Link>
        </div>
      </div>
    </div>
  );
}
