"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useChats } from "@/components/chat/ChatProvider";
import { Icon } from "@/components/worker/icons";
import { notificationContent, notificationHref, notificationText } from "@/data/notificationContent";
import { fetchNotifications, getUserSession, markNotificationsRead, type AppNotification } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";
import { syncPush } from "@/lib/push";
import { ring } from "@/lib/ring";

const POPUP_MS = 8000;

interface NotificationState {
  /** Newest first. Null until the first answer from the server. */
  items: AppNotification[] | null;
  unread: number;
  failed: boolean;
  /** Changes when something happened, so screens know when to load again. */
  version: string;
  reload: () => void;
  /** After an action that sends this user no notification, so every screen still loads again. */
  markChanged: () => void;
  markAllRead: () => void;
}

const NotificationContext = createContext<NotificationState | null>(null);

export function useNotifications(): NotificationState {
  const state = useContext(NotificationContext);
  if (!state) throw new Error("useNotifications needs NotificationProvider");
  return state;
}

/** Keeps the notification list current and pops up new ones. Needs ChatProvider for the live connection. */
export function NotificationProvider({ worker = false, children }: { worker?: boolean; children: ReactNode }) {
  const { subscribe } = useChats();
  const [list, setList] = useState<{ items: AppNotification[] | null; unread: number }>({ items: null, unread: 0 });
  const [failed, setFailed] = useState(false);
  const [popup, setPopup] = useState<AppNotification | null>(null);

  const reload = useCallback(() => {
    fetchNotifications()
      .then((data) => {
        setList(data);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    // The page itself sends guests to the login screen.
    if (!getUserSession()) return;
    reload();
    return subscribe((event) => {
      if (event?.type === "message") return;
      reload();
      if (event) {
        setPopup(event.notification);
        ring();
      }
    });
  }, [reload, subscribe]);

  const [lang] = useLanguage();
  useEffect(() => {
    if (!getUserSession()) return;
    // The first render is always Bangla, so wait for the saved choice.
    const timer = setTimeout(() => syncPush(lang).catch(() => undefined), 1000);
    return () => clearTimeout(timer);
  }, [lang]);

  const latestId = list.items?.[0]?.id ?? 0;
  const [changes, setChanges] = useState(0);
  const markChanged = useCallback(() => setChanges((count) => count + 1), []);
  const version = `${latestId}-${changes}`;
  const markAllRead = useCallback(() => {
    markNotificationsRead(latestId).then(setList, () => undefined);
  }, [latestId]);

  const value = useMemo(
    () => ({ ...list, failed, version, reload, markChanged, markAllRead }),
    [list, failed, version, reload, markChanged, markAllRead]
  );
  return (
    <NotificationContext.Provider value={value}>
      {children}
      {popup && (
        <Popup key={popup.id} notification={popup} href={notificationHref(popup, worker)} onClose={() => setPopup(null)} />
      )}
    </NotificationContext.Provider>
  );
}

function Popup({ notification, href, onClose }: { notification: AppNotification; href: string; onClose: () => void }) {
  const [lang] = useLanguage();
  const copy = notificationContent[lang];
  const pathname = usePathname();
  const [openedOn] = useState(pathname);

  useEffect(() => {
    const timer = setTimeout(onClose, POPUP_MS);
    return () => clearTimeout(timer);
  }, [onClose]);

  if (pathname !== openedOn) return null;
  return (
    <div
      role="alert"
      className={`fixed inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-50 mx-auto flex max-w-md items-center gap-1 rounded-2xl bg-ink pr-1 text-white shadow-lg shadow-ink/20 ${
        lang === "bn" ? "font-bangla-mode" : "font-english-mode"
      }`}
    >
      <Link
        href={href}
        onClick={onClose}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl py-4 pl-4 text-base leading-6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber-400"
      >
        <Icon name="bell" className="h-6 w-6 text-amber-400" />
        <span className="min-w-0 break-words">{notificationText(notification, lang)}</span>
      </Link>
      <button
        type="button"
        onClick={onClose}
        aria-label={copy.close}
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-amber-400"
      >
        <Icon name="close" className="h-5 w-5" />
      </button>
    </div>
  );
}

/** Red count on a navigation icon. Nothing when the count is zero. */
export function CountBadge({ count, label, className = "" }: { count: number; label: string; className?: string }) {
  const [lang] = useLanguage();
  if (count === 0) return null;
  return (
    <span
      className={`flex h-5 min-w-5 items-center justify-center rounded-full bg-red-700 px-1 text-xs font-medium tabular-nums text-white ${className}`}
    >
      {formatNumber(count, lang)}
      <span className="sr-only"> {label}</span>
    </span>
  );
}
