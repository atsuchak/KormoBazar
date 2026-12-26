"use client";

import { useState } from "react";
import { errorText, formatDateTime } from "@/components/admin/format";
import { SECONDARY } from "@/components/admin/styles";
import { postAdmin } from "@/lib/api";

interface Message {
  senderId: number;
  sender: string;
  text: string;
  at: string;
}

/** A chat of two users. It opens only on purpose. `path` comes after /api/admin/. */
export function PrivateChat({ path, onRead }: { path: string; onRead?: () => void }) {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const read = async () => {
    setBusy(true);
    setError(null);
    try {
      setMessages((await postAdmin<{ messages: Message[] }>(path)).messages);
      onRead?.();
    } catch (err) {
      setError(errorText(err));
    }
    setBusy(false);
  };

  if (!messages) {
    return (
      <div className="px-4 pb-4">
        <p className="mb-3 leading-5 text-ink-soft">This is a private chat. Opening it is written to the audit log.</p>
        <button type="button" disabled={busy} onClick={() => void read()} className={SECONDARY}>
          Read the chat
        </button>
        {error && (
          <p role="alert" className="mt-2 text-red-700">
            {error}
          </p>
        )}
      </div>
    );
  }
  if (messages.length === 0) return <p className="px-4 pb-4 text-ink-soft">No messages were kept</p>;
  return (
    <ol className="max-h-120 divide-y divide-ink/8 overflow-y-auto border-t border-ink/10">
      {messages.map((message, i) => (
        <li key={i} className="grid grid-cols-[160px_minmax(0,1fr)] gap-x-4 px-4 py-2.5 leading-5">
          <time dateTime={message.at} className="tabular-nums text-ink-soft">
            {formatDateTime(message.at)}
          </time>
          <div>
            <p className="font-medium">{message.sender}</p>
            <p className="whitespace-pre-line [overflow-wrap:anywhere]">{message.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
