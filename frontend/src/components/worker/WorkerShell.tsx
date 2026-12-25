"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, type ReactNode } from "react";
import { BrandIcon } from "@/components/BrandLogo";
import { useChats } from "@/components/chat/ChatProvider";
import { CountBadge, useNotifications } from "@/components/notifications/NotificationProvider";
import { RatingPrompt } from "@/components/shared/RatingPrompt";
import { SuspensionNotice } from "@/components/shared/SuspensionNotice";
import { Icon } from "@/components/worker/icons";
import { OnlineButton } from "@/components/worker/OnlineButton";
import { RequestSheet } from "@/components/worker/RequestSheet";
import { ShareLocation } from "@/components/worker/ShareLocation";
import { useWorker } from "@/components/worker/WorkerProvider";
import { chatContent } from "@/data/chatContent";
import { notificationContent } from "@/data/notificationContent";
import { workerContent } from "@/data/workerContent";
import { getUserSession, homePath } from "@/lib/api";
import { useGoBack } from "@/lib/back";
import { useKeyboardOpen } from "@/lib/keyboard";
import { useLanguage } from "@/lib/language";
import { unlockRing } from "@/lib/ring";

const NAV = [
  { key: "home", href: "/worker", inside: ["/worker/bookings/"] },
  { key: "jobs", href: "/worker/jobs", inside: ["/worker/jobs/"] },
  { key: "messages", href: "/worker/messages", inside: ["/worker/messages/"] },
  { key: "more", href: "/worker/more", inside: ["/worker/work", "/worker/profile", "/worker/history", "/worker/applications", "/worker/notifications", "/worker/settings", "/worker/machines", "/worker/rentals"] },
] as const;

/** Frame for every worker screen: bottom navigation and the incoming work request. */
export function WorkerShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [lang] = useLanguage();
  const copy = workerContent[lang];
  const { unread } = useChats();
  const { unread: news } = useNotifications();
  // An open chat needs the whole phone screen for the text box and keyboard.
  const typing = useKeyboardOpen();
  const inChat = pathname.startsWith("/worker/messages/");
  const { home, receivedAt, connectionLost, notice, setNotice } = useWorker();

  useEffect(() => {
    const session = getUserSession();
    const start = session ? homePath(session.role) : "/login";
    if (start !== "/worker") router.replace(start);
  }, [router]);

  return (
    <div
      onPointerDown={unlockRing}
      className={`min-h-dvh bg-canvas text-ink ${inChat ? "" : "pb-28"} md:pb-0 md:pl-28 ${
        lang === "bn" ? "font-bangla-mode" : "font-english-mode"
      }`}
    >
      {connectionLost && (
        <p role="status" className="bg-amber-100 px-5 py-3 text-base text-amber-950">
          {copy.common.offlineNet}
        </p>
      )}
      {notice && (
        <div role="alert" className="sticky top-0 z-30 flex items-center gap-3 bg-amber-100 py-2 pl-5 pr-2 text-base text-amber-950">
          <p className="flex-1 leading-6">{copy.notices[notice]}</p>
          <button type="button" onClick={() => setNotice(null)} className="h-12 shrink-0 px-3 font-semibold underline underline-offset-4">
            {copy.common.ok}
          </button>
        </div>
      )}
      <SuspensionNotice reason={home?.suspensionReason} hidden={inChat} />
      <main className="mx-auto w-full max-w-2xl md:py-8">{children}</main>

      <nav className={`${inChat || typing ? "max-md:hidden" : ""} fixed inset-x-0 bottom-0 z-40 rounded-t-[28px] border-t border-ink/10 bg-white px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgb(21_38_28/0.08)] md:inset-y-0 md:left-0 md:right-auto md:w-28 md:rounded-none md:border-r md:border-t-0 md:px-0 md:py-6 md:shadow-none`}>
        <Link
          href="/worker"
          className="mb-6 hidden flex-col items-center gap-1 rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700 md:flex"
        >
          <BrandIcon className="h-10 w-10" />
          <span className="font-english-mode text-[13px] font-bold leading-4">KormoBazar</span>
        </Link>
        <ul className="mx-auto flex max-w-lg md:flex-col md:gap-2">
          {NAV.map(({ key, href, inside }) => {
            const active = pathname === href || inside.some((prefix) => pathname.startsWith(prefix));
            const link = (
              <li key={key} className="min-w-0 flex-1">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-16 flex-col items-center justify-center gap-1 whitespace-nowrap text-[12px] leading-4 transition-colors min-[360px]:text-[13px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700 ${
                    active ? "font-semibold text-emerald-800" : "text-ink-soft hover:text-ink"
                  }`}
                >
                  <span className={`relative rounded-lg px-3 py-0.5 transition-colors ${active ? "bg-emerald-100" : ""}`}>
                    <Icon name={key} />
                    {key === "messages" && (
                      <CountBadge count={unread} label={chatContent[lang].unread} className="absolute -top-1.5 right-0" />
                    )}
                    {key === "more" && (
                      <CountBadge count={news} label={notificationContent[lang].unread} className="absolute -top-1.5 right-0" />
                    )}
                  </span>
                  {copy.nav[key]}
                </Link>
              </li>
            );
            if (key !== "messages") return link;
            return (
              <Fragment key={key}>
                <li className="min-w-0 flex-1">
                  <OnlineButton />
                </li>
                {link}
              </Fragment>
            );
          })}
        </ul>
      </nav>

      <ShareLocation />
      {/* A ringing request has little time, so the rating waits for it. */}
      {home?.request ? (
        <RequestSheet key={home.request.id} request={home.request} receivedAt={receivedAt} />
      ) : (
        <RatingPrompt />
      )}
    </div>
  );
}

/** Screen heading. `back` adds a step back, its path is only used when there is none. */
export function PageTitle({ children, back }: { children: ReactNode; back?: string }) {
  const [lang] = useLanguage();
  const goBack = useGoBack(back ?? "/worker");
  return (
    <>
      {back && (
        <Link
          href={back}
          onNavigate={(e) => {
            e.preventDefault();
            goBack();
          }}
          className="flex h-12 w-fit items-center gap-1 px-4 pt-3 text-base font-semibold text-emerald-800"
        >
          <Icon name="next" className="h-5 w-5 rotate-180" />
          {workerContent[lang].common.back}
        </Link>
      )}
      <h1 className={`px-5 pb-4 text-[28px] font-semibold leading-9 ${back ? "pt-2" : "pt-6"}`}>{children}</h1>
    </>
  );
}

/** Loading or error state of a list. */
export function LoadState({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  const [lang] = useLanguage();
  const { common } = workerContent[lang];
  return (
    <div role="status" className="px-5 py-12 text-center text-base text-ink-soft">
      {failed ? common.loadError : common.loading}
      {failed && (
        <button
          type="button"
          onClick={onRetry}
          className="mx-auto mt-2 block h-12 px-4 font-semibold text-emerald-800 underline underline-offset-4"
        >
          {common.retry}
        </button>
      )}
    </div>
  );
}
