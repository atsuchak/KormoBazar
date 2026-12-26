"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { FormError } from "@/components/auth/Field";
import { LEAVE, PRIMARY_BUTTON, SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { PastChatLink } from "@/components/chat/PastChatLink";
import { Avatar } from "@/components/customer/Avatar";
import { BackLink } from "@/components/customer/BackLink";
import { Banner } from "@/components/customer/Banner";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { RefundSplit } from "@/components/customer/RefundSplit";
import { RequestSlip } from "@/components/customer/RequestSlip";
import { SEARCH_SECONDS, TimeLeft } from "@/components/customer/SearchClock";
import { WorkerOnMap } from "@/components/customer/WorkerOnMap";
import { AdminHelp, isWithAdmin } from "@/components/shared/AdminHelp";
import { BillRows } from "@/components/shared/BillRows";
import { CancelReasons, CUSTOMER_REASONS, SEARCH_REASONS } from "@/components/shared/CancelReasons";
import { Icon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { caseContent } from "@/data/caseContent";
import { chatContent } from "@/data/chatContent";
import { customerContent } from "@/data/customerContent";
import {
  ApiError,
  cancelWorkRequest,
  changeWorkRequest,
  hasDeadline,
  isActiveRequest,
  isOngoing,
  startPayment,
  type AcceptedWorker,
  type WorkRequest,
} from "@/lib/api";
import { categoryName, formatDistance, formatMoment, formatMoney, formatNumber, isPast } from "@/lib/format";
import { useLanguage } from "@/lib/language";

export default function CustomerRequestPage() {
  const { id } = useParams<{ id: string }>();
  const [lang] = useLanguage();
  const { requests, receivedAt, failed, refresh } = useCustomer();
  const copy = customerContent[lang];

  const request = requests?.find((item) => String(item.id) === id);
  const router = useRouter();
  const next = request?.replacedBy;
  // The worker cancelled and a new search took over, so follow that one.
  useEffect(() => {
    if (next) router.replace(`/requests/${next}`);
  }, [router, next]);

  if (!requests || next) return <LoadState failed={failed} onRetry={() => void refresh()} />;
  if (!request) {
    return (
      <div className="py-12 text-center">
        <p className="text-lg">{copy.status.notFound}</p>
        <Link href="/requests" className={`mx-auto mt-1 flex h-11 w-fit items-center ${TEXT_LINK}`}>
          {copy.nav.work}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      {/* A new key per state, so an open cancel question or an old error does not carry over. */}
      <Details key={`${id}-${request.status}-${request.completionBy}`} request={request} receivedAt={receivedAt} offline={failed} />
    </div>
  );
}

function Details({ request, receivedAt, offline }: { request: WorkRequest; receivedAt: number; offline: boolean }) {
  const [lang] = useLanguage();
  const copy = customerContent[lang].status;
  const help = caseContent[lang].help;
  const { home, refresh } = useCustomer();
  const { reload: reloadNews } = useNotifications();
  const [asking, setAsking] = useState<"cancel" | "complete" | "noShow" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const { id, kind, status, worker } = request;
  const name = worker?.fullName ?? "";
  const advance = formatMoney(request.advanceAmount, lang);
  // A direct booking also ends when the worker never answered.
  const missed = kind === "DIRECT" ? copy.late : copy.missed;
  const missedNote = kind === "DIRECT" ? copy.declinedNote : copy.missedNote;
  // Set by the backend when the browser comes back from the payment page.
  const paid = useSearchParams().get("payment");
  const result = paid && copy.payResult[paid];
  const over = status === "CONFIRMED" && isPast(request.endAt);
  const withAdmin = isWithAdmin(request.help);
  const submitted = status === "CONFIRMED" && !withAdmin && request.completionBy === "WORKER";
  const waiting = status === "CONFIRMED" && request.completionBy === "CUSTOMER";
  const byWorker = status === "CANCELLED" && request.cancelledBy === "WORKER";
  const noShow = status === "CANCELLED" && request.cancelledBy === "NO_SHOW";
  const byAdmin = status === "CANCELLED" && request.cancelledBy === "ADMIN";
  const canComplete = status === "CONFIRMED" && !withAdmin && !request.completionBy && (request.startedAt !== null || isPast(request.startAt));
  const working = status === "CONFIRMED" && !over && request.startedAt !== null;

  // The button for a worker who did not come appears with time, without any news from the server.
  const awaited = status === "CONFIRMED" && request.startedAt === null && !request.canReportNoShow;
  useEffect(() => {
    if (!awaited) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 30_000);
    return () => clearInterval(timer);
  }, [awaited, refresh]);

  const cancelAsk = request.cancellable ? copy.cancelWorkAsk : copy.cancelAsk;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(false);
    try {
      await action();
    } catch {
      setError(true);
    }
    // Also after a failure, since the time may have run out in between.
    await refresh();
    setBusy(false);
  };
  const change = (action: Parameters<typeof changeWorkRequest>[1]) =>
    run(async () => {
      await changeWorkRequest(id, action);
      // The rating question follows the notification, also when the live connection is down.
      if (action === "complete" || action === "no-show") reloadNews();
    });

  const heading = {
    OPEN: request.replacement ? copy.replacing : copy.open,
    REQUESTED: copy.requested(name),
    HELD: copy.held(name),
    AWAITING_PAYMENT: request.autoAccepted ? copy.payFirst(advance) : copy.held(name),
    DECLINED: copy.declined(name),
    CONFIRMED: withAdmin ? help.looking : submitted ? copy.submitted(name) : waiting ? copy.waiting : over ? copy.over : working ? copy.working : copy.confirmed,
    COMPLETED: copy.completed,
    EXPIRED: worker ? missed : copy.nobody,
    CANCELLED: noShow ? copy.noShowDone(name) : byWorker ? copy.workerCancelled(name) : byAdmin ? help.cancelled : copy.cancelled,
  }[status];

  const explanation = {
    OPEN:
      request.workersAsked > 0
        ? copy.asked(formatNumber(request.workersAsked, lang), request.workersAsked)
        : copy.askedNobody(categoryName(request.category, lang)),
    REQUESTED: copy.requestedNote,
    HELD: copy.heldNote,
    AWAITING_PAYMENT: request.sharedDays > 1 ? copy.payDaysNote(formatNumber(request.sharedDays, lang), advance) : copy.payNote(advance),
    DECLINED: copy.declinedNote,
    CONFIRMED: withAdmin ? null : submitted ? copy.submittedNote : waiting ? copy.waitingNote : over ? copy.overNote : working ? copy.workingSince(formatMoment(request.startedAt!, lang)) : copy.confirmedNote,
    COMPLETED: null,
    EXPIRED: worker ? missedNote : copy.nobodyNote,
    CANCELLED: noShow ? copy.noShowDoneNote : byWorker ? copy.workerCancelledNote : byAdmin ? help.cancelledNote : null,
  }[status];

  // Says before a cancellation what happens to the days that were booked together with this one.
  const sharedNote = request.sharedDays > 1 && (
    <p className="mb-4 text-base leading-6 text-ink-soft">
      {copy.sharedCancel(formatNumber(request.sharedDays - 1, lang))} {status === "CONFIRMED" && copy.sharedAdvance(advance)}
    </p>
  );
  const deadline = receivedAt + (request.secondsLeft ?? 0) * 1000;

  return (
    <>
      <Banner plain className="pt-2 lg:pb-10 lg:pt-6">
        <BackLink href={isOngoing(request) ? "/requests" : "/requests/history"} />
        <div role="status" className="max-w-2xl">
          <h1 className="text-[30px] font-semibold leading-[1.3] text-balance lg:text-[40px] [overflow-wrap:anywhere]">{heading}</h1>
          {status === "OPEN" && request.replacement && (
            <p className="mt-2 text-base leading-6 text-ink-soft">{copy.replacingNote}</p>
          )}
          {explanation && <p className="mt-2 text-base leading-6 text-ink-soft">{explanation}</p>}
        </div>
        {hasDeadline(status) && (
          <TimeLeft
            label={status === "OPEN" ? copy.searchTime : copy.holdTime}
            deadline={deadline}
            total={status === "OPEN" ? SEARCH_SECONDS : (home?.holdMinutes ?? 10) * 60}
          />
        )}
      </Banner>

      <div className="mt-1 grid items-start gap-6 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
        {/* Over and nothing left to do: only an empty box would be left. */}
        <section className="min-w-0 rounded-2xl border border-ink/10 bg-white p-5 *:first:mt-0! has-[>div:only-child:empty]:hidden sm:p-8">
          {offline && (
            <p role="status" className="rounded-xl bg-amber-100 px-4 py-3 text-base text-amber-950">
              {chatContent[lang].reconnecting}
            </p>
          )}
          {result && (status === "AWAITING_PAYMENT" || ((paid === "review" || paid === "refunded") && status !== "CONFIRMED" && status !== "COMPLETED")) && (
            <p role="status" className="mt-4 rounded-xl bg-amber-100 px-4 py-3 text-base leading-6 text-amber-950">
              {result}
            </p>
          )}
          {request.refund !== null && status !== "CONFIRMED" && status !== "COMPLETED" && (
            <div className="mt-6">
              <RefundSplit refund={request.refund} advance={request.advanceAmount} cancelled />
            </div>
          )}
          {status === "OPEN" && <Steps />}
          {worker && (isOngoing(request) || status === "COMPLETED") && <WorkerLine worker={worker} />}
          {request.onTheWay && <WorkerOnMap request={request} name={name} onOver={refresh} />}
          {request.bill && (
            <div className="mt-6">
              <BillRows bill={request.bill} worker={false} />
            </div>
          )}
          {status === "AWAITING_PAYMENT" && <PaymentNeeded id={id} amount={advance} />}

          <div className="mt-6 flex flex-col gap-3">
            {error && <FormError message={copy.failed} />}
            {status === "HELD" && !asking && (
              <button type="button" disabled={busy} onClick={() => void change("confirm")} className={PRIMARY_BUTTON}>
                {copy.confirm}
              </button>
            )}
            {submitted && (
              <div className="flex gap-3">
                <button type="button" disabled={busy} onClick={() => void change("not-complete")} className={SECONDARY_BUTTON}>
                  {copy.notComplete}
                </button>
                <button type="button" disabled={busy} onClick={() => void change("complete")} className={PRIMARY_BUTTON}>
                  {copy.completeYes}
                </button>
              </div>
            )}
            {canComplete &&
              (asking === "complete" ? (
                <div role="group" aria-label={copy.completeAsk}>
                  <p className="mb-3 text-base font-medium">{copy.completeAsk}</p>
                  <div className="flex gap-3">
                    <button type="button" disabled={busy} onClick={() => setAsking(null)} className={SECONDARY_BUTTON}>
                      {copy.completeNo}
                    </button>
                    <button type="button" disabled={busy} onClick={() => void change("complete")} className={PRIMARY_BUTTON}>
                      {copy.completeYes}
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" disabled={busy} onClick={() => setAsking("complete")} className={PRIMARY_BUTTON}>
                  {copy.complete}
                </button>
              ))}
            {status === "CONFIRMED" && (
              <div className="flex gap-3">
                <Link href={`/messages/${id}`} className={`${SECONDARY_BUTTON} gap-2 whitespace-nowrap px-2!`}>
                  <Icon name="messages" className="h-5 w-5" />
                  {chatContent[lang].title}
                </Link>
                {worker?.phone && (
                  <a href={`tel:${worker.phone}`} className={`${canComplete || submitted ? SECONDARY_BUTTON : PRIMARY_BUTTON} gap-2 whitespace-nowrap px-2!`}>
                    <Icon name="phone" className="h-5 w-5" />
                    {copy.call}
                  </a>
                )}
              </div>
            )}
            {(status === "COMPLETED" || status === "CANCELLED") && <PastChatLink chatId={request.id} basePath="/messages" />}
            {noShow || (kind === "DIRECT" && byWorker) ? (
              <Link href="/marketplace?tab=labor" className={PRIMARY_BUTTON}>
                {copy.otherWorkers}
              </Link>
            ) : kind !== "JOB" && (status === "EXPIRED" || status === "CANCELLED" || status === "DECLINED") && (
              <Link
                href={`/requests/new?again=${id}${kind === "DIRECT" && worker ? `&worker=${worker.username}` : ""}`}
                className={PRIMARY_BUTTON}
              >
                {copy.again}
              </Link>
            )}
            <AdminHelp requestId={id} help={request.help} onSent={refresh} />
            {request.canReportNoShow &&
              (asking === "noShow" ? (
                <div role="group" aria-label={copy.noShowAsk(name)} className="mt-3">
                  <p className="mb-3 text-base font-medium">{copy.noShowAsk(name)}</p>
                  {sharedNote}
                  {request.refund !== null && (
                    <div className="mb-4">
                      <RefundSplit refund={request.advanceAmount} advance={request.advanceAmount} cancelled={false} />
                    </div>
                  )}
                  <div className="flex gap-3">
                    <button type="button" disabled={busy} onClick={() => setAsking(null)} className={SECONDARY_BUTTON}>
                      {copy.cancelNo}
                    </button>
                    <button type="button" disabled={busy} onClick={() => void change("no-show")} className={PRIMARY_BUTTON}>
                      {copy.noShowYes}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setAsking("noShow")}
                  className={LEAVE}
                >
                  {copy.noShow}
                </button>
              ))}
            {(isActiveRequest(request) || request.cancellable) &&
              (asking === "cancel" ? (
                <div role="group" aria-label={cancelAsk} className={request.cancellable ? "mt-3" : undefined}>
                  <p className="mb-3 text-base font-medium">{cancelAsk}</p>
                  {sharedNote}
                  {request.cancellable && kind === "LIVE" && (
                    <p className="-mt-2 mb-3 text-base leading-6 text-ink-soft">{copy.cancelWorkNote}</p>
                  )}
                  {request.refund !== null && (
                    <div className="mb-4">
                      <RefundSplit refund={request.refund} advance={request.advanceAmount} cancelled={false} />
                    </div>
                  )}
                  <CancelReasons
                    reasons={request.cancellable ? CUSTOMER_REASONS : SEARCH_REASONS}
                    keepLabel={copy.cancelNo}
                    cancelLabel={copy.cancelYes}
                    busy={busy}
                    onKeep={() => setAsking(null)}
                    onCancel={(reason, note) => void run(() => cancelWorkRequest(id, reason, note))}
                  />
                </div>
              ) : (
                <button type="button" disabled={busy} onClick={() => setAsking("cancel")} className={LEAVE}>
                  {request.cancellable ? copy.cancelWork : copy.cancel}
                </button>
              ))}
          </div>
        </section>

        <div className="flex flex-col gap-4">
          <RequestSlip
            title={copy.slip}
            category={request.category}
            amount={request.offerAmount}
            place={request.address}
            startAt={request.startAt}
            endAt={request.endAt}
            note={request.note}
          />
          {status === "CONFIRMED" && !request.bill && !withAdmin && (
            <p className="px-1 text-sm leading-5 text-ink-soft">{copy.extraNote(formatMoney(request.extraHourlyRate, lang))}</p>
          )}
        </div>
      </div>
    </>
  );
}

