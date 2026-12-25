"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { FormError } from "@/components/auth/Field";
import { PRIMARY_BUTTON } from "@/components/auth/styles";

export const TEXT_AREA =
  "w-full rounded-xl border border-ink/20 bg-white px-4 py-3 text-base leading-6 outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700";

interface StatementFormProps {
  label: string;
  send: string;
  failed: string;
  onSend: (text: string) => Promise<void>;
  /** A button next to the one that sends. */
  children?: ReactNode;
}

/** What someone tells KormoBazar about work or a rental. */
export function StatementForm({ label, send, failed, onSend, children }: StatementFormProps) {
  const id = useId();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(false);
    try {
      await onSend(text.trim());
    } catch {
      setError(true);
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="mt-3">
      <label htmlFor={id} className="mb-2 block text-base font-medium">
        {label}
      </label>
      <textarea id={id} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={4} className={TEXT_AREA} />
      {error && <FormError message={failed} />}
      <div className="mt-3 flex gap-3">
        {children}
        <button type="submit" disabled={busy || !text.trim()} className={PRIMARY_BUTTON}>
          {send}
        </button>
      </div>
    </form>
  );
}
