"use client";

import { useCustomer } from "@/components/customer/CustomerProvider";
import { useJobPosts } from "@/components/customer/JobList";
import { isOngoingJob, JobRow } from "@/components/customer/JobRow";
import { RequestRow } from "@/components/customer/RequestRow";
import { EmptyList, LIST } from "@/components/customer/WorkList";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { isOngoing } from "@/lib/api";
import { useLanguage } from "@/lib/language";

/** Bookings and job posts that are over, in one list with the latest first. */
export function PastWork() {
  const [lang] = useLanguage();
  const copy = customerContent[lang].requests;
  const { requests, failed, refresh } = useCustomer();
  const { jobs, failed: jobsFailed, load } = useJobPosts();

  if (!requests || !jobs) {
    const retry = () => {
      load();
      void refresh();
    };
    return <LoadState failed={failed || jobsFailed} onRetry={retry} />;
  }

  const rows = [
    // The new search stands for a request whose worker cancelled.
    ...requests
      .filter((request) => !request.replacedBy && !isOngoing(request))
      .map((request) => ({ startAt: request.startAt, row: <RequestRow key={`request-${request.id}`} request={request} /> })),
    ...jobs.filter((job) => !isOngoingJob(job)).map((job) => ({ startAt: job.startAt, row: <JobRow key={`job-${job.id}`} job={job} /> })),
  ].sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt));

  if (rows.length === 0) return <EmptyList title={copy.noHistory} note={copy.noHistoryNote} />;
  return <ul className={LIST}>{rows.map(({ row }) => row)}</ul>;
}
