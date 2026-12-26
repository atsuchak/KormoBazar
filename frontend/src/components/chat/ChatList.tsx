"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useChats } from "@/components/chat/ChatProvider";
import { DeleteChat } from "@/components/chat/DeleteChat";
import { Avatar } from "@/components/customer/Avatar";
import { DayMark } from "@/components/customer/RequestRow";
import { Icon, TradeIcon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { chatContent } from "@/data/chatContent";
import { categoryName, formatMoment, formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** Holding a row this long asks whether to delete it. */
const HOLD_MS = 500;
/** A finger that moves further than this scrolls. */
const STILL_PX = 10;

interface ChatListProps {
  /** Where the single chats live. */
  basePath: string;
  /** Workers look for the job, so its day and kind come before the name. */
  worker?: boolean;
}

/** Every chat of the signed-in user. Holding a row, or a right click, offers to delete it. */
export function ChatList({ basePath, worker }: ChatListProps) {
  const [lang] = useLanguage();
  const copy = chatContent[lang];
  const { chats, failed, reload } = useChats();
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const press = useRef<{ timer?: ReturnType<typeof setTimeout>; x: number; y: number; held: boolean }>({ x: 0, y: 0, held: false });
  const letGo = () => clearTimeout(press.current.timer);
  useEffect(() => () => clearTimeout(press.current.timer), []);
  const hold = (e: PointerEvent, id: number) => {
    letGo();
    const timer = setTimeout(() => {
      press.current.held = true;
      setDeletingId(id);
    }, HOLD_MS);
    press.current = { timer, x: e.clientX, y: e.clientY, held: false };
  };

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
  const deleting = chats.find(({ id }) => id === deletingId);
  return (
    <>
      <ul className="mb-6 divide-y divide-ink/10 border-y border-ink/10">
        {chats.map(({ id, category, machineName, otherName, startAt, lastMessage, unread }) => {
          const job = machineName ?? categoryName(category, lang);
          return (
            <li key={id}>
              <Link
                href={`${basePath}/${id}`}
                draggable={false}
                onPointerDown={(e) => hold(e, id)}
                onPointerMove={(e) => Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > STILL_PX && letGo()}
                onPointerUp={letGo}
                onPointerCancel={letGo}
                onPointerLeave={letGo}
                // Android sends this for a long press too, and would open its own menu for the link.
                onContextMenu={(e) => {
                  e.preventDefault();
                  letGo();
                  setDeletingId(id);
                }}
                // Letting go after holding is not a tap.
                onClick={(e) => press.current.held && e.preventDefault()}
                className="flex select-none [-webkit-touch-callout:none] items-center gap-4 px-5 py-4 transition-colors hover:bg-ink/3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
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
      {deleting && (
        <DeleteChat
          key={deleting.id}
          chatId={deleting.id}
          name={deleting.otherName}
          onClose={() => {
            press.current.held = false;
            setDeletingId(null);
          }}
        />
      )}
    </>
  );
}
