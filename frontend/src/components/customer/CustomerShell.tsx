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

interface NavItem {
  key: CustomerNavKey;
  href: string;
  icon: IconName;
}

const NAV: NavItem[] = [
  { key: "home", href: "/dashboard", icon: "home" },
  { key: "workers", href: "/marketplace?tab=labor", icon: "jobs" },
  { key: "work", href: "/requests", icon: "work" },
  { key: "messages", href: "/messages", icon: "messages" },
  { key: "machines", href: "/marketplace?tab=equipment", icon: "machine" },
];
const ACCOUNT_NAV: NavItem[] = [
  { key: "notifications", href: "/notifications", icon: "bell" },
  { key: "profile", href: "/profile", icon: "profile" },
  { key: "settings", href: "/settings", icon: "settings" },
];
/** Phones have room for four and the booking button. Everything else is on the "more" screen, behind the photo at the top. */
const PHONE_NAV = NAV.filter(({ key }) => key !== "machines");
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
  // That screen has its own booking bar at the bottom of a phone.
  const inWorker = pathname.startsWith("/marketplace/workers/");
  // The booking button leads to "new". On phones, one entry finds workers and machines.
  const phoneActive = pathname === "/requests/new" ? null : pathname.startsWith("/marketplace") ? "workers" : active;

  const badge = (key: CustomerNavKey, className?: string) =>
    key === "messages" ? (
      <CountBadge count={messages} label={chatContent[lang].unread} className={className} />
    ) : key === "notifications" ? (
      <CountBadge count={news} label={notificationContent[lang].unread} className={className} />
    ) : null;

  return (
    <div
      onPointerDown={unlockRing}
      className={`fresh-look min-h-dvh bg-canvas text-ink lg:pl-60 ${lang === "bn" ? "font-bangla-mode" : "font-english-mode"}`}
    >
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col overflow-y-auto border-r border-ink/10 bg-white px-3 py-6 lg:flex">
        <Link href="/dashboard" className={`mx-2 w-fit rounded-lg ${FOCUS}`}>
          <BrandLogo size="sm" />
        </Link>
        <Link
          href="/requests/new"
          className="mt-6 flex h-11 shrink-0 items-center justify-center gap-2 rounded-[10px] bg-action text-base font-semibold text-on-action transition-colors hover:bg-action-press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          <Icon name="plus" className="h-[18px] w-[18px]" />
          {copy.nav.request}
        </Link>
        <Link
          href="/jobs/new"
          className={`mt-2 flex h-11 shrink-0 items-center justify-center rounded-[10px] border border-ink/20 text-base font-medium transition-colors hover:border-ink/40 ${FOCUS}`}
        >
          {copy.nav.post}
        </Link>
        <nav className="mt-6 flex flex-col gap-6">
          {[NAV, ACCOUNT_NAV].map((group, i) => (
            <ul key={i} className="flex flex-col gap-1">
              {group.map(({ key, href, icon }) => (
                <li key={key}>
                  <Link
                    href={href}
                    aria-current={active === key ? "page" : undefined}
                    className={`flex h-10 items-center gap-3 rounded-lg px-3 text-[15px] transition-colors ${FOCUS} ${
                      active === key ? "bg-lagoon-tint font-medium text-emerald-900" : "text-ink-soft hover:bg-ink/5 hover:text-ink"
                    }`}
                  >
                    <Icon name={icon} className="h-[18px] w-[18px]" />
                    <span className="flex-1">{labels[key]}</span>
                    {badge(key)}
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </nav>

        <div className="mt-auto pt-6">
          {profile && (
            <Link
              href="/more"
              aria-current={active === "more" ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-ink/5 ${FOCUS}`}
            >
              <Avatar name={profile.fullName} src={profile.profileImageUrl} className="h-8 w-8 text-sm" />
              <span className="truncate text-[15px] font-medium">{profile.fullName}</span>
            </Link>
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
        className={`${inChat ? "hidden" : "flex"} on-lagoon sticky top-0 z-30 h-14 items-center justify-between px-4 lg:hidden`}
      >
        {/* Cuts one round corner into the page below. On a teal top it cannot be seen. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-full h-10 w-10 bg-[radial-gradient(circle_at_100%_100%,transparent_39.5px,var(--color-lagoon)_40px)]"
        />
        <Link href="/dashboard" className={`rounded-lg ${FOCUS}`}>
          <BrandLogo size="sm" />
        </Link>
        <div className="-mr-1 flex items-center gap-2">
          <Link
            href="/notifications"
            aria-label={labels.notifications}
            className={`relative flex h-11 w-11 items-center justify-center rounded-lg ${FOCUS}`}
          >
            <Icon name="bell" />
            {badge("notifications", "absolute right-0 top-0")}
          </Link>
          <Link
            href="/more"
            aria-label={labels.more}
            aria-current={active === "more" ? "page" : undefined}
            className={`flex h-11 w-11 items-center justify-center rounded-full ${FOCUS}`}
          >
            {profile ? (
              <Avatar name={profile.fullName} src={profile.profileImageUrl} className="h-9 w-9 text-base ring-1 ring-ink/40" />
            ) : (
              <Icon name="profile" />
            )}
          </Link>
        </div>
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
        className={`${inChat || inWorker || typing ? "hidden" : ""} fixed inset-x-0 bottom-0 z-40 rounded-tr-[32px] border-t border-ink/10 bg-white px-1 pb-[env(safe-area-inset-bottom)] lg:hidden`}
      >
        <ul className="mx-auto flex max-w-lg">
          {PHONE_NAV.map(({ key, href, icon }) => {
            const current = phoneActive === key;
            const link = (
              <li key={key} className="min-w-0 flex-1">
                <Link
                  href={href}
                  aria-current={current ? "page" : undefined}
                  className={`flex h-[72px] flex-col relative items-center justify-center gap-1 whitespace-nowrap text-[13px] leading-4 transition-colors ${FOCUS} ${
                    current ? "font-semibold text-lagoon" : "text-ink-soft"
                  }`}
                >
                  {current && <span aria-hidden="true" className="absolute inset-x-6 top-0 h-[3px] bg-lagoon" />}
                  <span className="relative px-3 py-0.5">
                    <Icon name={icon} />
                    {badge(key, "absolute -top-1 right-0.5")}
                  </span>
                  {key === "workers" ? copy.nav.find : labels[key]}
                </Link>
              </li>
            );
            if (key !== "work") return link;
            return (
              <Fragment key={key}>
                <li className="min-w-0 flex-1">
                  <Link
                    href="/requests/new"
                    className="group relative flex h-[72px] flex-col items-center justify-end pb-2.5 whitespace-nowrap text-[13px] font-semibold leading-4 outline-none"
                  >
                    {/* Stands over the edge of the bar, with one tight corner. */}
                    <span className="absolute -top-6 left-1/2 flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-[24px] rounded-bl-lg border-4 border-white bg-action text-on-action shadow-md shadow-ink/20 transition-colors group-hover:bg-action-press group-focus-visible:outline-2 group-focus-visible:outline-emerald-700">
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
