"use client";

import Link from "next/link";
import { useState } from "react";
import { LEAVE, PRIMARY_BUTTON, QUIET_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { isWithAdmin } from "@/components/shared/AdminHelp";
import { CancelReasons, WORKER_REASONS } from "@/components/shared/CancelReasons";
import { DockPanel } from "@/components/worker/Dock";
import { Icon } from "@/components/worker/icons";
import { StartWork } from "@/components/worker/StartWork";
import { useSecondsUntil } from "@/components/worker/WorkerProvider";
import { caseContent } from "@/data/caseContent";
import { chatContent } from "@/data/chatContent";
import type { Language } from "@/data/landingContent";
import { workerContent } from "@/data/workerContent";
import { answerBooking, answerCompletion, ApiError, cancelBooking, startWork, type CancelReason, type WorkItem, type WorkList } from "@/lib/api";
import { formatCountdown, formatMoney, isPast } from "@/lib/format";
import { useLanguage } from "@/lib/language";
import type { GeoPoint } from "@/lib/location";

function HoldCountdown({ deadline }: { deadline: number }) {
  const [lang] = useLanguage();
  const seconds = useSecondsUntil(deadline);
  return <span className="font-semibold tabular-nums">{formatCountdown(seconds, lang)}</span>;
}

interface ActionProps {
  item: WorkItem;
  onAnswered: (list: WorkList) => void;
}

/** Yes or no to a booking a customer made directly with this worker. */
function BookingAnswer({ item: { id, offerAmount }, onAnswered }: ActionProps) {
  const [lang] = useLanguage();
  const { work: copy, notices, request } = workerContent[lang];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"gone" | "failed" | null>(null);

  const answer = async (choice: "accept" | "decline") => {
    setBusy(true);
    setError(null);
    try {
      onAnswered(await answerBooking(id, choice));
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? "gone" : "failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <DockPanel>
      <p className="flex items-center justify-between gap-4 px-1 text-base leading-6">
        {copy.asked}
        <span className="shrink-0 text-2xl font-semibold leading-8 tabular-nums">{formatMoney(offerAmount, lang)}</span>
      </p>
      <div className="mt-3 flex gap-3">
        <button type="button" disabled={busy} onClick={() => void answer("decline")} className={SECONDARY_BUTTON}>
          {request.decline}
        </button>
        <button type="button" disabled={busy} onClick={() => void answer("accept")} className={PRIMARY_BUTTON}>
          {request.accept}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-base text-red-700">
          {error === "gone" ? copy.askedGone : notices.failed}
        </p>
      )}
    </DockPanel>
  );
}

