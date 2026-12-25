"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, type ReactNode } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { useChats } from "@/components/chat/ChatProvider";
import { Avatar } from "@/components/customer/Avatar";
import { CountBadge, useNotifications } from "@/components/notifications/NotificationProvider";
import { JobTimePrompt } from "@/components/customer/JobTime";
import { RatingPrompt } from "@/components/shared/RatingPrompt";
import { SuspensionNotice } from "@/components/shared/SuspensionNotice";
import { Icon, type IconName } from "@/components/worker/icons";
import { chatContent } from "@/data/chatContent";
import { customerContent } from "@/data/customerContent";
import { notificationContent } from "@/data/notificationContent";
import { leaveAccount } from "@/lib/api";
import { useKeyboardOpen } from "@/lib/keyboard";
import { useLanguage } from "@/lib/language";
import { unlockRing } from "@/lib/ring";

export type CustomerNavKey =
  | "home"
  | "workers"
  | "work"
  | "messages"
  | "machines"
  | "notifications"
  | "profile"
  | "settings"
  | "more";

const NAV: { key: CustomerNavKey; href: string; icon: IconName }[] = [
  { key: "home", href: "/dashboard", icon: "home" },
  { key: "workers", href: "/marketplace?tab=labor", icon: "jobs" },
  { key: "work", href: "/requests", icon: "work" },
  { key: "messages", href: "/messages", icon: "messages" },
  { key: "machines", href: "/marketplace?tab=equipment", icon: "machine" },
  { key: "notifications", href: "/notifications", icon: "bell" },
  { key: "profile", href: "/profile", icon: "profile" },
  { key: "settings", href: "/settings", icon: "settings" },
];
/** Phones have room for four and the raised button. Everything else is on the "more" screen. */
const PHONE_NAV: typeof NAV = [
  ...NAV.filter(({ key }) => key === "home" || key === "workers" || key === "messages"),
  { key: "more", href: "/more", icon: "more" },
];
const IN_MORE: CustomerNavKey[] = ["work", "machines", "notifications", "profile", "settings"];
const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700";

interface CustomerShellProps {
  active: CustomerNavKey;
  profile?: { fullName: string; profileImageUrl?: string | null };
  suspensionReason?: string | null;
  children: ReactNode;
}

