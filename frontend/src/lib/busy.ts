import { useEffect, useState } from "react";
import { fetchBusyTimes, type BusyTime } from "@/lib/api";
import { toDateInput } from "@/lib/format";

// A slot can be booked by someone else, or end, while the screen is open.
const POLL_MS = 10_000;

/** Taken time of a worker, kept current while the screen is visible. The backend checks again when booking. */
export function useBusyTimes(workerId: number | undefined): BusyTime[] {
  const [busy, setBusy] = useState<BusyTime[]>([]);

  useEffect(() => {
    if (workerId === undefined) return;
    const load = () => {
      if (document.visibilityState === "visible") fetchBusyTimes(workerId).then(setBusy, () => undefined);
    };
    load();
    document.addEventListener("visibilitychange", load);
    const timer = setInterval(load, POLL_MS);
    return () => {
      document.removeEventListener("visibilitychange", load);
      clearInterval(timer);
    };
  }, [workerId]);

  return busy;
}

/** Taken time that touches the given range, in milliseconds. */
export function busyBetween(busy: BusyTime[], from: number, to: number): BusyTime[] {
  return busy.filter(({ startAt, endAt }) => Date.parse(startAt) < to && Date.parse(endAt) > from);
}

/** Every day with taken time, as "2026-12-24". */
export function busyDays(busy: BusyTime[]): Set<string> {
  const days = new Set<string>();
  for (const { startAt, endAt } of busy) {
    const day = new Date(startAt);
    day.setHours(0, 0, 0, 0);
    for (; day.getTime() < Date.parse(endAt); day.setDate(day.getDate() + 1)) days.add(toDateInput(day));
  }
  return days;
}
