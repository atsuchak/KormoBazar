"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { FormError } from "@/components/auth/Field";
import { CHOICE, PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { TEXT_AREA } from "@/components/shared/StatementForm";
import { Icon } from "@/components/worker/icons";
import { caseContent } from "@/data/caseContent";
import { ApiError, REPORT_REASONS, sendReport, type ReportReason, type ReportTarget } from "@/lib/api";
import { useLanguage } from "@/lib/language";

interface ReportButtonProps {
  target: ReportTarget;
  /** A chat has the id of its work, or of its rental with a minus. */
  targetId: number;
  /** Tells screen readers which one, where a screen has more than one of these. */
  name?: string;
  className?: string;
}

/** Opens a short form about something that is not right. */
export function ReportButton({ target, targetId, name, className = "" }: ReportButtonProps) {
  const [lang] = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`flex h-12 w-fit shrink-0 items-center gap-1.5 rounded-lg text-base text-ink-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-emerald-700 ${className}`}
      >
        <Icon name="flag" className="h-5 w-5" />
        {caseContent[lang].report.button}
        {name && <span className="sr-only">: {name}</span>}
      </button>
      {open && <ReportDialog target={target} targetId={targetId} onClose={() => setOpen(false)} />}
    </>
  );
}

export function ReportDialog({ target, targetId, onClose }: Pick<ReportButtonProps, "target" | "targetId"> & { onClose: () => void }) {
  const [lang] = useLanguage();
  const copy = caseContent[lang].report;
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"writing" | "sending" | "sent">("writing");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => dialogRef.current?.showModal(), []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reason) return;
    setState("sending");
    setError(null);
    try {
      await sendReport({ target, targetId, reason, note: note.trim() || null });
      setState("sent");
    } catch (err) {
      setError((err instanceof ApiError && copy.errors[err.status]) || caseContent[lang].help.failed);
      setState("writing");
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      onClose={onClose}
      onCancel={(e) => state === "sending" && e.preventDefault()}
      className="mx-0 mb-0 mt-auto w-full max-w-none rounded-t-[28px] bg-white text-left text-ink backdrop:bg-ink/50 sm:m-auto sm:max-w-md sm:rounded-2xl"
    >
      <div className="px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-6 text-base leading-6">
        <h2 id={`${id}-title`} className="text-xl font-semibold leading-8">
          {state === "sent" ? copy.sent : copy.title}
        </h2>
        {state === "sent" ? (
          <div role="status">
            <p className="mt-1 text-ink-soft">{copy.sentNote}</p>
            <button type="button" onClick={() => dialogRef.current?.close()} className={`${PRIMARY_BUTTON} mt-5`}>
              {copy.ok}
            </button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <p className="mt-1 text-ink-soft">
              {copy.note} {target === "CHAT" && copy.chatNote}
            </p>
            <fieldset className="mt-4 flex flex-col gap-2">
              <legend className="sr-only">{copy.title}</legend>
              {REPORT_REASONS.map((value) => (
                <label key={value} className={`flex min-h-12 items-center px-4 py-2 ${CHOICE}`}>
                  <input
                    type="radio"
                    name={`${id}-reason`}
                    checked={reason === value}
                    onChange={() => setReason(value)}
                    className="sr-only"
                  />
                  {copy.reasons[value]}
                </label>
              ))}
            </fieldset>
            <label htmlFor={`${id}-note`} className="mb-2 mt-4 block font-medium">
              {reason === "OTHER" ? copy.text : copy.textOptional}
            </label>
            <textarea
              id={`${id}-note`}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              required={reason === "OTHER"}
              maxLength={500}
              rows={3}
              className={TEXT_AREA}
            />
            {error && <div className="mt-3"><FormError message={error} /></div>}
            <div className="mt-4 flex gap-3">
              <button type="button" disabled={state === "sending"} onClick={() => dialogRef.current?.close()} className={SECONDARY_BUTTON}>
                {copy.cancel}
              </button>
              <button
                type="submit"
                disabled={state === "sending" || !reason || (reason === "OTHER" && !note.trim())}
                className={PRIMARY_BUTTON}
              >
                {copy.send}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
