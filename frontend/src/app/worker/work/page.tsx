"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { Icon, TradeIcon } from "@/components/worker/icons";
import { LoadState, PageTitle } from "@/components/worker/WorkerShell";
import { workerContent } from "@/data/workerContent";
import { fetchGigs, saveGig, type Gig } from "@/lib/api";
import { categoryName, formatMoney } from "@/lib/format";
import { useLanguage } from "@/lib/language";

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
      <div className="flex flex-col gap-3 px-5 pb-6">
        <Link href="/worker/work/new" className={`${PRIMARY_BUTTON} mb-2 h-16 gap-3 text-lg`}>
          <Icon name="plus" className="h-7 w-7" />
          {copy.add}
        </Link>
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
    <article className="rounded-2xl border border-ink/10 bg-white p-4">
      <div className="flex items-start gap-3">
        <TradeIcon trade={gig.category.name} className="h-7 w-7 text-emerald-700" />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold leading-7 break-words">{gig.title}</h2>
          {gig.title !== categoryName(gig.category, lang) && (
            <p className="text-base leading-6 text-ink-soft">{categoryName(gig.category, lang)}</p>
          )}
        </div>
        <p className="text-right text-lg font-semibold leading-7 tabular-nums">
          {formatMoney(gig.price, lang)}
          <span className="block text-sm font-normal text-ink-soft">{copy.units[gig.priceUnit]}</span>
        </p>
      </div>
      {gig.description && <p className="mt-2 line-clamp-3 text-base leading-6 break-words">{gig.description}</p>}
      <p className={`mt-3 text-base font-medium ${gig.active ? "text-emerald-800" : "text-amber-800"}`}>
        {gig.active ? copy.active : copy.paused}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Link href={`/worker/work/${gig.id}`} className={`${SECONDARY_BUTTON} gap-2 whitespace-nowrap px-2!`}>
          <Icon name="edit" className="h-5 w-5" />
          {copy.edit}
        </Link>
        <button type="button" disabled={saving} onClick={() => void toggle()} className={`${SECONDARY_BUTTON} gap-2 whitespace-nowrap px-2!`}>
          <Icon name={gig.active ? "pause" : "play"} className="h-5 w-5" />
          {gig.active ? copy.pause : copy.resume}
        </button>
      </div>
      {failed && (
        <p role="alert" className="mt-3 text-base text-red-700">
          {notices.failed}
        </p>
      )}
    </article>
  );
}
