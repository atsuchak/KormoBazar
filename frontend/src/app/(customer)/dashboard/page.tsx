"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { KindFilter } from "@/components/customer/KindFilter";
import { NearbyWorkers } from "@/components/customer/NearbyWorkers";
import { NextBooking } from "@/components/customer/NextBooking";
import { GigCard } from "@/components/customer/WorkerCard";
import { Icon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { machineContent } from "@/data/machineContent";
import { fetchNearbyGigs, byUrgency, isOngoing, type GigCard as Gig } from "@/lib/api";
import { useLanguage } from "@/lib/language";

/** Cards of ongoing work. The others are in My work. */
const ONGOING_SHOWN = 5;

export default function CustomerHomePage() {
  const [lang] = useLanguage();
  const copy = customerContent[lang].home;
  const { home, requests, failed, refresh, reloadHome } = useCustomer();
  // One choice for the map and the services below it.
  const [kind, setKind] = useState<number | null>(null);

  if (!home || !requests) {
    const retry = () => {
      reloadHome();
      void refresh();
    };
    return <LoadState failed={failed} onRetry={retry} />;
  }

  const ongoing = requests.filter((request) => !request.replacedBy && isOngoing(request)).sort(byUrgency);
  return (
    <NearbyWorkers hasSavedPlace={home.profile.location !== null} kind={kind}>
      <div className={`grid items-start gap-8 lg:gap-12 ${ongoing.length > 0 ? "lg:grid-cols-[minmax(0,1fr)_340px]" : ""}`}>
        {ongoing.length > 0 && (
          <section aria-labelledby="ongoing-title" className="min-w-0 lg:order-last">
            <div className="flex items-center justify-between gap-4">
              <h2 id="ongoing-title" className="text-[22px] font-semibold leading-8">
                {copy.ongoing}
              </h2>
              <Link href="/requests" className={`flex h-11 items-center text-base ${TEXT_LINK}`}>
                {copy.all}
              </Link>
            </div>
            {/* Side by side to swipe on phones, below each other on computers. */}
            <ul className="-mx-4 mt-1 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:flex-col lg:px-0">
              {ongoing.slice(0, ONGOING_SHOWN).map((request) => (
                <li key={request.id} className={`shrink-0 snap-start ${ongoing.length === 1 ? "w-full" : "w-[84%] sm:w-80 lg:w-full"}`}>
                  <NextBooking request={request} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="flex min-w-0 flex-col gap-6">
          <KindFilter categories={home.categories} value={kind} onChange={setKind} />
          <Link
            href="/marketplace?tab=equipment"
            className="flex h-16 items-center gap-3 border-y border-ink/10 text-lg font-medium transition-colors hover:bg-ink/3 focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            <Icon name="machine" className="h-7 w-7 text-emerald-800" />
            <span className="flex-1">{machineContent[lang].find}</span>
            <Icon name="next" className="h-5 w-5 text-ink-soft" />
          </Link>
          <Services kind={kind} />
        </div>
      </div>
    </NearbyWorkers>
  );
}

/** Services workers have posted, nearest first. */
function Services({ kind }: { kind: number | null }) {
  const [lang] = useLanguage();
  const { home: copy, nav } = customerContent[lang];
  const [list, setList] = useState<{ kind: number | null; page: number; items: Gig[]; hasMore: boolean } | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback((nextKind: number | null, page: number) => {
    fetchNearbyGigs(nextKind, page)
      .then((data) => {
        setFailed(false);
        setList((prev) => {
          const kept = page > 0 && prev?.kind === nextKind ? prev.items : [];
          // New services can shift pages, so drop the ones that are already listed.
          const added = data.items.filter((gig) => !kept.some((old) => old.id === gig.id));
          return { kind: nextKind, page, items: [...kept, ...added], hasMore: data.hasMore };
        });
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => load(kind, 0), [load, kind]);

  // A slow answer for another kind must not show under this one.
  const shown = list?.kind === kind ? list : null;

  return (
    <section aria-labelledby="services-title">
      <div className="flex items-center justify-between gap-4">
        <h2 id="services-title" className="text-[22px] font-semibold leading-8">
          {copy.title}
        </h2>
        <Link href="/marketplace?tab=labor" className={`flex h-11 items-center text-base ${TEXT_LINK}`}>
          {copy.allWorkers}
        </Link>
      </div>
      {shown?.items.length === 0 && (
        <div className="mt-2 rounded-2xl border border-ink/10 bg-white p-5 text-center">
          <p className="text-lg font-medium">{copy.noGigs}</p>
          <p className="mt-1 text-base text-ink-soft">{copy.noGigsNote}</p>
          <Link href={`/jobs/new${kind ? `?work=${kind}` : ""}`} className={`mx-auto mt-1 flex h-11 w-fit items-center text-base ${TEXT_LINK}`}>
            {nav.post}
          </Link>
        </div>
      )}
      {shown && shown.items.length > 0 && (
        <ul className="mt-2 grid grid-cols-1 gap-x-10 border-t border-ink/10 md:grid-cols-2">
          {shown.items.map((gig) => (
            <li key={gig.id}>
              <GigCard gig={gig} />
            </li>
          ))}
        </ul>
      )}
      {shown?.hasMore && !failed && (
        <button type="button" onClick={() => load(kind, shown.page + 1)} className={`${SECONDARY_BUTTON} mt-5 sm:w-fit!`}>
          {copy.more}
        </button>
      )}
      {(!shown || failed) && <LoadState failed={failed} onRetry={() => load(kind, shown ? shown.page + 1 : 0)} />}
    </section>
  );
}
