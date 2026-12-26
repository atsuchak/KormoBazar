"use client";

import { useEffect, useRef } from "react";
import { PRIMARY_BUTTON } from "@/components/auth/styles";
import { suspensionContent } from "@/data/suspensionContent";
import { SUSPENDED_EVENT } from "@/lib/api";
import { useLanguage } from "@/lib/language";

interface SuspensionNoticeProps {
  /** As the admin wrote it. Empty when the account is not suspended. */
  reason?: string | null;
  /** An open chat needs the whole screen. */
  hidden?: boolean;
}

/** Tells a suspended user why, on every screen and again when the server refuses something. */
export function SuspensionNotice({ reason, hidden }: SuspensionNoticeProps) {
  const [lang] = useLanguage();
  const copy = suspensionContent[lang];
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const open = () => {
      if (!dialogRef.current?.open) dialogRef.current?.showModal();
    };
    window.addEventListener(SUSPENDED_EVENT, open);
    return () => window.removeEventListener(SUSPENDED_EVENT, open);
  }, []);

  return (
    <>
      {reason && !hidden && (
        <section role="status" className="border-b border-amber-950/10 bg-amber-100 px-5 py-3 text-base leading-6 text-amber-950">
          <div className="mx-auto max-w-2xl">
            <p className="font-semibold">{copy.title}</p>
            <p className="[overflow-wrap:anywhere]">{copy.reason(reason)}</p>
            <p>{copy.rule}</p>
          </div>
        </section>
      )}
      <dialog
        ref={dialogRef}
        aria-labelledby="suspended-title"
        className="mx-0 mb-0 mt-auto w-full max-w-none rounded-t-[28px] bg-white text-ink backdrop:bg-ink/50 sm:m-auto sm:max-w-md sm:rounded-2xl"
      >
        <div className="px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-6 text-base leading-6">
          <h2 id="suspended-title" className="text-xl font-semibold leading-8">
            {copy.blocked}
          </h2>
          <p className="mt-2">{copy.title}</p>
          {reason && <p className="mt-2 [overflow-wrap:anywhere]">{copy.reason(reason)}</p>}
          <p className="mb-5 mt-2 text-ink-soft">{copy.rule}</p>
          <button type="button" onClick={() => dialogRef.current?.close()} className={PRIMARY_BUTTON}>
            {copy.ok}
          </button>
        </div>
      </dialog>
    </>
  );
}
