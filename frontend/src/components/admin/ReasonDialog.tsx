"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { errorText } from "@/components/admin/format";
import { DANGER_CONFIRM, INPUT, PRIMARY, SECONDARY } from "@/components/admin/styles";

interface ReasonDialogProps {
  /** Names the user or booking. */
  title: string;
  /** What will happen. */
  text: string;
  reasonLabel: string;
  confirm: string;
  danger?: boolean;
  /** More fields above the reason. */
  children?: ReactNode;
  onConfirm: (reason: string) => Promise<void>;
  /** `changed` is true when the action was saved. */
  onClose: (changed: boolean) => void;
}

/** Confirms an action and asks for its reason. Mount it to open it. */
export function ReasonDialog({ title, text, reasonLabel, confirm, danger, children, onConfirm, onClose }: ReasonDialogProps) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => dialogRef.current?.showModal(), []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError("Please write a reason");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onConfirm(reason.trim());
      onClose(true);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose(false);
      }}
      className="m-auto w-full max-w-md rounded-xl bg-white text-sm text-ink backdrop:bg-ink/40"
    >
      <form onSubmit={submit} className="p-6">
        <h2 id={`${id}-title`} className="text-base font-medium leading-6 [overflow-wrap:anywhere]">
          {title}
        </h2>
        <p className="mt-2 leading-5 text-ink-soft">{text}</p>
        {children}
        <label htmlFor={`${id}-reason`} className="mb-2 mt-4 block font-medium">
          {reasonLabel}
        </label>
        <textarea
          id={`${id}-reason`}
          autoFocus={!children}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={500}
          rows={4}
          aria-describedby={error ? `${id}-error` : undefined}
          aria-invalid={error ? true : undefined}
          className={`w-full py-2 leading-5 ${INPUT}`}
        />
        {error && (
          <p id={`${id}-error`} role="alert" className="mt-2 text-red-700">
            {error}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={() => onClose(false)} className={SECONDARY}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={danger ? DANGER_CONFIRM : PRIMARY}>
            {busy ? "Saving" : confirm}
          </button>
        </div>
      </form>
    </dialog>
  );
}
