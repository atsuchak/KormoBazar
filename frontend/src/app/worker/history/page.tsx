"use client";

import Link from "next/link";
import { DayMark } from "@/components/customer/RequestRow";
import { isOpenRental, rentalStatus } from "@/components/machines/MachineParts";
import { ApplicationRow } from "@/components/worker/ApplicationRow";
import { isWaiting, MyWorkTitle, NoWork, useMyWork } from "@/components/worker/MyWork";
import { isWorkOver, workState } from "@/components/worker/WorkCard";
import { LoadState } from "@/components/worker/WorkerShell";
import { workerContent } from "@/data/workerContent";
import { formatMoney, workName } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** Everything that is over, the latest first: work, rented out machines and applications that did not work out. */
export default function WorkerHistoryPage() {
  const [lang] = useLanguage();
  const { data, failed, load } = useMyWork();

  const rows = data
    ? [
        ...data.requests
          .filter(isWorkOver)
          .map((item) => ({
            startAt: item.startAt,
            row: (
              <PastRow
                key={`work-${item.id}`}
                href={`/worker/bookings/${item.id}`}
                startAt={item.startAt}
                title={workName(item, lang)}
                person={item.customerName ?? item.area}
                state={workState(item, lang).text}
                amount={item.offerAmount}
              />
            ),
          })),
        ...data.rentals
          .filter((rental) => !isOpenRental(rental))
          .map((rental) => ({
            startAt: rental.startAt,
            row: (
              <PastRow
                key={`rental-${rental.id}`}
                href={`/worker/rentals/${rental.id}`}
                startAt={rental.startAt}
                title={rental.machineName}
                person={rental.otherName}
                state={rentalStatus(rental, lang)}
                amount={rental.price}
              />
            ),
          })),
        ...data.applications
          // One with a booking is already here or under ongoing.
          .filter((item) => !isWaiting(item) && item.bookingId === null)
          .map((item) => ({
            startAt: item.startAt,
            row: <ApplicationRow key={`application-${item.id}`} item={item} lead={<DayMark iso={item.startAt} quiet />} onApplied={load} />,
          })),
      ].sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt))
    : [];

  return (
    <>
      <MyWorkTitle open="history" />
      {data && rows.length === 0 && <NoWork>{workerContent[lang].work.pastEmpty}</NoWork>}
      {rows.length > 0 && <ul className="mx-5 mb-6 divide-y divide-ink/10 border-b border-ink/10">{rows.map(({ row }) => row)}</ul>}
      {(!data || failed) && <LoadState failed={failed} onRetry={load} />}
    </>
  );
}

interface PastRowProps {
  href: string;
  startAt: string;
  title: string;
  person: string | null;
  state: string;
  amount: number;
}

function PastRow({ href, startAt, title, person, state, amount }: PastRowProps) {
  const [lang] = useLanguage();
  return (
    <li>
      <Link href={href} className="flex min-h-18 items-center gap-3 rounded-lg py-4 text-ink-soft transition-colors hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700">
        <DayMark iso={startAt} quiet />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-medium leading-6">{title}</span>
          <span className="block truncate text-sm leading-5">{person}</span>
          <span className="block text-sm leading-5">{state}</span>
        </span>
        <span className="shrink-0 text-base leading-6 tabular-nums">{formatMoney(amount, lang)}</span>
      </Link>
    </li>
  );
}
