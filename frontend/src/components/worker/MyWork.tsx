"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { TEXT_LINK } from "@/components/auth/styles";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { useWorker } from "@/components/worker/WorkerProvider";
import { PageTitle } from "@/components/worker/WorkerShell";
import { workerContent } from "@/data/workerContent";
import { fetchRentals, fetchWork, type JobApplication, type Rental, type WorkList } from "@/lib/api";
import { isPast } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** Still without an answer. When the work starts without one, there will be none. */
export const isWaiting = ({ status, startAt }: JobApplication) => status === "PENDING" && !isPast(startAt);

/** Work, applications and rented out machines, for the three parts of My work. */
export function useMyWork() {
  const { home } = useWorker();
  const { version } = useNotifications();
  const [data, setData] = useState<(WorkList & { rentals: Rental[] }) | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    Promise.all([fetchWork(), fetchRentals()])
      .then(([work, rentals]) => {
        setData({ ...work, rentals });
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);
  // Reload when something changed while the screen is open.
  const currentKey = `${home?.current?.id}-${home?.current?.status}-${version}`;
  useEffect(() => load(), [load, currentKey]);

  return { data, failed, load };
}

/** The top of My work with its three parts, each with its own address. */
export function MyWorkTitle({ open }: { open: "ongoing" | "applications" | "history" }) {
  const [lang] = useLanguage();
  const { work, applications } = workerContent[lang];
  const tabs = [
    { key: "ongoing", href: "/worker/ongoing", label: work.tab },
    { key: "applications", href: "/worker/applications", label: applications.tab },
    { key: "history", href: "/worker/history", label: work.past },
  ];
  return (
    <>
      <PageTitle>{work.title}</PageTitle>
      <nav aria-label={work.title} className="mx-5 mb-5 flex gap-7 border-b border-ink/10">
        {tabs.map(({ key, href, label }) => (
          <Link
            key={key}
            href={href}
            replace
            aria-current={key === open ? "page" : undefined}
            className={`-mb-px flex h-12 items-center border-b-[3px] pt-[3px] text-lg transition-colors focus-visible:outline-2 focus-visible:outline-emerald-700 ${
              key === open ? "border-clay font-semibold" : "border-transparent text-ink-soft hover:text-ink"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}

export function RowGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-[22px] font-semibold leading-8">{title}</h2>
      <ul className="divide-y divide-ink/10 border-y border-ink/10">{children}</ul>
    </section>
  );
}

/** Nothing here yet, with the way to open jobs. */
export function NoWork({ children }: { children: ReactNode }) {
  const [lang] = useLanguage();
  return (
    <div className="px-5 py-12 text-center text-lg">
      <p>{children}</p>
      <Link href="/worker/jobs" className={`mx-auto mt-2 flex h-12 w-fit items-center ${TEXT_LINK}`}>
        {workerContent[lang].nav.jobs}
      </Link>
    </div>
  );
}
