"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ChatMenu } from "@/components/chat/ChatMenu";
import { useChats } from "@/components/chat/ChatProvider";
import { Icon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { chatContent } from "@/data/chatContent";
import { ApiError, fetchMessages, markChatRead, sendMessage, type ChatMessage, type MessagePage } from "@/lib/api";
import { categoryName, formatMoment } from "@/lib/format";
import { useGoBack } from "@/lib/back";
import { useLanguage } from "@/lib/language";

/** The same message can arrive from the send request, the socket and a reload. */
function merge(old: ChatMessage[], added: ChatMessage[]): ChatMessage[] {
  const byId = new Map([...old, ...added].map((message) => [message.id, message]));
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

interface ChatThreadProps {
  back: string;
  /** The signed-in user is a worker, so the other side is a customer. */
  worker?: boolean;
}

export function ChatThread({ back, worker }: ChatThreadProps) {
  const { id } = useParams<{ id: string }>();
  // A new key per chat, so text and messages never carry over to another one.
  return <Thread key={id} chatId={Number(id)} back={back} worker={worker} />;
}

function Thread({ chatId, back, worker }: ChatThreadProps & { chatId: number }) {
  const goBack = useGoBack(back);
  const [lang] = useLanguage();
  const copy = chatContent[lang];
  const { chats, setChats, connectionLost, subscribe } = useChats();
  const chat = chats?.find((item) => item.id === chatId);
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [info, setInfo] = useState<Pick<MessagePage, "otherName" | "workerUsername" | "open"> | null>(null);
  const [hasOlder, setHasOlder] = useState(false);
  const [error, setError] = useState<"load" | "notFound" | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<"failed" | "tooMany" | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    fetchMessages(chatId)
      .then((page) => {
        // Replaces the list, since more than one page may have been missed while offline.
        setMessages(page.items);
        setInfo(page);
        setHasOlder(page.hasMore);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError && err.status === 404 ? "notFound" : "load"));
  }, [chatId]);

  useEffect(() => {
    load();
    return subscribe((event) => {
      if (!event) load();
      else if (event.type === "message" && event.chatId === chatId) setMessages((prev) => prev && merge(prev, [event.message]));
      // The news can be that the work is over. Keeps the older messages that are already shown.
      else if (event.type === "notification") fetchMessages(chatId).then(setInfo, () => undefined);
    });
  }, [load, subscribe, chatId]);

  const lastId = messages?.at(-1)?.id;
  const lastIsTheirs = messages?.at(-1)?.mine === false;

  useEffect(() => {
    if (lastId) endRef.current?.scrollIntoView({ block: "end", behavior: "instant" });
  }, [lastId]);

  useEffect(() => {
    if (!lastId || !lastIsTheirs) return;
    const markRead = () => {
      // Unread stays on the badge when this fails, the next visit tries again.
      if (document.visibilityState === "visible") markChatRead(chatId).then(setChats, () => undefined);
    };
    markRead();
    document.addEventListener("visibilitychange", markRead);
    return () => document.removeEventListener("visibilitychange", markRead);
  }, [chatId, lastId, lastIsTheirs, setChats]);

  const loadOlder = async () => {
    try {
      const page = await fetchMessages(chatId, messages?.[0]?.id);
      setMessages((prev) => merge(prev ?? [], page.items));
      setHasOlder(page.hasMore);
    } catch {
      setError("load");
    }
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setSendError(null);
    try {
      const sent = await sendMessage(chatId, body);
      setMessages((prev) => merge(prev ?? [], [sent]));
      setText("");
    } catch (err) {
      // The work ended in the meantime.
      if (err instanceof ApiError && err.status === 409) load();
      else setSendError(err instanceof ApiError && err.status === 429 ? "tooMany" : "failed");
    } finally {
      setSending(false);
    }
  };

  // Customers have no profile page, the details of the work or the rental show who they are.
  const details = chatId < 0 ? `/rentals/${-chatId}` : worker ? `/bookings/${chatId}` : `/requests/${chatId}`;
  const person = info?.workerUsername && !worker ? `/marketplace/workers/${info.workerUsername}` : `${worker ? "/worker" : ""}${details}`;

  return (
    <div className="flex min-h-dvh flex-col md:min-h-[calc(100dvh-4rem)]">
      <header className="sticky top-0 z-20 flex items-center gap-1 border-b border-ink/10 bg-white py-2 pr-2">
        <Link
          href={back}
          onNavigate={(e) => {
            e.preventDefault();
            goBack();
          }}
          className="flex h-12 shrink-0 items-center gap-1 px-3 text-base font-semibold text-emerald-800"
        >
          <Icon name="next" className="h-5 w-5 rotate-180" />
          {copy.back}
        </Link>
        <div className="relative flex min-h-12 min-w-0 flex-1 flex-col justify-center">
          <h1 className="text-lg font-semibold leading-6">
            {info ? (
              <Link
                href={person}
                // The whole block is the target, also the line with the work.
                className="block truncate rounded-lg transition-colors after:absolute after:inset-0 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
              >
                {chat?.otherName ?? info.otherName}
              </Link>
            ) : (
              <span className="block truncate">{chat?.otherName ?? copy.title}</span>
            )}
          </h1>
          {chat && <p className="truncate text-sm leading-5 text-ink-soft">{chat.machineName ?? categoryName(chat.category, lang)}</p>}
        </div>
        {messages && error !== "notFound" && (
          <ChatMenu
            chatId={chatId}
            name={chat?.otherName ?? info?.otherName ?? ""}
            canReport={messages.length > 0}
            onDeleted={goBack}
          />
        )}
      </header>
      {connectionLost && (
        <p role="status" className="bg-amber-100 px-5 py-2 text-base text-amber-950">
          {copy.reconnecting}
        </p>
      )}

      <div className="flex flex-1 flex-col justify-end px-4 py-4">
        {error === "notFound" ? (
          <p role="alert" className="flex-1 py-12 text-center text-lg">
            {copy.notFound}
          </p>
        ) : (
          <>
            {(!messages || error) && <LoadState failed={error !== null} onRetry={load} />}
            {hasOlder && !error && (
              <button type="button" onClick={() => void loadOlder()} className="mx-auto mb-3 h-12 px-4 text-base font-semibold text-emerald-800 underline underline-offset-4">
                {copy.older}
              </button>
            )}
            {messages?.length === 0 && <p className="py-12 text-center text-base text-ink-soft">{copy.firstMessage}</p>}
            <ol aria-live="polite" className="flex flex-col gap-3">
              {messages?.map((message) => (
                <li key={message.id} className={`max-w-[85%] ${message.mine ? "self-end text-right" : "self-start"}`}>
                  <p
                    className={`inline-block whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-left text-base leading-6 [overflow-wrap:anywhere] ${
                      message.mine ? "bg-emerald-700 text-white" : "border border-ink/10 bg-white"
                    }`}
                  >
                    {message.body}
                  </p>
                  <p className="mt-0.5 px-1 text-sm leading-5 text-ink-soft">{formatMoment(message.createdAt, lang)}</p>
                </li>
              ))}
            </ol>
            <div ref={endRef} className="scroll-mb-24" />
          </>
        )}
      </div>

      {messages && error !== "notFound" && info?.open === false && (
        <p role="status" className="sticky bottom-0 border-t border-ink/10 bg-white px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 text-center text-base leading-6 text-ink-soft">
          {copy.closed}
        </p>
      )}
      {messages && error !== "notFound" && info?.open && (
        <form
          onSubmit={send}
          className="sticky bottom-0 border-t border-ink/10 bg-white px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3"
        >
          {sendError && (
            <p role="alert" className="mb-2 px-1 text-base text-red-700">
              {copy[sendError]}
            </p>
          )}
          <div className="flex gap-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-label={copy.start}
              placeholder={copy.start}
              maxLength={1000}
              autoComplete="off"
              className="h-13 min-w-0 flex-1 rounded-xl border border-ink/20 bg-white px-4 text-base text-ink outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="flex h-13 shrink-0 items-center gap-2 rounded-xl bg-action px-4 text-base font-semibold text-on-action transition-colors hover:bg-action-press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60"
            >
              <Icon name="sent" className="h-5 w-5" />
              {copy.send}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
