"use client";

import { useState } from "react";
import { Icon } from "@/components/worker/icons";
import { customerContent } from "@/data/customerContent";
import { formatMonth, formatNumber, toDateInput } from "@/lib/format";
import { useLanguage } from "@/lib/language";

interface CalendarProps {
  id?: string;
  /** All days are written as "2026-12-24". */
  value: string | null;
  onChange: (day: string) => void;
  min: string;
  max: string;
  /** Marked red. They can still be chosen, since other hours may be free. */
  busy?: Set<string>;
  /** Says what red means, when the whole day is taken. */
  busyText?: { day: string; legend: string };
}

const ARROW =
  "flex h-11 w-11 items-center justify-center rounded-[10px] transition-colors hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:opacity-30";

/** A month that is always open, one tap chooses the day. */
export function Calendar({ id, value, onChange, min, max, busy, busyText }: CalendarProps) {
  const [lang] = useLanguage();
  const copy = customerContent[lang].calendar;
  const [month, setMonth] = useState(() => (value ?? min).slice(0, 7));

  const first = new Date(`${month}-01T00:00`);
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const fullDay = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" });
  const move = (step: number) =>
    setMonth(toDateInput(new Date(first.getFullYear(), first.getMonth() + step, 1)).slice(0, 7));

  return (
    <div id={id} tabIndex={-1} className="max-w-md rounded-2xl border border-ink/10 bg-white p-4 outline-none">
      <div className="flex items-center justify-between">
        <button type="button" aria-label={copy.previous} disabled={month <= min.slice(0, 7)} onClick={() => move(-1)} className={ARROW}>
          <Icon name="next" className="h-5 w-5 rotate-180" />
        </button>
        <p aria-live="polite" className="text-lg font-medium leading-7">
          {formatMonth(`${month}-01T00:00`, lang)}
        </p>
        <button type="button" aria-label={copy.next} disabled={month >= max.slice(0, 7)} onClick={() => move(1)} className={ARROW}>
          <Icon name="next" className="h-5 w-5" />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1">
        {Array.from({ length: 7 }, (_, i) => (
          // 4 January 2026 is a Sunday.
          <span key={i} aria-hidden="true" className="py-1 text-center text-sm text-ink-soft">
            {weekday.format(new Date(2026, 0, 4 + i))}
          </span>
        ))}
        {Array.from({ length }, (_, i) => {
          const day = `${month}-${String(i + 1).padStart(2, "0")}`;
          const selected = day === value;
          const taken = busy?.has(day) ?? false;
          return (
            <button
              key={day}
              type="button"
              disabled={day < min || day > max}
              aria-pressed={selected}
              aria-label={`${fullDay.format(new Date(`${day}T00:00`))}${taken ? `, ${busyText?.day ?? copy.busy}` : ""}`}
              onClick={() => onChange(day)}
              style={i === 0 ? { gridColumnStart: first.getDay() + 1 } : undefined}
              className={`relative flex h-11 items-center justify-center rounded-[10px] text-base tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-default disabled:text-ink/30 ${
                selected
                  ? "bg-emerald-700 font-medium text-white"
                  : taken
                    ? "bg-red-100 text-red-800 enabled:hover:bg-red-200"
                    : "enabled:hover:bg-emerald-100"
              }`}
            >
              {formatNumber(i + 1, lang)}
              {taken && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-1 h-1.5 w-1.5 rounded-full ${selected ? "bg-red-200" : "bg-red-600"}`}
                />
              )}
            </button>
          );
        })}
      </div>
      {busy && (
        <p className="mt-3 flex items-center gap-2 border-t border-ink/8 pt-3 text-sm text-ink-soft">
          <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded bg-red-100 ring-1 ring-red-300" />
          {busyText?.legend ?? copy.legend}
        </p>
      )}
    </div>
  );
}
