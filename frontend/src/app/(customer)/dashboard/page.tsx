"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { KindFilter } from "@/components/customer/KindFilter";
import { NearbyWorkers } from "@/components/customer/NearbyWorkers";
import { RequestRow } from "@/components/customer/RequestRow";
import { GigCard } from "@/components/customer/WorkerCard";
import { Icon, type IconName } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { fetchNearbyGigs, type GigCard as Gig, type WorkCategory } from "@/lib/api";
import { useLanguage } from "@/lib/language";

const RECENT = 3;

export default function CustomerHomePage() {
  const [lang] = useLanguage();
  const { home: copy, nav } = customerContent[lang];
  const { home, requests, failed, refresh, reloadHome } = useCustomer();

  if (!home || !requests) {
    const retry = () => {
      reloadHome();
      void refresh();
    };
    return <LoadState failed={failed} onRetry={retry} />;
  }

  const current = requests.filter(({ status }) => status !== "COMPLETED");
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <NearbyWorkers hasSavedPlace={home.profile.location !== null} />
        <div className="grid gap-4 sm:grid-cols-2">
          <StartLink href="/requests/new" icon="phone" title={nav.request} note={copy.callNote} />
          <StartLink href="/jobs/new" icon="plus" title={nav.post} note={copy.postNote} />
        </div>
      </div>

      {current.length > 0 && (
        <section aria-labelledby="recent-title">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="recent-title" className="text-xl font-medium leading-8">
              {copy.recent}
            </h2>
            <Link href="/requests" className={`text-base ${TEXT_LINK}`}>
              {copy.all}
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-ink/8 overflow-hidden rounded-2xl border border-ink/10 bg-white">
            {current.slice(0, RECENT).map((request) => (
              <RequestRow key={request.id} request={request} />
            ))}
          </ul>
        </section>
      )}

      <Services categories={home.categories} />
    </div>
  );
}

function StartLink({ href, icon, title, note }: { href: string; icon: IconName; title: string; note: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-4 rounded-2xl border border-ink/10 bg-white px-5 py-4 transition-colors hover:border-ink/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
    >
      <Icon name={icon} className="h-6 w-6 text-emerald-800" />
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-medium leading-7">{title}</span>
        <span className="block text-base leading-6 text-ink-soft">{note}</span>
      </span>
      <Icon name="next" className="h-5 w-5 text-ink-soft" />
    </Link>
  );
}

/** Services workers have posted, nearest first. */
function Services({ categories }: { categories: WorkCategory[] }) {
  const [lang] = useLanguage();
  const { home: copy, nav } = customerContent[lang];
  const [kind, setKind] = useState<number | null>(null);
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
      <h1 id="services-title" className="mb-3 text-xl font-medium leading-8">
        {copy.title}
      </h1>
      <KindFilter categories={categories} value={kind} onChange={setKind} />
      {shown?.items.length === 0 && (
        <div className="mt-4 rounded-2xl border border-ink/10 bg-white p-5">
          <p className="text-lg font-medium">{copy.noGigs}</p>
          <p className="mt-1 text-base text-ink-soft">{copy.noGigsNote}</p>
          <Link href={`/jobs/new${kind ? `?work=${kind}` : ""}`} className={`mt-3 inline-block text-base ${TEXT_LINK}`}>
            {nav.post}
          </Link>
        </div>
      )}
      {shown && shown.items.length > 0 && (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
