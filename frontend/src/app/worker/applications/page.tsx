"use client";

import { ApplicationRow } from "@/components/worker/ApplicationRow";
import { isWaiting, MyWorkTitle, NoWork, useMyWork } from "@/components/worker/MyWork";
import { LoadState } from "@/components/worker/WorkerShell";
import { workerContent } from "@/data/workerContent";
import { useLanguage } from "@/lib/language";

/** Applications that still wait for the customer. An answer moves them to the ongoing or to the past work. */
export default function WorkerApplicationsPage() {
  const [lang] = useLanguage();
  const { data, failed, load } = useMyWork();
  const waiting = data?.applications.filter(isWaiting) ?? [];

  return (
    <>
      <MyWorkTitle open="applications" />
      {data && waiting.length === 0 && <NoWork>{workerContent[lang].applications.empty}</NoWork>}
      {waiting.length > 0 && (
        <ul className="mx-5 mb-6 divide-y divide-ink/10 border-b border-ink/10">
          {waiting.map((item) => (
            <ApplicationRow key={item.id} item={item} onApplied={load} />
          ))}
        </ul>
      )}
      {(!data || failed) && <LoadState failed={failed} onRetry={load} />}
    </>
  );
}
