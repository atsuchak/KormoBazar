"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { LoadState } from "@/components/worker/WorkerShell";
import { notificationContent, notificationHref, notificationText } from "@/data/notificationContent";
import { formatMoment } from "@/lib/format";
import { useLanguage } from "@/lib/language";

const SEEN_AFTER_MS = 2500;

/** The notification center. Opening it marks everything as read after a moment, unless `limit` hides some of the new ones. */
export function NotificationList({ worker = false, limit }: { worker?: boolean; limit?: number }) {
  const [lang] = useLanguage();
  const copy = notificationContent[lang];
  const { items, unread, failed, reload, markAllRead } = useNotifications();

  useEffect(() => {
    if (unread === 0 || (limit && unread > limit)) return;
    const timer = setTimeout(markAllRead, SEEN_AFTER_MS);
    return () => clearTimeout(timer);
  }, [unread, limit, markAllRead]);

  if (!items) return <LoadState failed={failed} onRetry={reload} />;
  if (items.length === 0) {
    return (
      <div className="px-5 py-12 text-center">
        <p className="text-lg font-medium">{copy.empty}</p>
        <p className="mt-1 text-base text-ink-soft">{copy.emptyNote}</p>
      </div>
    );
  }
  return (
    <ul className="divide-y divide-ink/10 border-y border-ink/10">
      {items.slice(0, limit).map((item) => (
        <li key={item.id}>
          <Link
            href={notificationHref(item, worker)}
            className={`flex items-start gap-3 px-3 py-4 transition-colors hover:bg-ink/3 ${item.read ? "" : "bg-emerald-100/50"} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700`}
          >
            <span className="min-w-0 flex-1">
              <span className={`block text-base leading-6 break-words ${item.read ? "" : "font-medium"}`}>
                {notificationText(item, lang)}
              </span>
              <span className="block text-sm leading-5 text-ink-soft">{formatMoment(item.createdAt, lang)}</span>
            </span>
            {!item.read && <span className="shrink-0 text-sm font-medium leading-6 text-emerald-800">{copy.unread}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
