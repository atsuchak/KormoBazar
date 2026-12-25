"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { AdminHelp, isWithAdmin } from "@/components/shared/AdminHelp";
import { BillRows } from "@/components/shared/BillRows";
import { CancelReasons, WORKER_REASONS } from "@/components/shared/CancelReasons";
import { Icon, TradeIcon } from "@/components/worker/icons";
import { StartWork } from "@/components/worker/StartWork";
import { useSecondsUntil } from "@/components/worker/WorkerProvider";
import { chatContent } from "@/data/chatContent";
import { workerContent } from "@/data/workerContent";
import { answerBooking, answerCompletion, ApiError, cancelBooking, fetchWork, startWork, type CancelReason, type WorkCategory, type WorkItem, type WorkList } from "@/lib/api";
import { categoryName, formatCountdown, formatDistance, formatMoney, formatWhen, isPast } from "@/lib/format";
import { useLanguage } from "@/lib/language";
import type { GeoPoint } from "@/lib/location";

interface WorkCardProps {
  title?: string;
  category: WorkCategory;
  amount: number;
  area: string;
  distanceKm?: number | null;
  startAt: string;
  endAt: string;
  children?: ReactNode;
}

/** One piece of work: what, how much, where and when. */
export function WorkCard({ title, category, amount, area, distanceKm, startAt, endAt, children }: WorkCardProps) {
  const [lang] = useLanguage();

  return (
    <article className="rounded-2xl border border-ink/10 bg-white p-4">
      <div className="flex items-start gap-3">
        <TradeIcon trade={category.icon} className="h-7 w-7 text-emerald-700" />
        <h3 className="min-w-0 flex-1 text-lg font-semibold leading-7 break-words">
          {title ?? categoryName(category, lang)}
        </h3>
        <p className="text-lg font-semibold leading-7 tabular-nums">{formatMoney(amount, lang)}</p>
      </div>
      <p className="mt-2 text-base leading-6 text-ink-soft">
        {area}
        {distanceKm != null && ` · ${formatDistance(distanceKm, lang)}`}
      </p>
      <p className="text-base leading-6 text-ink-soft">{formatWhen(startAt, endAt, lang)}</p>
      {children}
    </article>
  );
}

function HoldCountdown({ deadline }: { deadline: number }) {
  const [lang] = useLanguage();
  const seconds = useSecondsUntil(deadline);
  return <span className="font-semibold tabular-nums">{formatCountdown(seconds, lang)}</span>;
}

/** Yes or no to a booking a customer made directly with this worker. */
function BookingAnswer({ id, onAnswered }: { id: number; onAnswered: (list: WorkList) => void }) {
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
    <div className="mt-3 border-t border-ink/10 pt-3">
      <p className="text-base leading-6">{copy.asked}</p>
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
    </div>
  );
}

/** Starts the work and says that it is done, or answers the customer who said so. It is over once both agree. */
function CompleteWork({ item, onAnswered }: { item: WorkItem; onAnswered: (list: WorkList) => void }) {
  const [lang] = useLanguage();
  const { work: copy, notices } = workerContent[lang];
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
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

  return (
    <>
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
        <>
          {item.startPlace && (
            <StartWork place={item.startPlace} busy={busy} onStart={(at) => void submit(at)} />
          )}
          {canFinish && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void submit("complete")}
              className={`${item.startPlace ? SECONDARY_BUTTON : PRIMARY_BUTTON} mt-3 gap-2`}
            >
              <Icon name="check" className="h-5 w-5" />
              {copy.complete}
            </button>
          )}
        </>
      )}
      {failed && (
        <p role="alert" className="mt-3 text-base text-red-700">
          {notices.failed}
        </p>
      )}
    </>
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
      <button type="button" onClick={() => setAsking(true)} className={`${SECONDARY_BUTTON} mt-3`}>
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

/** One booking of this worker with its state. */
export function LiveWorkCard(props: LiveWorkProps) {
  const [lang] = useLanguage();
  const { item } = props;

  return (
    <WorkCard
      category={item.category}
      amount={item.offerAmount}
      area={item.address ?? item.area}
      startAt={item.startAt}
      endAt={item.endAt}
    >
      {item.note && <p className="mt-2 text-base leading-6 break-words">{item.note}</p>}
      <Link
        href={`/worker/bookings/${item.id}`}
        className="-mx-1 mt-1 flex h-11 w-fit items-center gap-1 rounded-lg px-1 text-base font-semibold text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
      >
        {workerContent[lang].work.details}
        <Icon name="next" className="h-5 w-5" />
      </Link>
      <WorkActions {...props} />
    </WorkCard>
  );
}

/** The state of a booking and what the worker can do about it. */
export function WorkActions({ item, receivedAt, onAnswered }: LiveWorkProps) {
  const [lang] = useLanguage();
  const copy = workerContent[lang].work;
  const hasNextStep = (item.startPlace !== null || item.startedAt !== null || isPast(item.startAt)) && item.completionBy !== "WORKER" && !isWithAdmin(item.help);

  return (
    <>
      {item.status === "REQUESTED" ? (
        <BookingAnswer id={item.id} onAnswered={onAnswered} />
      ) : item.status === "HELD" || item.status === "AWAITING_PAYMENT" ? (
        <p className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-amber-100 px-3 py-2 text-base text-amber-950">
          {item.status === "HELD" ? copy.held : copy.awaitingPayment}
          {item.holdSecondsLeft != null && <HoldCountdown deadline={receivedAt + item.holdSecondsLeft * 1000} />}
        </p>
      ) : item.status === "COMPLETED" ? (
        <p className="mt-3 border-t border-ink/10 pt-3 text-base text-ink-soft">
          {copy.completed}
          {item.customerName && ` · ${item.customerName}`}
        </p>
      ) : (
        <div className="mt-3 border-t border-ink/10 pt-3">
          <p className="text-base">
            <span className="flex items-center gap-1.5 font-medium text-emerald-800">
              <Icon name="check" className="h-5 w-5" />
              {item.startedAt ? copy.working : copy.confirmed}
            </span>
            <span className="block truncate text-ink-soft">{item.customerName}</span>
          </p>
          <div className="mt-3 flex gap-3">
            <Link href={`/worker/messages/${item.id}`} className={`${SECONDARY_BUTTON} gap-2 whitespace-nowrap px-2!`}>
              <Icon name="messages" className="h-5 w-5" />
              {chatContent[lang].title}
            </Link>
            {item.customerPhone && (
              <a href={`tel:${item.customerPhone}`} className={`${hasNextStep ? SECONDARY_BUTTON : PRIMARY_BUTTON} gap-2 whitespace-nowrap px-2!`}>
                <Icon name="phone" className="h-5 w-5" />
                {copy.call}
              </a>
            )}
          </div>
          <CompleteWork item={item} onAnswered={onAnswered} />
          <AdminHelp requestId={item.id} help={item.help} onSent={async () => onAnswered(await fetchWork())} />
        </div>
      )}
      {item.bill && (
        <div className="mt-3">
          <BillRows bill={item.bill} worker />
        </div>
      )}
    </>
  );
}
