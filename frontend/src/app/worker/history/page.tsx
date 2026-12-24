"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { TEXT_LINK } from "@/components/auth/styles";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { LiveWorkCard, WorkCard } from "@/components/worker/WorkCard";
import { useWorker } from "@/components/worker/WorkerProvider";
import { LoadState, PageTitle } from "@/components/worker/WorkerShell";
import { workerContent } from "@/data/workerContent";
import { fetchWork, type JobApplication, type WorkList } from "@/lib/api";
import { useLanguage } from "@/lib/language";

const STATUS_KEY = { PENDING: "pending", ACCEPTED: "accepted", REJECTED: "rejected" } as const satisfies Record<
  JobApplication["status"],
  string
>;

export default function WorkerHistoryPage() {
  const [lang] = useLanguage();
  const { work: copy, home: homeCopy, nav } = workerContent[lang];
  const { home, refresh } = useWorker();
  const { version } = useNotifications();
  const [data, setData] = useState<{ list: WorkList; receivedAt: number } | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    fetchWork()
      .then((list) => {
        setData({ list, receivedAt: Date.now() });
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  // Reload when something changed while this screen is open.
  const currentKey = `${home?.current?.id}-${home?.current?.status}-${version}`;
  useEffect(() => load(), [load, currentKey]);

  if (!data) {
    return (
      <>
        <PageTitle back="/worker/more">{copy.title}</PageTitle>
        <LoadState failed={failed} onRetry={load} />
      </>
    );
  }

  const { requests, applications } = data.list;
  const done = requests.filter(({ status }) => status === "COMPLETED");
  const onAnswered = (list: WorkList) => {
    setData({ list, receivedAt: Date.now() });
    refresh();
  };

  return (
    <>
      <PageTitle back="/worker/more">{copy.title}</PageTitle>
      {requests.length + applications.length === 0 && (
        <p className="px-5 py-12 text-center text-lg">
          {copy.empty}
          <Link href="/worker/jobs" className={`mt-3 block ${TEXT_LINK}`}>
            {nav.jobs}
          </Link>
        </p>
      )}
      <div className="flex flex-col gap-3 px-5 pb-6">
        {requests
          .filter(({ status }) => status !== "COMPLETED")
          .map((item) => (
            <LiveWorkCard key={item.id} item={item} receivedAt={data.receivedAt} onAnswered={onAnswered} />
          ))}
        {done.length > 0 && <h2 className="mt-5 text-lg font-semibold">{homeCopy.recent}</h2>}
        {done.map((item) => (
          <LiveWorkCard key={item.id} item={item} receivedAt={data.receivedAt} onAnswered={onAnswered} />
        ))}
        {applications.length > 0 && <h2 className="mt-5 text-lg font-semibold">{copy.applications}</h2>}
        {applications.map((item) => (
          <WorkCard
            key={item.id}
            title={item.title}
            category={item.category}
            amount={item.wage}
            area={item.area}
            startAt={item.startAt}
            endAt={item.endAt}
          >
            <p
              className={`mt-3 border-t border-ink/10 pt-3 text-base ${
                item.status === "ACCEPTED" ? "font-medium text-emerald-800" : "text-ink-soft"
              }`}
            >
              {copy[STATUS_KEY[item.status]]}
            </p>
          </WorkCard>
        ))}
      </div>
    </>
  );
}
