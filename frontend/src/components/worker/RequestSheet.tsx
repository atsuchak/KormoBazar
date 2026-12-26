"use client";

import { useEffect, useRef } from "react";
import { TimeLeft } from "@/components/customer/SearchClock";
import { Icon, TradeIcon } from "@/components/worker/icons";
import { useSecondsUntil, useWorker } from "@/components/worker/WorkerProvider";
import { workerContent } from "@/data/workerContent";
import { answerWorkRequest, ApiError, type IncomingRequest } from "@/lib/api";
import { categoryName, formatDistance, formatMoney, formatWhen } from "@/lib/format";
import { useLanguage } from "@/lib/language";
import { ring } from "@/lib/ring";

const RING_EVERY_MS = 3000;

/** Full screen work request. The tape gets shorter as the time runs out. */
export function RequestSheet({ request, receivedAt }: { request: IncomingRequest; receivedAt: number }) {
  const [lang] = useLanguage();
  const copy = workerContent[lang].request;
  const { run, busy, refresh, setNotice } = useWorker();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const acceptRef = useRef<HTMLButtonElement>(null);
  const deadline = receivedAt + request.secondsLeft * 1000;
  const timeUp = useSecondsUntil(deadline) === 0;

  useEffect(() => {
    dialogRef.current?.showModal();
    // Otherwise the browser picks the part that scrolls.
    acceptRef.current?.focus();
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
      className="on-lagoon m-0 h-dvh max-h-none w-full max-w-none"
    >
      {/* Only the middle scrolls, so a long note never pushes the answer off the screen. */}
      <div className="mx-auto flex h-full max-w-lg flex-col px-5 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
        <TimeLeft label={timeUp ? copy.timeUp : copy.title} deadline={deadline} total={request.windowSeconds} />

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto py-3">
          <div className="my-auto">
            <p className="text-[clamp(48px,9dvh,72px)] font-semibold leading-[1.2] tabular-nums">{formatMoney(request.offerAmount, lang)}</p>
            <h2 id="request-title" className="mt-2 flex items-center gap-3 text-[26px] font-semibold leading-9">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[18px] bg-white text-lagoon-deep">
                <TradeIcon trade={request.category.icon} className="h-7 w-7" />
              </span>
              {categoryName(request.category, lang)}
            </h2>
            <div className="mt-3 divide-y divide-white/25 border-y border-white/25 text-lg leading-7">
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
        </div>

        <button
          ref={acceptRef}
          type="button"
          disabled={busy || timeUp}
          onClick={() => void answer("accept")}
          className="flex h-[clamp(4.5rem,18dvh,9rem)] w-full shrink-0 items-center justify-center gap-3 rounded-[28px] rounded-tr-[72px] bg-action px-5 text-[26px] font-semibold text-on-action transition-colors hover:bg-action-press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Icon name="check" className="h-8 w-8" />
          {copy.accept}
        </button>
        <button
          type="button"
          disabled={busy || timeUp}
          onClick={() => void answer("decline")}
          className="mx-auto mt-2 flex h-12 shrink-0 items-center rounded-lg px-6 text-lg font-medium underline decoration-white/50 underline-offset-4 transition-colors hover:decoration-white focus-visible:outline-2 focus-visible:outline-white disabled:opacity-60"
        >
          {copy.decline}
        </button>
      </div>
    </dialog>
  );
}
