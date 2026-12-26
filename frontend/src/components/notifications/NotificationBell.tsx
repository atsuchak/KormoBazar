"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TEXT_LINK } from "@/components/auth/styles";
import { NotificationList } from "@/components/notifications/NotificationList";
import { CountBadge, useNotifications } from "@/components/notifications/NotificationProvider";
import { Icon } from "@/components/worker/icons";
import { notificationContent } from "@/data/notificationContent";
import { useLanguage } from "@/lib/language";

const RECENT = 5;

/** The worker's bell. A tap opens the latest news right below it. */
export function NotificationBell() {
  const [lang] = useLanguage();
  const copy = notificationContent[lang];
  const { unread } = useNotifications();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={copy.title}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="relative flex h-12 w-12 items-center justify-center rounded-[18px] border border-ink/10 bg-white text-ink transition-colors hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
      >
        <Icon name="bell" />
        <CountBadge count={unread} label={copy.unread} className="absolute -right-1 -top-1" />
      </button>
      {open && (
        <>
          {/* Any tap outside closes it. The keyboard has Escape and the bell itself. */}
          <div aria-hidden="true" onClick={() => setOpen(false)} className="fixed inset-0 z-50 bg-ink/30" />
          <section
            aria-label={copy.title}
            // Visited screens stay mounted, so following a link has to close it.
            onClick={(e) => (e.target as Element).closest("a") && setOpen(false)}
            className="fixed inset-x-3 top-18 z-50 flex max-h-[70dvh] flex-col md:absolute md:left-auto md:right-0 md:top-full md:w-96 rounded-2xl bg-white p-3 shadow-lg shadow-ink/20"
          >
            <h2 className="px-2 pb-2 text-lg font-semibold">{copy.title}</h2>
            <div className="min-h-0 overflow-y-auto">
              <NotificationList worker limit={RECENT} />
            </div>
            <Link href="/worker/notifications" className={`mt-1 flex h-12 shrink-0 items-center justify-center ${TEXT_LINK}`}>
              {copy.seeAll}
            </Link>
          </section>
        </>
      )}
    </div>
  );
}