/** What happens next while the search runs. Only the first step is done then. */
function Steps() {
  const [lang] = useLanguage();
  const steps = customerContent[lang].status.steps;
  return (
    <ol className="mt-6">
      {steps.map((step, i) => (
        <li key={step} className="relative flex gap-3 pb-5 text-base leading-6 last:pb-0">
          {i < steps.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-3 top-6 w-px bg-ink/15" />}
          <span
            aria-hidden="true"
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] ${
              i === 0 ? "bg-emerald-700 text-white" : "border border-ink/25 text-ink-soft"
            }`}
          >
            {i === 0 ? <Icon name="check" className="h-4 w-4" /> : formatNumber(i + 1, lang)}
          </span>
          <span className={i === 0 ? "" : "text-ink-soft"}>{step}</span>
        </li>
      ))}
    </ol>
  );
}

/** What the booking money opens, and the way to the payment page. */
function PaymentNeeded({ id, amount }: { id: number; amount: string }) {
  const [lang] = useLanguage();
  const copy = customerContent[lang].status;
  const { refresh } = useCustomer();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pay = async () => {
    setOpening(true);
    setError(null);
    try {
      const { url } = await startPayment(id);
      window.location.assign(url);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 503 ? copy.payOff : copy.payFailed);
      // The time may have run out in between.
      void refresh();
    }
    setOpening(false);
  };

  return (
    <div className="mt-6">
      <h2 className="text-lg font-semibold leading-7">{copy.unlocks}</h2>
      <ul className="mt-3 flex flex-col gap-3 text-base leading-6">
        {copy.unlockList.map((item) => (
          <li key={item} className="flex gap-3">
            <Icon name="lock" className="h-5 w-5 text-emerald-700" />
            {item}
          </li>
        ))}
      </ul>
      <button type="button" disabled={opening} onClick={() => void pay()} className={`${PRIMARY_BUTTON} mb-3 mt-5`}>
        {opening ? copy.paying : copy.pay(amount)}
      </button>
      <FormError message={error} />
    </div>
  );
}

function WorkerLine({ worker }: { worker: AcceptedWorker }) {
  const [lang] = useLanguage();
  const copy = customerContent[lang].status;
  return (
    <div className="mt-6 flex items-center gap-4">
      <Avatar name={worker.fullName} className="h-14 w-14 text-xl" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-medium leading-7">{worker.fullName}</p>
        <p className="text-base leading-6 text-ink-soft">
          {formatNumber(worker.experienceYears, lang)} {copy.experience}
          {worker.distanceKm !== null && ` · ${formatDistance(worker.distanceKm, lang)} ${copy.away}`}
        </p>
      </div>
      <Link href={`/marketplace/workers/${worker.username}`} className={`flex h-11 shrink-0 items-center text-base ${TEXT_LINK}`}>
        {copy.profile}
      </Link>
    </div>
  );
}