/** Starts the work and says that it is done, or answers the customer who said so. It is over once both agree. */
function CompleteWork({ item, onAnswered }: ActionProps) {
  const [lang] = useLanguage();
  const { work: copy, notices } = workerContent[lang];
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState(false);
  const { reload } = useNotifications();

  if (isWithAdmin(item.help)) return null;
  if (item.completionBy === "WORKER") {
    return <p className="mt-3 rounded-lg bg-amber-100 px-3 py-2 text-base text-amber-950">{copy.submitted}</p>;
  }
  const canFinish = item.startedAt !== null || isPast(item.startAt);
  if (!canFinish && !item.startPlace) return null;

  const submit = async (answer: GeoPoint | "complete" | "not-complete") => {
    setBusy(true);
    setFailed(false);
    try {
      onAnswered(await (typeof answer === "object" ? startWork(item.id, answer) : answerCompletion(item.id, answer)));
      // The rating question follows the notification, also when the live connection is down.
      reload();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const error = failed && (
    <p role="alert" className="mt-3 text-base text-red-700">
      {notices.failed}
    </p>
  );
  // Work that was never started can still be finished, but starting it comes first.
  const finish =
    canFinish &&
    (asking ? (
      <div role="group" aria-label={copy.completeAsk} className="mt-3">
        <p className="text-base font-medium leading-6">{copy.completeAsk}</p>
        <div className="mt-3 flex gap-3">
          <button type="button" autoFocus disabled={busy} onClick={() => setAsking(false)} className={SECONDARY_BUTTON}>
            {copy.completeNo}
          </button>
          <button type="button" disabled={busy} onClick={() => void submit("complete")} className={PRIMARY_BUTTON}>
            {copy.completeYes}
          </button>
        </div>
      </div>
    ) : (
      <button
        type="button"
        disabled={busy}
        onClick={() => setAsking(true)}
        className={`${item.startPlace ? SECONDARY_BUTTON : PRIMARY_BUTTON} mt-3 gap-2`}
      >
        <Icon name="check" className="h-5 w-5" />
        {copy.complete}
      </button>
    ));

  // The question takes the place of the start button, which would cover it in the dock.
  if (item.completionBy !== "CUSTOMER" && item.startPlace && !asking) {
    return (
      <>
        <StartWork place={item.startPlace} busy={busy} onStart={(at) => void submit(at)}>
          {error}
        </StartWork>
        {finish}
      </>
    );
  }
  return (
    <DockPanel>
      {item.completionBy === "CUSTOMER" ? (
        <>
          <p className="mt-3 text-base font-medium leading-6">{copy.customerSubmitted}</p>
          <div className="mt-3 flex gap-3">
            <button type="button" disabled={busy} onClick={() => void submit("not-complete")} className={SECONDARY_BUTTON}>
              {copy.notComplete}
            </button>
            <button type="button" disabled={busy} onClick={() => void submit("complete")} className={PRIMARY_BUTTON}>
              {copy.completeYes}
            </button>
          </div>
        </>
      ) : (
        finish
      )}
      {error}
    </DockPanel>
  );
}

/** Gives up confirmed work, after saying why. */
export function CancelWork({ id, onCancelled }: { id: number; onCancelled: (list: WorkList) => void }) {
  const [lang] = useLanguage();
  const { work: copy, notices } = workerContent[lang];
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const cancel = async (reason: CancelReason, note?: string) => {
    setBusy(true);
    setFailed(false);
    try {
      onCancelled(await cancelBooking(id, reason, note));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className={LEAVE}>
        {copy.cancel}
      </button>
    );
  }
  return (
    <div role="group" aria-label={copy.cancelAsk} className="mt-4">
      <p className="mb-3 text-base font-medium leading-6">{copy.cancelAsk}</p>
      <CancelReasons
        reasons={WORKER_REASONS}
        keepLabel={copy.cancelNo}
        cancelLabel={copy.cancelYes}
        busy={busy}
        onKeep={() => setAsking(false)}
        onCancel={(reason, note) => void cancel(reason, note)}
      />
      {failed && (
        <p role="alert" className="mt-3 text-base text-red-700">
          {notices.failed}
        </p>
      )}
    </div>
  );
}

interface LiveWorkProps {
  item: WorkItem;
  receivedAt: number;
  /** Gets the new list after an answer or a report. */
  onAnswered: (list: WorkList) => void;
}

/** Done or cancelled. */
export const isWorkOver = ({ status }: WorkItem) => status === "COMPLETED" || status === "CANCELLED";

/** Where a piece of work stands for the worker, in a few words. */
export function workState({ status, completionBy, startedAt, endAt, help, cancelledBy }: WorkItem, lang: Language): { text: string; waiting: boolean } {
  const { home, work } = workerContent[lang];
  if (isWithAdmin(help)) return { text: caseContent[lang].help.looking, waiting: true };
  if (status === "COMPLETED") return { text: work.completed, waiting: false };
  if (status === "CANCELLED") return { text: work.cancelledBy[cancelledBy ?? "CUSTOMER"], waiting: false };
  if (status === "REQUESTED") return { text: home.toAnswer, waiting: true };
  if (status !== "CONFIRMED" || completionBy === "WORKER") return { text: home.waiting, waiting: true };
  if (completionBy === "CUSTOMER" || isPast(endAt)) return { text: home.unfinished, waiting: true };
  return { text: startedAt ? work.working : work.confirmed, waiting: false };
}

function Waiting({ item, receivedAt }: { item: WorkItem; receivedAt: number }) {
  const [lang] = useLanguage();
  const copy = workerContent[lang].work;
  return (
    <p className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-amber-100 px-3 py-2 text-base text-amber-950">
      {item.status === "HELD" ? copy.held : copy.awaitingPayment}
      {item.holdSecondsLeft != null && <HoldCountdown deadline={receivedAt + item.holdSecondsLeft * 1000} />}
    </p>
  );
}

/** Message and phone, once the work is confirmed. */
export function ContactButtons({ item }: { item: WorkItem }) {
  const [lang] = useLanguage();
  return (
    <div className="mt-3 flex gap-3">
      <Link href={`/worker/messages/${item.id}`} className={`${SECONDARY_BUTTON} gap-2 whitespace-nowrap px-2!`}>
        <Icon name="messages" className="h-5 w-5" />
        {chatContent[lang].title}
      </Link>
      {item.customerPhone && (
        <a href={`tel:${item.customerPhone}`} className={`${QUIET_BUTTON} gap-2 whitespace-nowrap px-2!`}>
          <Icon name="phone" className="h-5 w-5" />
          {workerContent[lang].work.call}
        </a>
      )}
    </div>
  );
}

/** The next step on the screen of one booking. It stands in the dock, or is only the time left while the customer is asked. */
export function NextStep({ item, receivedAt, onAnswered }: LiveWorkProps) {
  if (item.status === "REQUESTED") return <BookingAnswer item={item} onAnswered={onAnswered} />;
  if (item.status === "CONFIRMED") return <CompleteWork item={item} onAnswered={onAnswered} />;
  if (isWorkOver(item)) return null;
  return (
    <DockPanel>
      <Waiting item={item} receivedAt={receivedAt} />
    </DockPanel>
  );
}
