"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PRIMARY_BUTTON } from "@/components/auth/styles";
import { HiddenNote } from "@/components/shared/HiddenNote";
import { Icon, TradeIcon } from "@/components/worker/icons";
import { LoadState, PageTitle } from "@/components/worker/WorkerShell";
import { caseContent } from "@/data/caseContent";
import { workerContent } from "@/data/workerContent";
import { fetchGigs, saveGig, type Gig } from "@/lib/api";
import { categoryName, formatMoney } from "@/lib/format";
import { useLanguage } from "@/lib/language";

const ACTION =
  "flex h-12 items-center justify-center gap-2 whitespace-nowrap px-2 text-base font-semibold transition-colors hover:bg-ink/3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60";

export default function WorkerGigsPage() {
  const [lang] = useLanguage();
  const copy = workerContent[lang].gigs;
  const [gigs, setGigs] = useState<Gig[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    fetchGigs()
      .then((data) => {
        setGigs(data);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);
  useEffect(() => load(), [load]);

  const replace = (saved: Gig) => setGigs((prev) => prev?.map((gig) => (gig.id === saved.id ? saved : gig)) ?? null);

  return (
    <>
      <PageTitle back="/worker/more">{copy.title}</PageTitle>
      {/* On phones it stays within thumb reach, just above the raised online button. */}
      <div className="px-5 max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(6.5rem+env(safe-area-inset-bottom))] max-md:z-30 md:pb-5">
        <Link href="/worker/work/new" className={`${PRIMARY_BUTTON} h-16 gap-3 text-lg`}>
          <Icon name="plus" className="h-7 w-7" />
          {copy.add}
        </Link>
      </div>
      {/* The space at the end keeps the last service clear of that button. */}
      <div className="flex flex-col gap-3 px-5 pb-20 md:pb-6">
        {gigs?.length === 0 && (
          <div className="py-10 text-center">
            <p className="text-lg font-medium">{copy.empty}</p>
            <p className="mt-1 text-base text-ink-soft">{copy.emptyNote}</p>
          </div>
        )}
        {gigs?.map((gig) => (
          <GigCard key={gig.id} gig={gig} onChange={replace} />
        ))}
      </div>
      {(!gigs || failed) && <LoadState failed={failed} onRetry={load} />}
    </>
  );
}

function GigCard({ gig, onChange }: { gig: Gig; onChange: (gig: Gig) => void }) {
  const [lang] = useLanguage();
  const { gigs: copy, notices } = workerContent[lang];
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const toggle = async () => {
    setSaving(true);
    setFailed(false);
    try {
      const { id, category, ...rest } = gig;
      onChange(await saveGig({ ...rest, categoryId: category.id, active: !gig.active }, id));
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="overflow-hidden rounded-2xl border border-ink/10 bg-white">
      <div className="flex items-start gap-3 px-4 py-3">
        <TradeIcon trade={gig.category.icon} className="h-7 w-7 text-emerald-700" />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold leading-7 break-words">{gig.title}</h2>
          {gig.title !== categoryName(gig.category, lang) && (
            <p className="text-sm leading-5 text-ink-soft">{categoryName(gig.category, lang)}</p>
          )}
          {gig.description && <p className="line-clamp-2 text-sm leading-5 break-words">{gig.description}</p>}
          <p className={`text-sm font-medium leading-5 ${gig.active && !gig.hiddenReason ? "text-emerald-800" : "text-amber-800"}`}>
            {gig.hiddenReason ? caseContent[lang].hidden.short : gig.active ? copy.active : copy.paused}
          </p>
        </div>
        <p className="shrink-0 text-right text-lg font-semibold leading-7 tabular-nums">
          {formatMoney(gig.price, lang)}
          <span className="block text-sm font-normal leading-5 text-ink-soft">{copy.units[gig.priceUnit]}</span>
        </p>
      </div>
      {gig.hiddenReason && (
        <div className="px-4 pb-3">
          <HiddenNote reason={gig.hiddenReason} />
        </div>
      )}
      {failed && (
        <p role="alert" className="px-4 pb-3 text-base text-red-700">
          {notices.failed}
        </p>
      )}
      <div className="grid grid-cols-2 divide-x divide-ink/10 border-t border-ink/10">
        <Link href={`/worker/work/${gig.id}`} className={ACTION}>
          <Icon name="edit" className="h-5 w-5" />
          {copy.edit}
        </Link>
        <button type="button" disabled={saving} onClick={() => void toggle()} className={ACTION}>
          <Icon name={gig.active ? "pause" : "play"} className="h-5 w-5" />
          {gig.active ? copy.pause : copy.resume}
        </button>
      </div>
    </article>
  );
}
