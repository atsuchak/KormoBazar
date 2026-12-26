"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { PRIMARY_BUTTON } from "@/components/auth/styles";
import { MachinePhoto, rentalColor, rentalStatus, rentalWhen } from "@/components/machines/MachineParts";
import { Icon, TradeIcon } from "@/components/worker/icons";
import { workState } from "@/components/worker/WorkCard";
import { workerContent } from "@/data/workerContent";
import type { Rental, WorkItem } from "@/lib/api";
import { formatDay, formatWhen, workName } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** Pulling the bar down further than this closes the sheet. */
const CLOSE_PX = 80;
/** Same as duration-250 below. */
const SLIDE_MS = 250;

interface DaySheetProps {
  date: Date;
  items: WorkItem[];
  rentals: Rental[];
  onClose: () => void;
}

/** The work and the rented machines of one day in short, or the way to Find work on a free day. Comes up from the bottom to half of the screen on phones. */
export function DaySheet({ date, items, rentals, onClose }: DaySheetProps) {
  const [lang] = useLanguage();
  const { home, work, jobs } = workerContent[lang];
  const free = items.length + rentals.length === 0;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const from = useRef(0);
  const [pulled, setPulled] = useState(0);
  const [pulling, setPulling] = useState(false);

  // Next.js can keep a left page mounted, an open dialog would block the next one.
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const leave = () => {
    setPulling(false);
    setPulled(window.innerHeight);
    setTimeout(onClose, SLIDE_MS);
  };
  const start = (e: PointerEvent) => {
    from.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
    setPulling(true);
  };
  const letGo = (close: boolean) => {
    if (!pulling) return;
    if (close) return leave();
    setPulling(false);
    setPulled(0);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="day-title"
      onCancel={(e) => {
        e.preventDefault();
        leave();
      }}
      // The dialog itself is only hit beside its content.
      onClick={(e) => e.target === e.currentTarget && leave()}
      className={`m-0 mt-auto h-[50dvh] min-h-80 w-full max-w-none overflow-hidden rounded-t-[32px] bg-white text-ink backdrop:bg-ink/40 starting:translate-y-full motion-reduce:transition-none md:m-auto md:max-w-md md:rounded-[32px] ${
        pulling ? "" : "transition-[translate,transform] duration-250 ease-out"
      }`}
      style={pulled ? { transform: `translateY(${pulled}px)` } : undefined}
    >
      <div className="flex h-full flex-col">
        <div
          aria-hidden="true"
          onPointerDown={start}
          onPointerMove={(e) => pulling && setPulled(Math.max(0, e.clientY - from.current))}
          onPointerUp={() => letGo(pulled > CLOSE_PX)}
          onPointerCancel={() => letGo(false)}
          className="flex h-8 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
        >
          <span className="h-1.5 w-14 rounded-full bg-ink/30" />
        </div>
        <div className="flex shrink-0 items-center gap-3 px-5 pb-3">
          <button
            type="button"
            aria-label={home.close}
            onClick={leave}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[18px] bg-ink/5 focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            <Icon name="close" />
          </button>
          <h2 id="day-title" className="text-[22px] font-semibold leading-8">
            {formatDay(date, lang)}
          </h2>
        </div>
        {free && <p className="px-5 text-lg leading-7">{home.dayFree}</p>}
        <ul className="min-h-0 flex-1 divide-y divide-ink/10 overflow-y-auto px-5">
          {items.map((item) => {
            const { text, waiting } = workState(item, lang);
            return (
              <li key={item.id} className="flex gap-3 py-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[18px] bg-lagoon-tint text-lagoon-deep">
                  <TradeIcon trade={item.category.icon} className="h-6 w-6" />
                </span>
                <div className="min-w-0 text-base leading-6">
                  <p className="text-lg font-semibold leading-7 break-words">{workName(item, lang)}</p>
                  <p>{formatWhen(item.startAt, item.endAt, lang)}</p>
                  <p className="text-ink-soft break-words">{item.address ?? item.area}</p>
                  <p className={`text-sm leading-5 ${waiting ? "text-amber-800" : "text-emerald-800"}`}>{text}</p>
                </div>
              </li>
            );
          })}
          {rentals.map((rental) => (
            <li key={`rental-${rental.id}`} className="py-3">
              <Link
                href={`/worker/rentals/${rental.id}`}
                className="flex gap-3 rounded-lg transition-colors hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
              >
                <MachinePhoto id={rental.photo} className="h-12 w-12 shrink-0 rounded-[18px]" />
                <span className="min-w-0 flex-1 text-base leading-6">
                  <span className="block text-lg font-semibold leading-7 break-words">{rental.machineName}</span>
                  <span className="block">{rentalWhen(rental, lang)}</span>
                  <span className={`block text-sm leading-5 ${rentalColor(rental)}`}>{rentalStatus(rental, lang)}</span>
                </span>
                <Icon name="next" className="h-5 w-5 self-center text-ink-soft" />
              </Link>
            </li>
          ))}
        </ul>
        <div className="shrink-0 px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3">
          <Link href={free ? "/worker/jobs" : items.length > 0 ? "/worker/ongoing" : "/worker/machines"} className={PRIMARY_BUTTON}>
            {free ? jobs.title : work.details}
          </Link>
        </div>
      </div>
    </dialog>
  );
}
