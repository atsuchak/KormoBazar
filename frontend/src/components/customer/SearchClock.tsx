"use client";

import { TapeBar } from "@/components/Tape";
import { useSecondsUntil } from "@/components/worker/WorkerProvider";
import { formatCountdown } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** The search time of a live request, `app.matching.search-minutes` in the backend. */
export const SEARCH_SECONDS = 600;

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

interface TimeLeftProps {
  label: string;
  deadline: number;
  /** The whole time in seconds, where it is known. A replacement search starts with what the first one left over. */
  total: number;
}

/** Time that runs out, on a measuring tape. For a teal surface. */
export function TimeLeft({ label, deadline, total }: TimeLeftProps) {
  const [lang] = useLanguage();
  const seconds = useSecondsUntil(deadline);
  return (
    <div className="mt-5">
      <p className="flex items-baseline justify-between gap-4 text-base leading-6 text-ink-soft">
        {label}
        <span role="timer" className="text-[40px] font-semibold leading-[1.2] tabular-nums text-ink">
          {formatCountdown(seconds, lang)}
        </span>
      </p>
      <TapeBar share={seconds / total} />
    </div>
  );
}
