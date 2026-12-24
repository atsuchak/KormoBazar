"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { FormError } from "@/components/auth/Field";
import { PRIMARY_BUTTON, SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { Avatar } from "@/components/customer/Avatar";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { BillRows } from "@/components/shared/BillRows";
import { customerContent } from "@/data/customerContent";
import { ratingContent } from "@/data/ratingContent";
import { answerCompletion, ApiError, changeWorkRequest, fetchPendingReviews, getUserSession, sendReview, type PendingReview } from "@/lib/api";
import { categoryName, formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";

const STARS = [1, 2, 3, 4, 5];
const STAR = "M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.3l-5.7 3 1.1-6.3L2.8 9.5l6.4-.9Z";

// shortcut: skipping is remembered per browser, another device asks once more. Save it on the server if that annoys.
const skippedKey = () => `kormobazar_skipped_ratings_${getUserSession()?.id}`;

function readSkipped(): number[] {
  try {
    return JSON.parse(localStorage.getItem(skippedKey()) ?? "[]") as number[];
  } catch {
    return [];
  }
}

/** Asks whether the work is done when the other side says so, then for a rating. The user can skip both. */
export function RatingPrompt() {
  const { items, version } = useNotifications();
  const [pending, setPending] = useState<PendingReview | null>(null);
  const loaded = items !== null;

  // Every step sends a notification, so a new one is the moment to look.
  useEffect(() => {
    if (!loaded) return;
    fetchPendingReviews().then(
      (list) => {
        const skipped = readSkipped();
        setPending(list.find(({ requestId, completed }) => !completed || !skipped.includes(requestId)) ?? null);
      },
      () => undefined
    );
  }, [loaded, version]);

  if (!pending) return null;
  const Dialog = pending.completed ? RatingDialog : CompletionDialog;
  return <Dialog key={`${pending.requestId}-${pending.completed}`} review={pending} onClose={() => setPending(null)} />;
}

interface DialogProps {
  review: PendingReview;
  onClose: () => void;
}

/** Slides over any screen, with the other person on top. */
function PersonDialog({ review, title, onCancel, children }: { review: PendingReview; title: string; onCancel: () => void; children: ReactNode }) {
  const [lang] = useLanguage();
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => dialogRef.current?.showModal(), []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="work-question"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="mx-0 mb-0 mt-auto w-full max-w-none rounded-t-[28px] bg-white text-ink backdrop:bg-ink/50 sm:m-auto sm:max-w-md sm:rounded-2xl"
    >
      <div className="flex flex-col items-center px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-6">
        <Avatar name={review.otherName} src={review.otherImageUrl} className="h-16 w-16 text-2xl" />
        <h2 id="work-question" className="mt-3 text-center text-xl font-semibold leading-8 [overflow-wrap:anywhere]">
          {title}
        </h2>
        <p className="text-base leading-6 text-ink-soft">{categoryName(review.category, lang)}</p>
        {review.bill && (
          <div className="mt-4 w-full">
            <BillRows bill={review.bill} worker={getUserSession()?.role === "WORKER"} />
          </div>
        )}
        {children}
      </div>
    </dialog>
  );
}

/** Skipping only closes it for now, since the other side is waiting for an answer. */
function CompletionDialog({ review, onClose }: DialogProps) {
  const [lang] = useLanguage();
  const copy = ratingContent[lang];
  const { reload, markChanged } = useNotifications();
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  const answer = async (choice: "complete" | "not-complete") => {
    setSending(true);
    setFailed(false);
    try {
      if (getUserSession()?.role === "WORKER") await answerCompletion(review.requestId, choice);
      else await changeWorkRequest(review.requestId, choice);
    } catch (err) {
      // 409: already answered from another tab or device.
      if (!(err instanceof ApiError && err.status === 409)) {
        setFailed(true);
        setSending(false);
        return;
      }
    }
    onClose();
    reload();
    markChanged();
  };

  return (
    <PersonDialog review={review} title={copy.confirm.title(review.otherName)} onCancel={() => !sending && onClose()}>
      {failed && <FormError message={copy.confirm.failed} />}
      <div className="mt-6 flex w-full gap-3">
        <button type="button" disabled={sending} onClick={() => void answer("not-complete")} className={SECONDARY_BUTTON}>
          {copy.confirm.no}
        </button>
        <button type="button" disabled={sending} onClick={() => void answer("complete")} className={PRIMARY_BUTTON}>
          {copy.confirm.yes}
        </button>
      </div>
      <button type="button" disabled={sending} onClick={onClose} className={`mt-2 h-12 px-4 ${TEXT_LINK}`}>
        {copy.skip}
      </button>
    </PersonDialog>
  );
}

function RatingDialog({ review, onClose }: DialogProps) {
  const [lang] = useLanguage();
  const copy = ratingContent[lang];
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  const skip = () => {
    localStorage.setItem(skippedKey(), JSON.stringify([...readSkipped(), review.requestId]));
    onClose();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    setFailed(false);
    try {
      await sendReview({ requestId: review.requestId, rating, comment: comment.trim() || null });
      onClose();
    } catch (err) {
      // Already rated from another tab or device.
      if (err instanceof ApiError && err.status === 409) onClose();
      setFailed(true);
      setSending(false);
    }
  };

  return (
    <PersonDialog review={review} title={copy.title(review.otherName)} onCancel={() => !sending && skip()}>
      <form onSubmit={submit} className="flex w-full flex-col items-center">
        <fieldset className="mt-4">
          <legend className="sr-only">{copy.stars}</legend>
          <div className="flex">
            {STARS.map((value) => (
              <label
                key={value}
                className="cursor-pointer rounded-xl p-1.5 has-focus-visible:outline-2 has-focus-visible:outline-emerald-700"
              >
                <input
                  type="radio"
                  name="rating"
                  checked={rating === value}
                  onChange={() => setRating(value)}
                  className="sr-only"
                />
                <span className="sr-only">{customerContent[lang].worker.rating(formatNumber(value, lang))}</span>
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  strokeWidth={1.5}
                  strokeLinejoin="round"
                  className={`h-10 w-10 transition-colors ${
                    value <= rating ? "fill-amber-400 stroke-amber-600" : "fill-transparent stroke-ink/35"
                  }`}
                >
                  <path d={STAR} />
                </svg>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-4 w-full">
          <label htmlFor="rating-comment" className="mb-2 block text-base font-medium">
            {copy.comment}
          </label>
          <textarea
            id="rating-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={500}
            rows={3}
            className="w-full rounded-xl border border-ink/20 bg-white px-4 py-3 text-base leading-6 outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700"
          />
        </div>

        {failed && <FormError message={copy.failed} />}
        <div className="mt-4 flex w-full gap-3">
          <button type="button" disabled={sending} onClick={skip} className={SECONDARY_BUTTON}>
            {copy.skip}
          </button>
          <button type="submit" disabled={sending || rating === 0} className={PRIMARY_BUTTON}>
            {copy.send}
          </button>
        </div>
      </form>
    </PersonDialog>
  );
}
