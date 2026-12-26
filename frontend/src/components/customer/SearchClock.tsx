"use client";

import { useSecondsUntil } from "@/components/worker/WorkerProvider";
import { formatCountdown } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** The search time of a live request, `app.matching.search-minutes` in the backend. */
const SEARCH_SECONDS = 600;

/** Time left to confirm or pay. */
export function Countdown({ label, deadline }: { label: string; deadline: number }) {
  const [lang] = useLanguage();
  const seconds = useSecondsUntil(deadline);
  return (
    <p className="mt-6 flex items-center justify-between gap-4 rounded-xl bg-amber-100 px-5 py-4 text-base text-amber-950">
      {label}
      <span role="timer" className="text-[28px] font-semibold leading-9 tabular-nums">
        {formatCountdown(seconds, lang)}
      </span>
    </p>
  );
}

/** The search time as a ring that runs empty. A replacement search starts with what the first one left over. */
export function SearchClock({ label, deadline }: { label: string; deadline: number }) {
  const [lang] = useLanguage();
  const seconds = useSecondsUntil(deadline);
  return (
    <div className="relative mx-auto mt-8 h-48 w-48">
      <svg viewBox="0 0 100 100" aria-hidden="true" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r="46" fill="none" strokeWidth="4" className="stroke-ink/8" />
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - Math.min(1, seconds / SEARCH_SECONDS)}
          className="stroke-emerald-700 transition-[stroke-dashoffset] duration-500 ease-linear motion-reduce:transition-none"
        />
      </svg>
      <p className="absolute inset-0 flex flex-col items-center justify-center">
        <span role="timer" className="text-4xl font-semibold leading-12 tabular-nums">
          {formatCountdown(seconds, lang)}
        </span>
        <span className="text-sm leading-5 text-ink-soft">{label}</span>
      </p>
    </div>
  );
}
