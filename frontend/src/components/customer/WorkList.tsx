"use client";

import { useCustomer } from "@/components/customer/CustomerProvider";
import { NextBooking } from "@/components/customer/NextBooking";
import { RequestRow } from "@/components/customer/RequestRow";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { byUrgency, isOngoing } from "@/lib/api";
import { useLanguage } from "@/lib/language";

/** Open rows of work, up to the edges of a phone. */
export const LIST = "-mx-4 divide-y divide-ink/10 border-y border-ink/10 sm:mx-0";

/** A list without entries, with what would put one there. */
export function EmptyList({ title, note }: { title: string; note: string }) {
  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-5 text-center">
      <p className="text-lg font-medium">{title}</p>
      <p className="mt-1 text-base text-ink-soft">{note}</p>
    </div>
  );
}

/**
 * The customer's bookings that still run, the most urgent one as a card.
 * shortcut: covers the latest 30, add paging when customers have more.
 */
export function WorkList() {
  const [lang] = useLanguage();
  const copy = customerContent[lang].requests;
  const { requests: allRequests, failed, refresh } = useCustomer();

  if (!allRequests) return <LoadState failed={failed} onRetry={() => void refresh()} />;

  // The new search stands for a request whose worker cancelled.
  const requests = allRequests.filter((request) => !request.replacedBy && isOngoing(request)).sort(byUrgency);
  if (requests.length === 0) return <EmptyList title={copy.empty} note={copy.emptyNote} />;

  const [first, ...later] = requests;
  return (
    <>
      <NextBooking request={first} />
      {later.length > 0 && (
        <ul className={`${LIST} mt-4`}>
          {later.map((request) => (
            <RequestRow key={request.id} request={request} />
          ))}
        </ul>
      )}
    </>
  );
}
