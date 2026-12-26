"use client";

import { Ticks } from "@/components/Tape";
import { Avatar } from "@/components/customer/Avatar";
import { customerContent } from "@/data/customerContent";
import type { MapWorker, WorkCategory } from "@/lib/api";
import { categoryName, formatDistance } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** The tape ends at the last of these, so one person far away does not squeeze the others. */
const NEAREST = 12;
const ROWS = 3;
/** Percent of the tape a face takes on a small phone. */
const FACE = 18;

/** The nearest first. Each gets the lowest row with room, whoever has none is left to the map. */
function place(workers: MapWorker[], end: number) {
  const taken = Array<number>(ROWS).fill(-FACE);
  return workers.flatMap((worker) => {
    const at = (worker.distanceKm / end) * 100;
    const row = taken.findIndex((last) => at - last >= FACE);
    if (row < 0) return [];
    taken[row] = at;
    return [{ worker, at, row }];
  });
}

interface DistanceTapeProps {
  /** Nearest first, at least one. */
  workers: MapWorker[];
  kindOf: (worker: MapWorker) => WorkCategory;
  onSelect: (worker: MapWorker) => void;
}

/** Online workers on a measuring tape, each at the real distance from the customer. */
export function DistanceTape({ workers, kindOf, onSelect }: DistanceTapeProps) {
  const [lang] = useLanguage();
  const { you } = customerContent[lang].home;
  const nearest = workers.slice(0, NEAREST);
  const end = Math.max(1, Math.ceil(nearest[nearest.length - 1].distanceKm));
  const placed = place(nearest, end);
  const rows = Math.max(...placed.map(({ row }) => row)) + 1;

  return (
    <div className="mt-6">
      <ul className="relative mx-6" style={{ height: `${rows * 3.25 + 0.75}rem` }}>
        {placed.map(({ worker, at, row }) => (
          <li key={worker.workerId}>
            <span
              aria-hidden="true"
              className="absolute bottom-0 w-px bg-white/70"
              style={{ left: `${at}%`, height: `${row * 3.25 + 0.75}rem` }}
            />
            <button
              type="button"
              onClick={() => onSelect(worker)}
              aria-label={`${worker.fullName}, ${categoryName(kindOf(worker), lang)}, ${formatDistance(worker.distanceKm, lang)}`}
              className="absolute z-10 -translate-x-1/2 rounded-full ring-2 ring-white transition-shadow hover:ring-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              style={{ left: `${at}%`, bottom: `${row * 3.25 + 0.75}rem` }}
            >
              <Avatar name={worker.fullName} src={worker.profileImageUrl} className="h-11 w-11 text-lg" />
            </button>
          </li>
        ))}
      </ul>
      <div className="overflow-hidden rounded-lg bg-white px-6 text-lagoon-deep">
        <Ticks count={20} className="block h-4 w-full" />
        <p aria-hidden="true" className="flex justify-between pb-1.5 pt-1 text-sm font-medium leading-5 tabular-nums">
          <span className="-ml-3 w-16">{you}</span>
          <span>{formatDistance(end / 2, lang)}</span>
          <span className="-mr-3 w-16 text-right">{formatDistance(end, lang)}</span>
        </p>
      </div>
    </div>
  );
}
