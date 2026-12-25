"use client";

import { useEffect, useRef } from "react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { TradeIcon } from "@/components/worker/icons";
import { useSecondsUntil, useWorker } from "@/components/worker/WorkerProvider";
import { workerContent } from "@/data/workerContent";
import { answerWorkRequest, ApiError, type IncomingRequest } from "@/lib/api";
import { categoryName, formatDistance, formatMoney, formatNumber, formatWhen } from "@/lib/format";
import { useLanguage } from "@/lib/language";
import { ring } from "@/lib/ring";

const STRIPES = 12;
const RING_EVERY_MS = 3000;

/** Full screen work request. The awning rolls up stripe by stripe as the time runs out. */
export function RequestSheet({ request, receivedAt }: { request: IncomingRequest; receivedAt: number }) {
  const [lang] = useLanguage();
  const copy = workerContent[lang].request;
  const { run, busy, refresh, setNotice } = useWorker();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const seconds = useSecondsUntil(receivedAt + request.secondsLeft * 1000);
  const timeUp = seconds === 0;
  const stripesLeft = Math.ceil((seconds / request.windowSeconds) * STRIPES);

  useEffect(() => {
    dialogRef.current?.showModal();
    ring();
    const timer = setInterval(ring, RING_EVERY_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (timeUp) refresh();
  }, [timeUp, refresh]);

  const answer = async (choice: "accept" | "decline") => {
    try {
      await run(() => answerWorkRequest(request.id, choice));
    } catch (err) {
      setNotice(err instanceof ApiError && err.status === 409 ? "gone" : "failed");
      refresh();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="request-title"
      onCancel={(e) => e.preventDefault()}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-canvas text-ink md:m-auto md:h-auto md:max-w-md md:overflow-hidden md:rounded-2xl"
    >
      <div className="flex min-h-full flex-col">
        <div className="bg-[#006045] pb-5 text-center text-white">
          <svg viewBox="0 0 360 72" aria-hidden="true" className="block w-full">
            {Array.from({ length: STRIPES }, (_, i) => (
              <path
                key={i}
                d={`M${i * 30} 0H${i * 30 + 30}V52A15 15 0 0 1 ${i * 30} 52Z`}
                fill={i % 2 ? "#ffffff" : "#fbbf24"}
                className="transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                style={{ transform: i < stripesLeft ? "none" : "scaleY(0.12)" }}
              />
            ))}
          </svg>
          <p role="timer" className="mt-4 text-2xl font-semibold leading-8 tabular-nums">
            {timeUp ? copy.timeUp : `${formatNumber(seconds, lang)} ${copy.seconds}`}
          </p>
        </div>

        <div className="flex flex-1 flex-col justify-center px-5 py-6">
          <p className="text-base text-ink-soft">{copy.title}</p>
          <h2 id="request-title" className="mt-1 flex items-center gap-3 text-[28px] font-semibold leading-10">
            <TradeIcon trade={request.category.icon} className="h-9 w-9 text-emerald-700" />
            {categoryName(request.category, lang)}
          </h2>
          <p className="mt-4 text-5xl font-semibold leading-14 tabular-nums">{formatMoney(request.offerAmount, lang)}</p>
          <div className="mt-6 divide-y divide-ink/10 border-y border-ink/10 text-lg leading-7">
            <p className="flex justify-between gap-4 py-3">
              <span className="min-w-0 break-words">{request.area}</span>
              <span className="shrink-0 font-semibold tabular-nums">
                {formatDistance(request.distanceKm, lang)} {copy.away}
              </span>
            </p>
            <p className="py-3">{formatWhen(request.startAt, request.endAt, lang)}</p>
            {request.note && <p className="py-3 text-ink-soft break-words">{request.note}</p>}
          </div>
        </div>

        <div className="flex flex-col gap-3 px-5 pb-6">
          <button type="button" disabled={busy || timeUp} onClick={() => void answer("accept")} className={`${PRIMARY_BUTTON} h-16 text-xl`}>
            {copy.accept}
          </button>
          <button type="button" disabled={busy || timeUp} onClick={() => void answer("decline")} className={SECONDARY_BUTTON}>
            {copy.decline}
          </button>
        </div>
      </div>
    </dialog>
  );
}