/** Frame of every customer screen: a sidebar on computers, a bottom bar on phones. */
export function CustomerShell({ active, profile, suspensionReason, children }: CustomerShellProps) {
  const pathname = usePathname();
  const [lang] = useLanguage();
  const { unread: messages } = useChats();
  const { unread: news } = useNotifications();
  const copy = customerContent[lang];
  const labels: Record<CustomerNavKey, string> = {
    ...copy.nav,
    notifications: notificationContent[lang].title,
    settings: copy.more.settings,
    more: copy.more.title,
  };
  // An open chat needs the whole phone screen for the text box and keyboard.
  const typing = useKeyboardOpen();
  const inChat = pathname.startsWith("/messages/");
  // The raised button leads there, so no other entry is marked.
  const phoneActive = pathname === "/requests/new" ? null : IN_MORE.includes(active) ? "more" : active;

  const badge = (key: CustomerNavKey, className?: string) =>
    key === "messages" ? (
      <CountBadge count={messages} label={chatContent[lang].unread} className={className} />
    ) : key === "notifications" ? (
      <CountBadge count={news} label={notificationContent[lang].unread} className={className} />
    ) : null;

  return (
    <div
      onPointerDown={unlockRing}
      className={`min-h-dvh bg-[#f8f9f8] text-ink lg:pl-60 ${lang === "bn" ? "font-bangla-mode" : "font-english-mode"}`}
    >
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col overflow-y-auto border-r border-ink/8 bg-white px-3 py-5 lg:flex">
        <Link href="/dashboard" className={`mx-2 w-fit rounded-lg ${FOCUS}`}>
          <BrandLogo size="sm" />
        </Link>
        <Link
          href="/requests/new"
          className="mt-6 flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-700 text-[15px] font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          <Icon name="plus" className="h-[18px] w-[18px]" />
          {copy.nav.request}
        </Link>
        <Link
          href="/jobs/new"
          className={`mt-2 flex h-11 shrink-0 items-center justify-center rounded-lg border border-ink/15 text-[15px] font-medium transition-colors hover:border-ink/30 ${FOCUS}`}
        >
          {copy.nav.post}
        </Link>
        <nav className="mt-4">
          <ul className="flex flex-col gap-1">
            {NAV.map(({ key, href, icon }) => (
              <li key={key}>
                <Link
                  href={href}
                  aria-current={active === key ? "page" : undefined}
                  className={`flex h-10 items-center gap-3 rounded-lg px-3 text-[15px] transition-colors ${FOCUS} ${
                    active === key ? "bg-ink/6 font-medium text-ink" : "text-ink-soft hover:bg-ink/4 hover:text-ink"
                  }`}
                >
                  <Icon name={icon} className="h-[18px] w-[18px]" />
                  <span className="flex-1">{labels[key]}</span>
                  {badge(key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-auto border-t border-ink/8 pt-3">
          {profile && (
            <div className="flex items-center gap-3 px-3 py-2">
              <Avatar name={profile.fullName} src={profile.profileImageUrl} className="h-8 w-8 text-sm" />
              <span className="truncate text-[15px] font-medium">{profile.fullName}</span>
            </div>
          )}
          <button
            type="button"
            onClick={leaveAccount}
            className={`flex h-11 items-center gap-3 rounded-lg px-3 text-sm text-ink-soft transition-colors hover:text-ink ${FOCUS}`}
          >
            <Icon name="logout" className="h-[18px] w-[18px]" />
            {copy.nav.logout}
          </button>
        </div>
      </aside>

      <header
        className={`${inChat ? "hidden" : "flex"} sticky top-0 z-30 h-14 items-center justify-between border-b border-ink/8 bg-white px-4 lg:hidden`}
      >
        <Link href="/dashboard" className={`rounded-lg ${FOCUS}`}>
          <BrandLogo size="sm" />
        </Link>
        <Link
          href="/notifications"
          aria-label={labels.notifications}
          className={`relative -mr-2 flex h-11 w-11 items-center justify-center rounded-lg text-ink-soft hover:text-ink ${FOCUS}`}
        >
          <Icon name="bell" />
          {badge("notifications", "absolute right-0 top-0")}
        </Link>
      </header>

      <SuspensionNotice reason={suspensionReason} hidden={inChat} />
      <main
        className={
          active === "messages"
            ? `mx-auto w-full max-w-2xl md:py-8 ${inChat ? "" : "max-lg:pb-28"}`
            : "mx-auto w-full max-w-7xl px-4 pb-32 pt-5 sm:px-8 lg:py-8"
        }
      >
        {children}
      </main>

      <nav
        className={`${inChat || typing ? "hidden" : ""} fixed inset-x-0 bottom-0 z-40 rounded-t-[28px] border-t border-ink/8 bg-white px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgb(21_38_28/0.08)] lg:hidden`}
      >
        <ul className="mx-auto flex max-w-lg">
          {PHONE_NAV.map(({ key, href, icon }) => {
            const current = phoneActive === key;
            const link = (
              <li key={key} className="min-w-0 flex-1">
                <Link
                  href={href}
                  aria-current={current ? "page" : undefined}
                  className={`flex h-[72px] flex-col items-center justify-center gap-1 whitespace-nowrap rounded-3xl text-[13px] leading-4 transition-colors ${FOCUS} ${
                    current ? "font-medium text-emerald-800" : "text-ink-soft"
                  }`}
                >
                  <span className={`relative rounded-full px-4 py-1 transition-colors ${current ? "bg-emerald-100" : ""}`}>
                    <Icon name={icon} />
                    {badge(key, "absolute -top-1 right-0.5")}
                  </span>
                  {labels[key]}
                </Link>
              </li>
            );
            if (key !== "messages") return link;
            return (
              <Fragment key={key}>
                <li className="min-w-0 flex-1">
                  <Link
                    href="/requests/new"
                    className="group flex h-[72px] flex-col items-center justify-end gap-1 whitespace-nowrap pb-3 text-[13px] font-semibold leading-4 outline-none"
                  >
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 border-white bg-emerald-700 text-white shadow-md transition-colors group-hover:bg-emerald-800 group-focus-visible:outline-2 group-focus-visible:outline-emerald-700">
                      <Icon name="plus" className="h-7 w-7" />
                    </span>
                    {copy.nav.request}
                  </Link>
                </li>
                {link}
              </Fragment>
            );
          })}
        </ul>
      </nav>
      <JobTimePrompt />
      <RatingPrompt />
    </div>
  );
}
