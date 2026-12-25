"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { FormError } from "@/components/auth/Field";
import { PRIMARY_BUTTON, SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { Avatar } from "@/components/customer/Avatar";
import { BackLink } from "@/components/customer/BackLink";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { RefundSplit } from "@/components/customer/RefundSplit";
import { RequestSlip } from "@/components/customer/RequestSlip";
import { SearchClock } from "@/components/customer/SearchClock";
import { WorkerOnMap } from "@/components/customer/WorkerOnMap";
import { AdminHelp, isWithAdmin } from "@/components/shared/AdminHelp";
import { BillRows } from "@/components/shared/BillRows";
import { CancelReasons, CUSTOMER_REASONS, SEARCH_REASONS } from "@/components/shared/CancelReasons";
import { Icon } from "@/components/worker/icons";
import { useSecondsUntil } from "@/components/worker/WorkerProvider";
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
import { categoryName, formatCountdown, formatDistance, formatMoment, formatMoney, formatNumber, isPast } from "@/lib/format";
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
        <Link href="/requests" className={`mt-2 inline-block ${TEXT_LINK}`}>
          {copy.nav.work}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-5xl items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0">
        <BackLink href={isOngoing(request) ? "/requests" : "/requests/history"} />
        {failed && (
          <p role="status" className="mb-4 rounded-xl bg-amber-100 px-4 py-3 text-base text-amber-950">
            {chatContent[lang].reconnecting}
          </p>
        )}
        {/* A new key per state, so an open cancel question or an old error does not carry over. */}
        <StatusPanel key={`${id}-${request.status}-${request.completionBy}`} request={request} receivedAt={receivedAt} />
      </div>
      <RequestSlip
        title={copy.status.slip}
        category={request.category}
        amount={request.offerAmount}
        place={request.address}
        startAt={request.startAt}
        endAt={request.endAt}
        note={request.note}
      />
    </div>
  );
}

function StatusPanel({ request, receivedAt }: { request: WorkRequest; receivedAt: number }) {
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
  const advance = formatMoney(request.advanceAmount ?? 0, lang);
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
    AWAITING_PAYMENT: copy.payNote(advance),
    DECLINED: copy.declinedNote,
    CONFIRMED: withAdmin ? null : submitted ? copy.submittedNote : waiting ? copy.waitingNote : over ? copy.overNote : working ? copy.workingSince(formatMoment(request.startedAt!, lang)) : copy.confirmedNote,
    COMPLETED: null,
    EXPIRED: worker ? missedNote : copy.nobodyNote,
    CANCELLED: noShow ? copy.noShowDoneNote : byWorker ? copy.workerCancelledNote : byAdmin ? help.cancelledNote : null,
  }[status];

  return (
    <section className="rounded-2xl border border-ink/10 bg-white p-5 sm:p-8">
      <div role="status">
        <h1 className="text-[28px] font-semibold leading-10 [overflow-wrap:anywhere]">{heading}</h1>
        {status === "OPEN" && request.replacement && (
          <p className="mt-1 text-base leading-6 text-ink-soft">{copy.replacingNote}</p>
        )}
        {explanation && <p className="mt-1 text-base leading-6 text-ink-soft">{explanation}</p>}
      </div>

      {status === "CONFIRMED" && !request.bill && !withAdmin && (
        <p className="mt-1 text-base leading-6 text-ink-soft">
          {copy.extraNote(formatMoney(request.extraHourlyRate, lang))}
        </p>
      )}

      {result && (status === "AWAITING_PAYMENT" || ((paid === "review" || paid === "refunded") && status !== "CONFIRMED" && status !== "COMPLETED")) && (
        <p role="status" className="mt-4 rounded-xl bg-amber-100 px-4 py-3 text-base leading-6 text-amber-950">
          {result}
        </p>
      )}

      {status === "OPEN" && (
        <SearchClock label={copy.searchTime} deadline={receivedAt + (request.secondsLeft ?? 0) * 1000} />
      )}
      {status !== "OPEN" && hasDeadline(status) && (
        <Countdown label={copy.holdTime} deadline={receivedAt + (request.secondsLeft ?? 0) * 1000} />
      )}
      {home && request.refund !== null && status !== "CONFIRMED" && status !== "COMPLETED" && (
        <div className="mt-6">
          <RefundSplit refund={request.refund} advance={home.advanceAmount} cancelled />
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
              {home && request.refund !== null && (
                <div className="mb-4">
                  <RefundSplit refund={home.advanceAmount} advance={home.advanceAmount} cancelled={false} />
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
              className={`${SECONDARY_BUTTON} border-red-700/40! text-red-800!`}
            >
              {copy.noShow}
            </button>
          ))}
        {(isActiveRequest(request) || request.cancellable) &&
          (asking === "cancel" ? (
            <div role="group" aria-label={cancelAsk} className={request.cancellable ? "mt-3" : undefined}>
              <p className="mb-3 text-base font-medium">{cancelAsk}</p>
              {request.cancellable && kind === "LIVE" && (
                <p className="-mt-2 mb-3 text-base leading-6 text-ink-soft">{copy.cancelWorkNote}</p>
              )}
              {home && request.refund !== null && (
                <div className="mb-4">
                  <RefundSplit refund={request.refund} advance={home.advanceAmount} cancelled={false} />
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
            <button type="button" disabled={busy} onClick={() => setAsking("cancel")} className={SECONDARY_BUTTON}>
              {request.cancellable ? copy.cancelWork : copy.cancel}
            </button>
          ))}
      </div>
    </section>
  );
}

function Countdown({ label, deadline }: { label: string; deadline: number }) {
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
      <h2 className="text-base font-medium">{copy.unlocks}</h2>
      <ul className="mt-2 flex flex-col gap-2 text-base leading-6 text-ink-soft">
        {copy.unlockList.map((item) => (
          <li key={item} className="flex gap-3">
            <Icon name="lock" className="h-5 w-5" />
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
    <div className="mt-6 flex items-center gap-4 border-y border-ink/8 py-4">
      <Avatar name={worker.fullName} className="h-12 w-12 text-lg" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-medium leading-7">{worker.fullName}</p>
        <p className="text-base leading-6 text-ink-soft">
          {formatNumber(worker.experienceYears, lang)} {copy.experience}
          {worker.distanceKm !== null && ` · ${formatDistance(worker.distanceKm, lang)} ${copy.away}`}
        </p>
      </div>
      <Link href={`/marketplace/workers/${worker.username}`} className={`shrink-0 text-base ${TEXT_LINK}`}>
        {copy.profile}
      </Link>
    </div>
  );
}
