"use client";

import { useCallback, useEffect, useState } from "react";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { isOngoingJob, JobRow } from "@/components/customer/JobRow";
import { NextBooking } from "@/components/customer/NextBooking";
import { RequestRow } from "@/components/customer/RequestRow";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { byUrgency, fetchJobPosts, isOngoing, type JobPost } from "@/lib/api";
import { useLanguage } from "@/lib/language";

const LIST = "-mx-4 divide-y divide-ink/10 border-y border-ink/10 sm:mx-0";
const TITLE = "mb-3 text-[22px] font-semibold leading-8";

/**
 * The customer's bookings, then the job posts: what still runs, or what is over.
 * shortcut: covers the latest 30 of each, add paging when customers have more.
 */
export function WorkList({ past = false }: { past?: boolean }) {
  const [lang] = useLanguage();
  const copy = customerContent[lang];
  const { requests: allRequests, failed, refresh } = useCustomer();
  const { version } = useNotifications();
  const [allJobs, setAllJobs] = useState<JobPost[] | null>(null);
  const [jobsFailed, setJobsFailed] = useState(false);

  const loadJobs = useCallback(() => {
    fetchJobPosts()
      .then((list) => {
        setAllJobs(list);
        setJobsFailed(false);
      })
      .catch(() => setJobsFailed(true));
  }, []);
  useEffect(() => loadJobs(), [loadJobs, version]);

  if (!allRequests || !allJobs) {
    const retry = () => {
      loadJobs();
      void refresh();
    };
    return <LoadState failed={failed || jobsFailed} onRetry={retry} />;
  }

  // The new search stands for a request whose worker cancelled.
  const requests = allRequests.filter((request) => !request.replacedBy && isOngoing(request) !== past);
  if (!past) requests.sort(byUrgency);
  const first = past ? undefined : requests.at(0);
  const later = first ? requests.slice(1) : requests;
  const jobs = allJobs.filter((job) => isOngoingJob(job) !== past);

  if (requests.length + jobs.length === 0) {
    return (
      <div className="mt-4 rounded-2xl border border-ink/10 bg-white p-5 text-center">
        <p className="text-lg font-medium">{past ? copy.requests.noHistory : copy.requests.empty}</p>
        <p className="mt-1 text-base text-ink-soft">{past ? copy.requests.noHistoryNote : copy.requests.emptyNote}</p>
      </div>
    );
  }
  return (
    <>
      {requests.length > 0 && (
        <section>
          <h2 className={`mt-6 ${TITLE}`}>{past ? copy.requests.bookings : copy.home.ongoing}</h2>
          {first && <NextBooking request={first} />}
          {later.length > 0 && (
            <ul className={`${LIST} ${first ? "mt-4" : ""}`}>
              {later.map((request) => (
                <RequestRow key={request.id} request={request} />
              ))}
            </ul>
          )}
        </section>
      )}
      {jobs.length > 0 && (
        <section>
          <h2 className={`mt-10 ${TITLE}`}>{copy.jobs.title}</h2>
          <ul className={LIST}>
            {jobs.map((job) => (
              <JobRow key={job.id} job={job} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
