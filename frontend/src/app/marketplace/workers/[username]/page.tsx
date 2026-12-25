"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { PRIMARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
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
  const { worker: copy, nav, calendar } = customerContent[lang];
  const router = useRouter();
  const [today] = useState(() => toDateInput(new Date()));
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
        <Link href="/marketplace?tab=labor" className={`mt-2 inline-block ${TEXT_LINK}`}>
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
  const card = "rounded-2xl border border-ink/10 bg-white p-5";

  return (
    <div className="mx-auto max-w-5xl">
      <BackLink href="/marketplace?tab=labor" />
      <div className="flex items-center gap-4 sm:gap-5">
        <Avatar name={worker.fullName} src={worker.profileImageUrl} className="h-16 w-16 text-2xl sm:text-3xl sm:h-24 sm:w-24" />
        <div className="min-w-0">
          <h1 className="text-[22px] font-semibold leading-8 sm:text-[28px] sm:leading-10 [overflow-wrap:anywhere]">{worker.fullName}</h1>
          {worker.area && <p className="text-base leading-6 text-ink-soft">{worker.area}</p>}
          <p className="flex flex-wrap items-center gap-x-4">
            <RatingMark averageRating={worker.averageRating} totalReviews={worker.totalReviews} />
            {busyNow ? (
              <span className="text-sm text-red-700">{calendar.busyNow(formatTime(new Date(busyNow.endAt), lang))}</span>
            ) : (
              <OnlineMark online={worker.online} />
            )}
          </p>
        </div>
      </div>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-8">
          {worker.gigs.length > 0 && (
            <section>
              <h2 className="mb-3 text-xl font-medium leading-8">{copy.services}</h2>
              <ul className="divide-y divide-ink/8 overflow-hidden rounded-2xl border border-ink/10 bg-white">
                {worker.gigs.map((gig) => (
                  <li key={gig.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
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
                      href={`/requests/new?worker=${username}&gig=${gig.id}`}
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
            <h2 className="text-xl font-medium leading-8">{calendar.title}</h2>
            <p className="mb-3 text-base text-ink-soft">{calendar.pick}</p>
            <Calendar
              value={null}
              onChange={(day) => router.push(`/requests/new?worker=${username}${day === today ? "" : `&day=${day}`}`)}
              min={today}
              max={lastBookingDay()}
              busy={busyDays(busy)}
            />
          </section>

          <section>
            <h2 className="mb-3 text-xl font-medium leading-8">{copy.skills}</h2>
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
              <h2 className="mb-2 text-xl font-medium leading-8">{copy.about}</h2>
              <p className="max-w-prose text-base leading-7 whitespace-pre-line break-words">{worker.bio}</p>
            </section>
          )}

          <section>
            <h2 className="mb-2 text-xl font-medium leading-8">{copy.reviews}</h2>
            {worker.totalReviews === 0 ? (
              <p className="text-base text-ink-soft">{copy.noReviews}</p>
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

        <aside className={`${card} max-lg:order-first lg:sticky lg:top-8`}>
          <p className="text-[28px] font-semibold leading-10 tabular-nums">
            {formatMoney(worker.expectedDailyWage, lang)}
            <span className="text-base font-normal text-ink-soft">{copy.perDay}</span>
          </p>
          <ul className="mt-2 text-base leading-7 text-ink-soft">
            {facts.map((fact) => (
              <li key={String(fact)}>{fact}</li>
            ))}
          </ul>
          <Link href={`/requests/new?worker=${username}`} className={`${PRIMARY_BUTTON} mt-4`}>
            {copy.book}
          </Link>
          <p className="mt-3 flex gap-2 text-sm leading-5 text-ink-soft">
            <Icon name="lock" className="h-5 w-5" />
            {copy.locked}
          </p>
          {!own && <ReportButton target="USER" targetId={worker.workerId} name={worker.fullName} className="-mb-2 mt-1" />}
        </aside>
      </div>
    </div>
  );
}
