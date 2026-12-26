"use client";

import { useCallback, useEffect, useState } from "react";
import { isOngoingJob, JobRow } from "@/components/customer/JobRow";
import { EmptyList, LIST } from "@/components/customer/WorkList";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { fetchJobPosts, type JobPost } from "@/lib/api";
import { useLanguage } from "@/lib/language";

/**
 * The customer's job posts, loaded again with every news.
 * shortcut: covers the latest 30, add paging when customers have more.
 */
export function useJobPosts() {
  const { version } = useNotifications();
  const [jobs, setJobs] = useState<JobPost[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    fetchJobPosts()
      .then((list) => {
        setJobs(list);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);
  useEffect(() => load(), [load, version]);

  return { jobs, failed, load };
}

/** The job posts that still run. The others are in past work. */
export function JobList() {
  const [lang] = useLanguage();
  const copy = customerContent[lang].jobs;
  const { jobs, failed, load } = useJobPosts();

  if (!jobs) return <LoadState failed={failed} onRetry={load} />;
  const open = jobs.filter(isOngoingJob);
  if (open.length === 0) return <EmptyList title={copy.none} note={copy.noneNote} />;
  return (
    <ul className={LIST}>
      {open.map((job) => (
        <JobRow key={job.id} job={job} />
      ))}
    </ul>
  );
}
