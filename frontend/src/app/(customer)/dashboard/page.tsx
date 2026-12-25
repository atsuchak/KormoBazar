"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { KindFilter } from "@/components/customer/KindFilter";
import { NearbyWorkers } from "@/components/customer/NearbyWorkers";
import { RequestRow } from "@/components/customer/RequestRow";
import { GigCard } from "@/components/customer/WorkerCard";
import { Icon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { machineContent } from "@/data/machineContent";
import { fetchNearbyGigs, hasDeadline, isOngoing, type GigCard as Gig } from "@/lib/api";
import { useLanguage } from "@/lib/language";

const ONGOING_SHOWN = 3;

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

  // What the customer has to do within minutes comes first, then the next work.
  const ongoing = requests
    .filter((request) => !request.replacedBy && isOngoing(request))
    .sort(
      (a, b) =>
        Number(hasDeadline(b.status)) - Number(hasDeadline(a.status)) || Date.parse(a.startAt) - Date.parse(b.startAt)
    );
  return (
    <div className="flex flex-col gap-7">
      {ongoing.length > 0 && (
        <section aria-labelledby="ongoing-title">
          <div className="flex items-center justify-between gap-4">
            <h2 id="ongoing-title" className="text-xl font-semibold leading-8">
              {copy.ongoing}
            </h2>
            <Link href="/requests" className={`flex h-11 items-center text-base ${TEXT_LINK}`}>
              {copy.all}
            </Link>
          </div>
          <ul className="mt-2 divide-y divide-ink/8 overflow-hidden rounded-2xl border border-ink/10 bg-white">
            {ongoing.slice(0, ONGOING_SHOWN).map((request) => (
              <RequestRow key={request.id} request={request} />
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-col gap-4">
        <NearbyWorkers hasSavedPlace={home.profile.location !== null} kind={kind} />
        <Link href="/marketplace?tab=equipment" className={`${SECONDARY_BUTTON} gap-2`}>
          <Icon name="machine" className="h-6 w-6 text-emerald-800" />
          {machineContent[lang].find}
        </Link>
        <KindFilter categories={home.categories} value={kind} onChange={setKind} colored />
        <Services kind={kind} />
      </div>
    </div>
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
        <h2 id="services-title" className="text-xl font-semibold leading-8">
          {copy.title}
        </h2>
        <Link href="/marketplace?tab=labor" className={`flex h-11 items-center text-base ${TEXT_LINK}`}>
          {copy.allWorkers}
        </Link>
      </div>
      {shown?.items.length === 0 && (
        <div className="mt-2 rounded-2xl border border-ink/10 bg-white p-5">
          <p className="text-lg font-medium">{copy.noGigs}</p>
          <p className="mt-1 text-base text-ink-soft">{copy.noGigsNote}</p>
          <Link href={`/jobs/new${kind ? `?work=${kind}` : ""}`} className={`mt-3 inline-block text-base ${TEXT_LINK}`}>
            {nav.post}
          </Link>
        </div>
      )}
      {shown && shown.items.length > 0 && (
        <ul className="mt-2 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
