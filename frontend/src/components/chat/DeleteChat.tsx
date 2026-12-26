"use client";

import { useEffect, useRef, useState } from "react";
import { FormError } from "@/components/auth/Field";
import { SECONDARY_BUTTON } from "@/components/auth/styles";
import { useChats } from "@/components/chat/ChatProvider";
import { chatContent } from "@/data/chatContent";
import { deleteChat } from "@/lib/api";
import { useLanguage } from "@/lib/language";

interface DeleteChatProps {
  chatId: number;
  name: string;
  onClose: () => void;
  onDeleted?: () => void;
}

/** Asks once more before a chat is removed from the own side. */
export function DeleteChat({ chatId, name, onClose, onDeleted }: DeleteChatProps) {
  const [lang] = useLanguage();
  const copy = chatContent[lang];
  const { setChats } = useChats();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => dialogRef.current?.showModal(), []);

  const remove = async () => {
    setBusy(true);
    setFailed(false);
    try {
      setChats(await deleteChat(chatId));
      dialogRef.current?.close();
      onDeleted?.();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="delete-chat-title"
      onClose={onClose}
      onCancel={(e) => busy && e.preventDefault()}
      className="mx-0 mb-0 mt-auto w-full max-w-none rounded-t-[28px] bg-white text-left text-ink backdrop:bg-ink/50 sm:m-auto sm:max-w-md sm:rounded-2xl"
    >
      <div className="px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-6 text-base leading-6">
        <h2 id="delete-chat-title" className="text-xl font-semibold leading-8 [overflow-wrap:anywhere]">
          {copy.deleteAsk(name)}
        </h2>
        <p className="mt-1 text-ink-soft">{copy.deleteNote}</p>
        {failed && (
          <div className="mt-3">
            <FormError message={copy.deleteFailed} />
          </div>
        )}
        <div className="mt-5 flex gap-3">
          <button type="button" disabled={busy} onClick={() => dialogRef.current?.close()} className={SECONDARY_BUTTON}>
            {copy.deleteNo}
          </button>
          <button type="button" disabled={busy} onClick={() => void remove()} className={`${SECONDARY_BUTTON} border-red-700/40! text-red-700!`}>
            {copy.deleteYes}
          </button>
        </div>
      </div>
    </dialog>
  );
}
