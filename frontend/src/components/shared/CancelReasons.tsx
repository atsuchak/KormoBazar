"use client";

import { useState } from "react";
import { CHOICE, SECONDARY_BUTTON } from "@/components/auth/styles";
import { cancelContent } from "@/data/cancelContent";
import type { CancelReason } from "@/lib/api";
import { useLanguage } from "@/lib/language";

export const WORKER_REASONS: CancelReason[] = [
  "SICK_OR_EMERGENCY",
  "TOO_FAR",
  "CANNOT_MAKE_TIME",
  "OTHER_WORK",
  "WORK_IS_DIFFERENT",
  "CUSTOMER_UNREACHABLE",
  "CUSTOMER_ASKED",
];
/** Before the work is confirmed there may be no worker to complain about. */
export const SEARCH_REASONS: CancelReason[] = [
  "CHANGED_PLAN",
  "WRONG_DETAILS",
  "TIME_CHANGED",
  "FOUND_SOMEONE_ELSE",
  "TAKING_TOO_LONG",
];
export const CUSTOMER_REASONS: CancelReason[] = [
  "CHANGED_PLAN",
  "WRONG_DETAILS",
  "TIME_CHANGED",
  "FOUND_SOMEONE_ELSE",
  "WORKER_LATE",
  "WORKER_UNREACHABLE",
  "WORKER_ASKED",
];
export const RENTER_REASONS: CancelReason[] = [
  "RENT_NOT_NEEDED",
  "RENT_OTHER_TIME",
  "FOUND_OTHER_MACHINE",
  "OWNER_UNREACHABLE",
  "OWNER_ASKED",
];
export const OWNER_REASONS: CancelReason[] = ["MACHINE_BROKEN", "MACHINE_NEEDED", "RENTER_UNREACHABLE", "RENTER_ASKED"];

interface CancelReasonsProps {
  reasons: CancelReason[];
  keepLabel: string;
  cancelLabel: string;
  busy: boolean;
  onKeep: () => void;
  onCancel: (reason: CancelReason, note?: string) => void;
}

/** Asks why, and only then lets the user cancel. The last choice takes the user's own words. */
export function CancelReasons({ reasons, keepLabel, cancelLabel, busy, onKeep, onCancel }: CancelReasonsProps) {
  const [lang] = useLanguage();
  const copy = cancelContent[lang];
  const [reason, setReason] = useState<CancelReason | null>(null);
  const [note, setNote] = useState("");
  const own = reason === "OTHER";
  const ready = reason !== null && (!own || note.trim() !== "");

  return (
    <>
      <fieldset data-cancel disabled={busy}>
        <legend className="mb-3 text-base font-medium leading-6">{copy.why}</legend>
        <div className="flex flex-col gap-2">
          {[...reasons, "OTHER" as const].map((value) => (
            <label key={value} className={`flex min-h-12 items-center px-4 py-2.5 text-base leading-6 ${CHOICE}`}>
              <input
                type="radio"
                name="cancel-reason"
                checked={reason === value}
                onChange={() => setReason(value)}
                className="sr-only"
              />
              {copy.reasons[value]}
            </label>
          ))}
        </div>
        {own && (
          <textarea
            aria-label={copy.other}
            placeholder={copy.other}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={300}
            rows={3}
            className="mt-2 w-full rounded-xl border border-ink/20 bg-white px-4 py-3 text-base leading-6 outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700"
          />
        )}
      </fieldset>
      <div className="mt-4 flex gap-3">
        <button type="button" disabled={busy} onClick={onKeep} className={SECONDARY_BUTTON}>
          {keepLabel}
        </button>
        <button
          type="button"
          disabled={busy || !ready}
          onClick={() => reason && onCancel(reason, own ? note.trim() : undefined)}
          className={`${SECONDARY_BUTTON} border-red-700/40! text-red-800! disabled:cursor-not-allowed disabled:opacity-50`}
        >
          {cancelLabel}
        </button>
      </div>
    </>
  );
}
