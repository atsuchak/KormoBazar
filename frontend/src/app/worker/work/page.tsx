"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PRIMARY_BUTTON } from "@/components/auth/styles";
import { HiddenNote } from "@/components/shared/HiddenNote";
import { Dock } from "@/components/worker/Dock";
import { Icon } from "@/components/worker/icons";
import { LoadState, PageTitle } from "@/components/worker/WorkerShell";
import { caseContent } from "@/data/caseContent";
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
      <Dock className="md:px-5 md:pb-5">
        <Link href="/worker/work/new" className={`${PRIMARY_BUTTON} gap-3 rounded-[20px]!`}>
          <Icon name="plus" />
          {copy.add}
        </Link>
      </Dock>
      {/* The space at the end keeps the last service clear of that button. */}
      <div className="px-5 pb-20 md:pb-6">
        {gigs?.length === 0 && (
          <div className="py-10 text-center">
            <p className="text-lg font-medium">{copy.empty}</p>
            <p className="mt-1 text-base text-ink-soft">{copy.emptyNote}</p>
          </div>
        )}
        {gigs && gigs.length > 0 && (
          <>
            <p className="mb-4 text-base leading-6 text-ink-soft">{copy.switchNote}</p>
            <ul className="divide-y divide-ink/10 border-y border-ink/10">
              {gigs.map((gig) => (
                <GigRow key={gig.id} gig={gig} onChange={replace} />
              ))}
            </ul>
          </>
        )}
      </div>
      {(!gigs || failed) && <LoadState failed={failed} onRetry={load} />}
    </>
  );
}

/** One line of the price list. The name and the price lead to the form, the switch shows or hides it for customers. */
function GigRow({ gig, onChange }: { gig: Gig; onChange: (gig: Gig) => void }) {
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

  const category = categoryName(gig.category, lang);
  const word = gig.hiddenReason ? caseContent[lang].hidden.short : gig.active ? copy.on : copy.off;
  return (
    <li className="py-1">
      <div className="flex items-center gap-3">
        <Link
          href={`/worker/work/${gig.id}`}
          className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg py-3 transition-colors hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
        >
          <span className={`min-w-0 ${gig.active ? "" : "text-ink-soft"}`}>
            <span className="line-clamp-2 text-lg font-semibold leading-7 break-words">{gig.title}</span>
            {gig.title !== category && <span className="block text-sm leading-5 text-ink-soft">{category}</span>}
            <span className="mt-0.5 flex items-center gap-1 text-sm font-medium leading-5 text-emerald-800">
              <Icon name="edit" className="h-4 w-4" />
              {copy.edit}
            </span>
          </span>
          <span className={`shrink-0 text-right text-xl font-semibold leading-7 tabular-nums ${gig.active ? "" : "text-ink-soft"}`}>
            {formatMoney(gig.price, lang)}
            <span className="block text-sm font-normal leading-5 text-ink-soft">{copy.units[gig.priceUnit]}</span>
          </span>
        </Link>
        <button
          type="button"
          role="switch"
          aria-checked={gig.active}
          aria-label={gig.title}
          disabled={saving}
          onClick={() => void toggle()}
          className="flex min-h-14 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-lg focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:opacity-60"
        >
          <span className={`flex h-7 w-12 rounded-full p-1 transition-colors ${gig.active ? "bg-lagoon" : "bg-ink/40"}`}>
            <span className={`h-5 w-5 rounded-full bg-white transition-transform duration-150 ${gig.active ? "translate-x-5" : ""}`} />
          </span>
          <span
            className={`text-sm font-medium leading-5 ${gig.hiddenReason ? "text-amber-800" : gig.active ? "text-emerald-800" : "text-ink-soft"}`}
          >
            {word}
          </span>
        </button>
      </div>
      {gig.hiddenReason && (
        <div className="pb-3">
          <HiddenNote reason={gig.hiddenReason} />
        </div>
      )}
      {failed && (
        <p role="alert" className="pb-3 text-base text-red-700">
          {notices.failed}
        </p>
      )}
    </li>
  );
}
