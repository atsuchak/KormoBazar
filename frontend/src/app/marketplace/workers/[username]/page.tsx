"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { PRIMARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { Banner } from "@/components/customer/Banner";
import { BackLink } from "@/components/customer/BackLink";
import { Calendar } from "@/components/customer/Calendar";
import { Avatar } from "@/components/customer/Avatar";
import { CustomerFrame } from "@/components/customer/CustomerFrame";
import { OnlineMark, RatingMark } from "@/components/customer/WorkerCard";
import { ReportButton } from "@/components/shared/ReportButton";
import { Icon, TradeIcon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { ApiError, fetchWorkerProfile, getUserSession, type WorkerProfileData } from "@/lib/api";
import { busyBetween, busyDays, useBusyTimes } from "@/lib/busy";
import {
  categoryName,
  formatDistance,
  formatMoney,
  formatMonth,
  formatNumber,
  formatTime,
  lastBookingDay,
  MAX_BOOKING_DAYS,
  toDateInput,
} from "@/lib/format";
import { useLanguage } from "@/lib/language";

const subscribeNever = () => () => {};

export default function WorkerProfilePage() {
  return (
    <Suspense>
      <SignedInOnly />
    </Suspense>
  );
}

function SignedInOnly() {
  const { username } = useParams<{ username: string }>();
  const router = useRouter();
  const signedIn = useSyncExternalStore(subscribeNever, () => getUserSession() !== null, () => false);

  useEffect(() => {
    if (!getUserSession()) router.replace("/login");
  }, [router]);

  if (!signedIn) return null;
  return (
    <CustomerFrame>
      <WorkerDetails key={username} username={username} />
    </CustomerFrame>
  );
}

function WorkerDetails({ username }: { username: string }) {
  const [lang] = useLanguage();
  const { worker: copy, nav, calendar, form } = customerContent[lang];
  const [today] = useState(() => toDateInput(new Date()));
  const [days, setDays] = useState<string[]>([]);
  const [worker, setWorker] = useState<WorkerProfileData | null>(null);
  const busy = useBusyTimes(worker?.workerId);
  const [error, setError] = useState<"notFound" | "failed" | null>(null);

  const load = useCallback(() => {
    fetchWorkerProfile(username)
      .then((data) => {
        setWorker(data);
        setError(null);
      })
      .catch((err) =>
        setError(err instanceof ApiError && (err.status === 404 || err.status === 400) ? "notFound" : "failed")
      );
  }, [username]);
  useEffect(() => load(), [load]);

  if (error === "notFound") {
    return (
      <div className="py-12 text-center">
        <p className="text-lg">{copy.notFound}</p>
        <Link href="/marketplace?tab=labor" className={`mx-auto mt-1 flex h-11 w-fit items-center ${TEXT_LINK}`}>
          {nav.workers}
        </Link>
      </div>
    );
  }
  if (!worker) return <LoadState failed={error !== null} onRetry={load} />;

  const facts = [
    copy.experience(formatNumber(worker.experienceYears, lang)),
    copy.travels(formatDistance(worker.serviceRadiusKm, lang)),
    worker.completedJobsCount > 0 && copy.completed(formatNumber(worker.completedJobsCount, lang)),
    worker.memberSince && copy.since(formatMonth(worker.memberSince, lang)),
  ].filter(Boolean);
  // Every poll gives a new list, so this follows the clock closely enough.
  // eslint-disable-next-line react-hooks/purity
  const [busyNow] = busyBetween(busy, Date.now(), Date.now() + 1);
  const own = getUserSession()?.id === worker.workerId;
  const booking = `/requests/new?worker=${username}${days.length > 0 ? `&day=${days.join(",")}` : ""}`;
  const bookLabel = days.length > 1 ? form.sendDays(formatNumber(days.length, lang)) : copy.book;

  return (
    <div className="mx-auto max-w-5xl">
      <Banner className="pt-2 lg:pb-10 lg:pt-6">
        <BackLink href="/marketplace?tab=labor" />
        <div className="flex items-start justify-between gap-5">
          <div className="min-w-0">
            <h1 className="text-[32px] font-semibold leading-[1.25] lg:text-[48px] [overflow-wrap:anywhere]">{worker.fullName}</h1>
            {worker.area && <p className="mt-1 text-lg leading-7 text-ink-soft">{worker.area}</p>}
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
              <RatingMark averageRating={worker.averageRating} totalReviews={worker.totalReviews} />
              {busyNow ? (
                <span className="text-sm text-amber-600">{calendar.busyNow(formatTime(new Date(busyNow.endAt), lang))}</span>
              ) : (
                <OnlineMark online={worker.online} />
              )}
            </p>
          </div>
          <Avatar
            name={worker.fullName}
            src={worker.profileImageUrl}
            className="h-28 w-28 rounded-2xl! text-[48px] lg:h-40 lg:w-40 lg:text-[64px]"
          />
        </div>
      </Banner>
      <div className="mt-1 grid items-start gap-8 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-16">
        <div className="flex min-w-0 flex-col gap-10">
          {worker.gigs.length > 0 && (
            <section>
              <h2 className="mb-3 text-[22px] font-semibold leading-8">{copy.services}</h2>
              <ul className="divide-y divide-ink/10 border-y border-ink/10">
                {worker.gigs.map((gig) => (
                  <li key={gig.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-5">
                    <TradeIcon trade={gig.category.icon} className="h-6 w-6 text-emerald-800" />
                    <div className="min-w-0 flex-1 basis-40">
                      <h3 className="text-lg font-medium leading-7 break-words">{gig.title}</h3>
                      {gig.description && <p className="text-base leading-6 text-ink-soft break-words">{gig.description}</p>}
                      <p className="mt-1 text-lg font-semibold leading-7 tabular-nums">
                        {formatMoney(gig.price, lang)}
                        <span className="text-sm font-normal text-ink-soft">
                          {gig.priceUnit === "FIXED" && " "}
                          {copy.units[gig.priceUnit]}
                        </span>
                      </p>
                    </div>
                    <Link
                      href={`${booking}&gig=${gig.id}`}
                      className={`flex h-12 items-center text-base ${TEXT_LINK}`}
                    >
                      {copy.book}
                      <span className="sr-only">: {gig.title}</span>
                    </Link>
                    {!own && <ReportButton target="GIG" targetId={gig.id} name={gig.title} />}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2 className="text-[22px] font-semibold leading-8">{calendar.title}</h2>
            <p className="text-base text-ink-soft">{calendar.pick}</p>
            <div className="mt-4">
              <Calendar
                value={days}
                onChange={setDays}
                limit={MAX_BOOKING_DAYS}
                min={today}
                max={lastBookingDay()}
                busy={busyDays(busy)}
              />
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-[22px] font-semibold leading-8">{copy.skills}</h2>
            <ul className="flex flex-wrap gap-x-6 gap-y-3 text-base">
              {worker.skills.map((skill) => (
                <li key={skill.id} className="flex items-center gap-2">
                  <TradeIcon trade={skill.icon} className="h-6 w-6 text-emerald-800" />
                  {categoryName(skill, lang)}
                </li>
              ))}
            </ul>
          </section>

          {worker.bio && (
            <section>
              <h2 className="mb-2 text-[22px] font-semibold leading-8">{copy.about}</h2>
              <p className="max-w-prose text-base leading-7 whitespace-pre-line break-words">{worker.bio}</p>
            </section>
          )}

          <section>
            <h2 className="mb-2 text-[22px] font-semibold leading-8">{copy.reviews}</h2>
            {worker.totalReviews === 0 ? (
              <p className="py-4 text-center text-base text-ink-soft">{copy.noReviews}</p>
            ) : (
              <>
                <p className="text-base font-medium">{copy.rating(formatNumber(worker.averageRating, lang, 1))}</p>
                <ul className="mt-3 divide-y divide-ink/8 border-t border-ink/8">
                  {worker.reviews.map((review) => (
                    <li key={review.id} className="py-4 text-base leading-6">
                      <p className="font-medium">
                        {review.reviewerName}
                        <span className="font-normal text-ink-soft"> · {copy.rating(formatNumber(review.rating, lang))}</span>
                      </p>
                      {review.comment && <p className="mt-1 break-words">{review.comment}</p>}
                      <ReportButton target="REVIEW" targetId={review.id} name={review.reviewerName} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>

        <aside className="max-lg:order-first max-lg:border-b max-lg:border-ink/10 max-lg:pb-4 lg:sticky lg:top-8">
          <p className="text-[40px] font-semibold leading-[1.25] tabular-nums">
            {formatMoney(worker.expectedDailyWage, lang)}
            <span className="text-base font-normal text-ink-soft">{copy.perDay}</span>
          </p>
          <ul className="mt-2 text-base leading-7 text-ink-soft">
            {facts.map((fact) => (
              <li key={String(fact)}>{fact}</li>
            ))}
          </ul>
          <Link href={booking} className={`${PRIMARY_BUTTON} mt-5 max-lg:hidden`}>
            {bookLabel}
          </Link>
          <p className="mt-3 flex gap-2 text-sm leading-5 text-ink-soft">
            <Icon name="lock" className="h-5 w-5" />
            {copy.locked}
          </p>
          {!own && <ReportButton target="USER" targetId={worker.workerId} name={worker.fullName} className="-mb-2 mt-1" />}
        </aside>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t border-ink/10 bg-white px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 lg:hidden">
        <p className="shrink-0 text-lg font-semibold tabular-nums">
          {formatMoney(worker.expectedDailyWage, lang)}
          <span className="text-sm font-normal text-ink-soft">{copy.perDay}</span>
        </p>
        <Link href={booking} className={PRIMARY_BUTTON}>
          {bookLabel}
        </Link>
      </div>
    </div>
  );
}
