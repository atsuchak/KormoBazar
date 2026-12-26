"use client";

import { useId, useState, type ReactNode } from "react";
import { Icon } from "@/components/worker/icons";
import { ApplyButton, CustomerPhoto } from "@/components/worker/JobCard";
import { isWaiting } from "@/components/worker/MyWork";
import { workerContent } from "@/data/workerContent";
import type { JobApplication } from "@/lib/api";
import { categoryName, formatMoment, formatMoney, formatWhen } from "@/lib/format";
import { useLanguage } from "@/lib/language";

interface ApplicationRowProps {
  item: JobApplication;
  /** In the place of the photo of the customer. */
  lead?: ReactNode;
  onApplied: () => void;
}

/** An application that waits or did not work out. Its details open in place. An accepted one is shown as its booking. */
export function ApplicationRow({ item, lead, onApplied }: ApplicationRowProps) {
  const [lang] = useLanguage();
  const [open, setOpen] = useState(false);
  const id = useId();
  const copy = workerContent[lang].applications;
  const waiting = isWaiting(item);
  const note = waiting
    ? copy.pendingNote
    : item.withdrawn
      ? copy.withdrawnNote
      : item.status === "REJECTED"
        ? copy.rejectedNote
        : copy.overNote;
  const kind = categoryName(item.category, lang);
  const inside = (
    <>
      {lead ?? <CustomerPhoto src={item.customerImageUrl} />}
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className={`min-w-0 text-base font-semibold leading-7 ${open ? "break-words" : "truncate"}`}>{item.title}</span>
          <span className="shrink-0 text-lg font-semibold leading-7 tabular-nums">{formatMoney(item.wage, lang)}</span>
        </span>
        <span className="block text-sm leading-5 text-ink-soft">{formatMoment(item.startAt, lang)}</span>
        <span className={`block text-sm font-medium leading-5 ${waiting ? "text-amber-800" : ""}`}>{note}</span>
      </span>
      <Icon name="next" className={`h-5 w-5 shrink-0 text-ink-soft transition-transform duration-150 ${open ? "-rotate-90" : "rotate-90"}`} />
    </>
  );
  const row = `flex w-full items-center gap-3 rounded-lg py-3 text-left transition-colors hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700 ${
    waiting ? "" : "text-ink-soft"
  }`;
  return (
    <li>
      <button type="button" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)} className={row}>
        {inside}
      </button>
      {open && (
        <div id={id} className="pb-4 text-base leading-6">
          {kind !== item.title && <p className="font-medium">{kind}</p>}
          <p className="break-words">{item.area}</p>
          <p className="text-ink-soft">{formatWhen(item.startAt, item.endAt, lang)}</p>
          {item.description && <p className="mt-2 whitespace-pre-line break-words">{item.description}</p>}
          {item.withdrawn && item.open && (
            <div className="mt-4">
              <ApplyButton jobId={item.jobPostId} again onApplied={onApplied} />
            </div>
          )}
        </div>
      )}
    </li>
  );
}
