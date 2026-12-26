"use client";

import Link from "next/link";
import { isOpenRental, ownerMeetsAt, rentalColor, rentalStatus } from "@/components/machines/MachineParts";
import { MyWorkTitle, NoWork, RowGroup, useMyWork } from "@/components/worker/MyWork";
import { isWorkOver, workState } from "@/components/worker/WorkCard";
import { LoadState } from "@/components/worker/WorkerShell";
import { machineContent } from "@/data/machineContent";
import { workerContent } from "@/data/workerContent";
import type { Rental, WorkItem } from "@/lib/api";
import { formatDay, formatMoney, formatNumber, formatTime, toDateInput, workName } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** Accepted work and rented out machines that are not over, under their days. */
export default function WorkerOngoingPage() {
  const [lang] = useLanguage();
  const { data, failed, load } = useMyWork();

  const items = data
    ? [
        ...data.requests.filter((item) => !isWorkOver(item)).map((work) => ({ at: new Date(work.startAt), work, rental: null })),
        ...data.rentals.filter(isOpenRental).map((rental) => ({ at: ownerMeetsAt(rental), work: null, rental })),
      ].sort((a, b) => a.at.getTime() - b.at.getTime())
    : [];
  const today = toDateInput(new Date());
  const days = new Map<string, typeof items>();
  for (const item of items) {
    const start = toDateInput(item.at);
    // What is left from an earlier day still needs something today.
    const day = start < today ? today : start;
    days.set(day, [...(days.get(day) ?? []), item]);
  }

  return (
    <>
      <MyWorkTitle open="ongoing" />
      {data && items.length === 0 && <NoWork>{workerContent[lang].work.empty}</NoWork>}
      <div className="flex flex-col gap-8 px-5 pb-6">
        {[...days].map(([day, list]) => (
          <RowGroup key={day} title={formatDay(new Date(`${day}T00:00`), lang)}>
            {list.map(({ at, work, rental }) => {
              const earlier = toDateInput(at) < day;
              return work ? (
                <WorkRow key={`work-${work.id}`} item={work} earlier={earlier} />
              ) : (
                <RentalRow key={`rental-${rental.id}`} rental={rental} earlier={earlier} />
              );
            })}
          </RowGroup>
        ))}
      </div>
      {(!data || failed) && <LoadState failed={failed} onRetry={load} />}
    </>
  );
}

const ROW =
  "flex min-h-18 items-start gap-3 rounded-lg py-4 transition-colors hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700";

/** Led by its time. `earlier` also names the day, for work that started before today. */
function WorkRow({ item, earlier }: { item: WorkItem; earlier: boolean }) {
  const [lang] = useLanguage();
  const start = new Date(item.startAt);
  const { text, waiting } = workState(item, lang);
  return (
    <li>
      <Link href={`/worker/bookings/${item.id}`} className={ROW}>
        <span className="w-26 shrink-0 whitespace-nowrap text-lg font-semibold leading-6 tabular-nums">
          {earlier && <span className="block text-sm font-normal leading-5 text-ink-soft">{formatDay(start, lang)}</span>}
          {formatTime(start, lang)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-semibold leading-6">{workName(item, lang)}</span>
          <span className="block truncate text-sm leading-5 text-ink-soft">{item.address ?? item.area}</span>
          <span className={`mt-1 block text-sm font-medium leading-5 ${waiting ? "text-amber-800" : "text-emerald-800"}`}>{text}</span>
        </span>
        <span className="shrink-0 text-base font-semibold leading-6 tabular-nums">{formatMoney(item.offerAmount, lang)}</span>
      </Link>
    </li>
  );
}

/** Led by the time of the handover or the return, or by its length when it is rented by the day. */
function RentalRow({ rental, earlier }: { rental: Rental; earlier: boolean }) {
  const [lang] = useLanguage();
  const at = ownerMeetsAt(rental);
  return (
    <li>
      <Link href={`/worker/rentals/${rental.id}`} className={ROW}>
        <span className="w-26 shrink-0 whitespace-nowrap text-lg font-semibold leading-6 tabular-nums">
          {earlier && <span className="block text-sm font-normal leading-5 text-ink-soft">{formatDay(at, lang)}</span>}
          {rental.rentUnit === "HOURLY" ? formatTime(at, lang) : machineContent[lang].count.DAILY(formatNumber(rental.units, lang))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-semibold leading-6">{rental.machineName}</span>
          <span className="block truncate text-sm leading-5 text-ink-soft">{rental.otherName}</span>
          <span className={`mt-1 block text-sm font-medium leading-5 ${rentalColor(rental)}`}>{rentalStatus(rental, lang)}</span>
        </span>
        <span className="shrink-0 text-base font-semibold leading-6 tabular-nums">{formatMoney(rental.price, lang)}</span>
      </Link>
    </li>
  );
}
