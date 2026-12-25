"use client";

import { caseContent } from "@/data/caseContent";
import { useLanguage } from "@/lib/language";

/** Tells the owner of a hidden post, gig or machine why nobody sees it. */
export function HiddenNote({ reason, extra }: { reason: string | null; extra?: string }) {
  const [lang] = useLanguage();
  const copy = caseContent[lang].hidden;
  if (!reason) return null;
  return (
    <div role="status" className="rounded-xl bg-amber-100 px-4 py-3 text-base leading-6 text-amber-950">
      <p className="font-semibold">{copy.title}</p>
      <p className="[overflow-wrap:anywhere]">{copy.reason(reason)}</p>
      {extra && <p>{extra}</p>}
    </div>
  );
}
