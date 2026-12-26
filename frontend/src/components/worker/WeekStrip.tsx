"use client";

import { useState } from "react";
import { DaySheet } from "@/components/worker/DaySheet";
import { workState } from "@/components/worker/WorkCard";
import { workerContent } from "@/data/workerContent";
import type { Rental, WorkItem } from "@/lib/api";
import { formatDay, formatNumber, isPast } from "@/lib/format";
import { useLanguage } from "@/lib/language";

const DAYS = 7;
/** Hours a column shows. Work outside of them sits at its edge. */
const FIRST_HOUR = 6;
const LAST_HOUR = 22;
/** Part of a column, so short work can still be seen. */
const MIN_PART = 0.12;

/** Rentals that take up their days: agreed, running or over as planned. */
const RENTAL_SHOWN: Rental["status"][] = [
  "AWAITING_PAYMENT", "CONFIRMED", "HANDOVER_SUBMITTED", "IN_USE", "RETURN_SUBMITTED", "DISPUTED", "COMPLETED",
];

/** Lighter than work, which can lie on top of a rental that takes the whole day. */
function rentalTint({ status, endAt }: Rental): string {
  if (status === "COMPLETED") return "bg-ink/10";
  return status === "IN_USE" || (status === "CONFIRMED" && !isPast(endAt)) ? "bg-lagoon/30" : "bg-amber-400/50";
}

/** The next days as columns. Each block is accepted work or a rented machine, placed by its hours. A tap on a day opens it in short. */
export function WeekStrip({ items, rentals }: { items: WorkItem[]; rentals: Rental[] }) {
  const [lang] = useLanguage();
  const copy = workerContent[lang].home;
  const [opened, setOpened] = useState<number | null>(null);
  const today = new Date();
  const weekday = new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { weekday: "short" });

  const days = Array.from({ length: DAYS }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const next = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i + 1);
    const partOf = (iso: string) => {
      const hours = (Math.min(next.getTime(), Math.max(date.getTime(), Date.parse(iso))) - date.getTime()) / 3_600_000;
      return Math.min(1, Math.max(0, (hours - FIRST_HOUR) / (LAST_HOUR - FIRST_HOUR)));
    };
    const onDay = ({ startAt, endAt }: WorkItem | Rental) => new Date(startAt) < next && new Date(endAt) > date;
    const place = ({ startAt, endAt }: WorkItem | Rental) => {
      const top = Math.min(1 - MIN_PART, partOf(startAt));
      const height = Math.max(MIN_PART, partOf(endAt) - top);
      return { top: `calc(${top * 100}% + 4px)`, height: `calc(${height * 100}% - 8px)` };
    };
    const work = items.filter((item) => item.status !== "REQUESTED" && item.status !== "CANCELLED" && onDay(item));
    const rented = rentals.filter((rental) => RENTAL_SHOWN.includes(rental.status) && onDay(rental));
    return { date, work, rented, place, count: work.length + rented.length };
  });

  const shown = opened === null ? null : days[opened];

  return (
    <>
      <ol className="flex gap-1.5">
        {days.map(({ date, work, rented, place, count }, i) => (
          <li key={date.getTime()} className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setOpened(i)}
              aria-label={`${formatDay(date, lang)}: ${copy.daysWork(formatNumber(count, lang))}`}
              className="block w-full rounded-[16px] text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <span className={`relative block h-28 overflow-hidden rounded-[16px] ${i === 0 ? "bg-lagoon-tint" : "bg-ink/5"}`}>
                {rented.map((rental) => (
                  <span key={rental.id} className={`absolute inset-x-1 rounded-[12px] ${rentalTint(rental)}`} style={place(rental)} />
                ))}
                {work.map((item) => (
                  <span
                    key={item.id}
                    className={`absolute inset-x-1 rounded-[12px] ${
                      item.status === "COMPLETED" ? "bg-ink/20" : workState(item, lang).waiting ? "bg-amber-400" : "bg-lagoon"
                    }`}
                    style={place(item)}
                  />
                ))}
              </span>
              <span className="mt-2 block text-[13px] leading-5 text-ink-soft">{weekday.format(date)}</span>
              <span
                className={`mx-auto flex h-8 w-8 items-center justify-center rounded-[11px] text-base font-semibold tabular-nums ${
                  i === 0 ? "bg-lagoon text-white" : ""
                }`}
              >
                {formatNumber(date.getDate(), lang)}
              </span>
            </button>
          </li>
        ))}
      </ol>
      {shown && (
        <DaySheet date={shown.date} items={shown.work} rentals={shown.rented} onClose={() => setOpened(null)} />
      )}
    </>
  );
}
