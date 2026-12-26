"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useChats } from "@/components/chat/ChatProvider";
import { Avatar } from "@/components/customer/Avatar";
import { DayMark } from "@/components/customer/RequestRow";
import { Icon, TradeIcon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { chatContent } from "@/data/chatContent";
import { categoryName, formatMoment, formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";

interface ChatListProps {
  /** Where the single chats live. */
  basePath: string;
  /** Workers look for the job, so its day and kind come before the name. */
  worker?: boolean;
}

/** Every chat of the signed-in user. */
export function ChatList({ basePath, worker }: ChatListProps) {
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
    <ul className="mb-6 divide-y divide-ink/10 border-y border-ink/10">
      {chats.map(({ id, category, machineName, otherName, startAt, lastMessage, unread }) => {
        const job = machineName ?? categoryName(category, lang);
        return (
          <li key={id}>
            <Link
              href={`${basePath}/${id}`}
              className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-ink/3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
            >
              {worker ? <DayMark iso={startAt} /> : <Avatar name={otherName} className="h-13 w-13 text-xl" />}
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-3">
                  <p className="min-w-0 flex-1 truncate text-lg font-medium leading-7">{worker ? job : otherName}</p>
                  {lastMessage && <p className="shrink-0 text-sm leading-5 text-ink-soft">{formatMoment(lastMessage.createdAt, lang)}</p>}
                </div>
                <p className="flex items-center gap-1.5 text-sm leading-5 text-ink-soft">
                  {machineName ? <Icon name="machine" className="h-4 w-4" /> : <TradeIcon trade={category.icon} className="h-4 w-4" />}
                  <span className="truncate">{worker ? otherName : job}</span>
                </p>
                <div className="flex items-center gap-3">
                  <p className={`min-w-0 flex-1 truncate text-base leading-6 ${unread > 0 ? "font-medium" : "text-ink-soft"}`}>
                    {lastMessage ? `${lastMessage.mine ? `${copy.you} ` : ""}${lastMessage.body}` : copy.start}
                  </p>
                  {unread > 0 && (
                    <p className="shrink-0 text-sm font-medium text-red-700">
                      {formatNumber(unread, lang)} {copy.unread}
                    </p>
                  )}
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
