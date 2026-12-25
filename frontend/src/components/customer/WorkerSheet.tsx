"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { PRIMARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { Avatar } from "@/components/customer/Avatar";
import { OnlineMark, RatingMark } from "@/components/customer/WorkerCard";
import { Icon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { fetchWorkerProfile, type MapWorker, type WorkCategory, type WorkerProfileData } from "@/lib/api";
import { categoryName, formatDistance, formatMoney, formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";

interface WorkerSheetProps {
  /** Everyone at the tapped pin. */
  workers: MapWorker[];
  /** The work the customer is most likely looking for. */
  kindOf: (worker: MapWorker) => WorkCategory;
  /** Workers can go offline while the sheet is open. */
  isOnline: (worker: MapWorker) => boolean;
  onClose: () => void;
}

/** Opens over the map, from the bottom on phones: a list when the pin stands for several workers, then one worker. */
export function WorkerSheet({ workers, kindOf, isOnline, onClose }: WorkerSheetProps) {
  const [lang] = useLanguage();
  const { map: copy } = customerContent[lang];
  const [chosen, setChosen] = useState(workers.length === 1 ? workers[0] : null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Next.js can keep a left page mounted, an open dialog would block the next one.
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="sheet-title"
      onCancel={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={`mx-0 mb-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-[28px] bg-white text-ink backdrop:bg-ink/50 sm:m-auto sm:max-w-md sm:rounded-2xl ${
        lang === "bn" ? "font-bangla-mode" : "font-english-mode"
      }`}
    >
      <div className="px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3">
        <button
          type="button"
          onClick={onClose}
          aria-label={copy.close}
          className="-mr-2 ml-auto flex h-11 w-11 items-center justify-center rounded-lg text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-emerald-700"
        >
          <Icon name="close" />
        </button>
        {chosen ? (
          <OneWorker worker={chosen} kind={kindOf(chosen)} online={isOnline(chosen)} onLeave={onClose} />
        ) : (
          <>
            <h2 id="sheet-title" className="text-xl font-semibold leading-8">
              {copy.several(formatNumber(workers.length, lang))}
            </h2>
            <ul className="mt-2 divide-y divide-ink/8">
              {workers.map((worker) => (
                <li key={worker.workerId}>
                  <button
                    type="button"
                    onClick={() => setChosen(worker)}
                    className="flex w-full items-center gap-3 py-3 text-left focus-visible:outline-2 focus-visible:outline-emerald-700"
                  >
                    <Avatar name={worker.fullName} src={worker.profileImageUrl} className="h-11 w-11 text-lg" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-medium leading-6">{worker.fullName}</span>
                      <span className="block truncate text-sm leading-5 text-ink-soft">
                        {categoryName(kindOf(worker), lang)} · {formatDistance(worker.distanceKm, lang)}
                      </span>
                    </span>
                    <Icon name="next" className="h-5 w-5 text-ink-soft" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </dialog>
  );
}

interface OneWorkerProps {
  worker: MapWorker;
  kind: WorkCategory;
  online: boolean;
  onLeave: () => void;
}

function OneWorker({ worker, kind, online, onLeave }: OneWorkerProps) {
  const [lang] = useLanguage();
  const { worker: copy, map, market } = customerContent[lang];
  const { username } = worker;
  const [profile, setProfile] = useState<WorkerProfileData | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    fetchWorkerProfile(username)
      .then((data) => {
        setProfile(data);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [username]);
  useEffect(() => load(), [load]);

  return (
    <>
      <div className="flex items-center gap-4">
        <Avatar name={worker.fullName} src={worker.profileImageUrl} className="h-16 w-16 text-2xl" />
        <div className="min-w-0 flex-1">
          <h2 id="sheet-title" className="text-xl font-semibold leading-8 [overflow-wrap:anywhere]">
            {worker.fullName}
          </h2>
          <p className="flex flex-wrap items-center gap-x-4">
            <span role="status" className="text-sm text-ink-soft">
              {online ? <OnlineMark online /> : map.offline}
            </span>
            {profile && <RatingMark averageRating={profile.averageRating} totalReviews={profile.totalReviews} />}
          </p>
        </div>
      </div>
      <p className="mt-3 text-base leading-6">{worker.skills.map((skill) => categoryName(skill, lang)).join(", ")}</p>
      <p className="text-base leading-6 text-ink-soft">
        {formatDistance(worker.distanceKm, lang)} · {market.years(formatNumber(worker.experienceYears, lang))} ·{" "}
        {formatMoney(worker.expectedDailyWage, lang)}
        {copy.perDay}
      </p>

      {!profile ? (
        <LoadState failed={failed} onRetry={load} />
      ) : profile.gigs.length > 0 ? (
        <section className="mt-4">
          <h3 className="text-base font-semibold">{copy.services}</h3>
          <ul className="divide-y divide-ink/8">
            {profile.gigs.map((gig) => (
              <li key={gig.id}>
                <Link
                  href={`/requests/new?worker=${username}&gig=${gig.id}`}
                  onClick={onLeave}
                  className="flex min-h-14 items-center gap-3 py-2 transition-colors hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
                >
                  <span className="min-w-0 flex-1 break-words text-base leading-6">{gig.title}</span>
                  <span className="shrink-0 text-base font-semibold tabular-nums">
                    {formatMoney(gig.price, lang)}
                    <span className="text-sm font-normal text-ink-soft">
                      {gig.priceUnit === "FIXED" && " "}
                      {copy.units[gig.priceUnit]}
                    </span>
                  </span>
                  <Icon name="next" className="h-5 w-5 text-ink-soft" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="mt-4 text-base leading-6 text-ink-soft">{map.noGig}</p>
      )}

      <Link href={`/requests/new?worker=${username}&work=${kind.id}`} onClick={onLeave} className={`${PRIMARY_BUTTON} mt-4`}>
        {copy.book}
      </Link>
      <Link
        href={`/marketplace/workers/${username}`}
        onClick={onLeave}
        className={`mx-auto mt-1 flex h-12 w-fit items-center text-base ${TEXT_LINK}`}
      >
        {copy.details}
      </Link>
    </>
  );
}
