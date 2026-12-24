"use client";

import { BackLink } from "@/components/customer/BackLink";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { RequestRow } from "@/components/customer/RequestRow";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { useLanguage } from "@/lib/language";

/** shortcut: shows completed work within the latest 30 requests, add paging when customers have more. */
export default function CustomerHistoryPage() {
  const [lang] = useLanguage();
  const copy = customerContent[lang].requests;
  const { requests, failed, refresh } = useCustomer();
  const done = requests?.filter(({ status }) => status === "COMPLETED");

  return (
    <div className="mx-auto max-w-3xl">
      <BackLink href="/requests" />
      <h1 className="mb-4 text-[28px] font-semibold leading-10">{copy.history}</h1>
      {!done ? (
        <LoadState failed={failed} onRetry={() => void refresh()} />
      ) : done.length === 0 ? (
        <p className="rounded-2xl border border-ink/10 bg-white p-5 text-base text-ink-soft">{copy.noHistory}</p>
      ) : (
        <ul className="divide-y divide-ink/8 overflow-hidden rounded-2xl border border-ink/10 bg-white">
          {done.map((request) => (
            <RequestRow key={request.id} request={request} />
          ))}
        </ul>
      )}
    </div>
  );
}
