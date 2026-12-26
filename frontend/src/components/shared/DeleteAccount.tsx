"use client";

import { useRef, useState } from "react";
import { FormError } from "@/components/auth/Field";
import { SECONDARY_BUTTON } from "@/components/auth/styles";
import { MENU_ROW } from "@/components/shared/Settings";
import { Icon } from "@/components/worker/icons";
import { deleteContent } from "@/data/deleteContent";
import { ApiError, deleteAccount, leaveAccount } from "@/lib/api";
import { useLanguage } from "@/lib/language";

/** Menu row that asks once more before the account is gone. */
export function DeleteAccount() {
  const [lang] = useLanguage();
  const copy = deleteContent[lang];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"activeWork" | "waitingMoney" | "paymentInReview" | "failed" | null>(null);

  const open = () => {
    setError(null);
    dialogRef.current?.showModal();
  };

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteAccount();
      await leaveAccount();
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      setError(status === 409 ? "activeWork" : status === 412 ? "waitingMoney" : status === 423 ? "paymentInReview" : "failed");
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" onClick={open} className={`${MENU_ROW} font-medium text-red-700`}>
        <Icon name="trash" />
        {copy.button}
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="delete-title"
        onCancel={(e) => busy && e.preventDefault()}
        className="mx-0 mb-0 mt-auto w-full max-w-none rounded-t-[28px] bg-white text-ink backdrop:bg-ink/50 sm:m-auto sm:max-w-md sm:rounded-2xl"
      >
        <div className="px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-6">
          <h2 id="delete-title" className="text-xl font-semibold leading-8">
            {copy.title}
          </h2>
          <p className="mt-2 text-base leading-6">{copy.text}</p>
          <p className="mb-5 mt-2 text-base leading-6 text-ink-soft">{copy.kept}</p>
          <FormError message={error && copy[error]} />
          <div className="mt-3 flex gap-3">
            <button type="button" autoFocus disabled={busy} onClick={() => dialogRef.current?.close()} className={SECONDARY_BUTTON}>
              {copy.no}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void remove()}
              className="flex h-13 w-full items-center justify-center rounded-xl bg-red-700 px-5 text-base font-semibold text-white transition-colors hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? copy.busy : copy.yes}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
