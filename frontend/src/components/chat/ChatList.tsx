"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useChats } from "@/components/chat/ChatProvider";
import { Icon, TradeIcon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { chatContent } from "@/data/chatContent";
import { categoryName, formatMoment, formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** Every chat of the signed-in user. `basePath` is where the single chats live. */
export function ChatList({ basePath }: { basePath: string }) {
  const [lang] = useLanguage();
  const copy = chatContent[lang];
  const { chats, failed, reload } = useChats();

  // Work confirmed since the last visit opens a new chat.
  useEffect(() => reload(), [reload]);

  if (!chats) return <LoadState failed={failed} onRetry={reload} />;
  if (chats.length === 0) {
    return (
      <div className="px-5 py-12 text-center">
        <p className="text-lg font-medium">{copy.empty}</p>
        <p className="mt-1 text-base text-ink-soft">{copy.emptyNote}</p>
      </div>
    );
  }
  return (
    <ul className="mx-5 mb-6 divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-white">
      {chats.map(({ id, category, machineName, otherName, lastMessage, unread }) => (
        <li key={id}>
          <Link
            href={`${basePath}/${id}`}
            className="flex items-center gap-3 p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
          >
            {machineName ? (
              <Icon name="machine" className="h-8 w-8 shrink-0 text-emerald-700" />
            ) : (
              <TradeIcon trade={category.icon} className="h-8 w-8 text-emerald-700" />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-semibold leading-7">{otherName}</p>
              <p className="truncate text-sm leading-5 text-ink-soft">
                {machineName ?? categoryName(category, lang)}
                {lastMessage && ` · ${formatMoment(lastMessage.createdAt, lang)}`}
              </p>
              <p className={`truncate text-base leading-6 ${unread > 0 ? "font-semibold" : "text-ink-soft"}`}>
                {lastMessage ? `${lastMessage.mine ? `${copy.you} ` : ""}${lastMessage.body}` : copy.start}
              </p>
            </div>
            {unread > 0 && (
              <span className="shrink-0 rounded-full bg-red-700 px-2.5 py-1 text-sm font-semibold text-white">
                {formatNumber(unread, lang)} {copy.unread}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
