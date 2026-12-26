"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, type ReactNode } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { useChats } from "@/components/chat/ChatProvider";
import { Avatar } from "@/components/customer/Avatar";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { CountBadge, useNotifications } from "@/components/notifications/NotificationProvider";
import { RatingPrompt } from "@/components/shared/RatingPrompt";
import { SuspensionNotice } from "@/components/shared/SuspensionNotice";
import { Icon, type IconName } from "@/components/worker/icons";
import { OnlineButton } from "@/components/worker/OnlineButton";
import { RequestSheet } from "@/components/worker/RequestSheet";
import { ShareLocation } from "@/components/worker/ShareLocation";
import { useWorker } from "@/components/worker/WorkerProvider";
import { chatContent } from "@/data/chatContent";
import { machineContent } from "@/data/machineContent";
import { notificationContent } from "@/data/notificationContent";
import type { Language } from "@/data/landingContent";
import { workerContent, type WorkerCopy } from "@/data/workerContent";
import { getUserSession, homePath } from "@/lib/api";
import { useGoBack } from "@/lib/back";
import { useKeyboardOpen } from "@/lib/keyboard";
import { useLanguage } from "@/lib/language";
import { unlockRing } from "@/lib/ring";

interface NavItem {
  href: string;
  icon: IconName;
  label: (copy: WorkerCopy, lang: Language) => string;
  /** The phone bar has less room. */
  short?: (copy: WorkerCopy) => string;
  /** Other screens that belong to this entry. */
  inside?: string[];
}

const HOME = "/worker";
const MORE = "/worker/more";
const MESSAGES = "/worker/messages";
const NEWS = "/worker/notifications";
/** The phone bar has these, with the online button in the middle. */
const NAV: NavItem[] = [
  { href: HOME, icon: "home", label: (copy) => copy.nav.home },
  { href: "/worker/jobs", icon: "jobs", label: (copy) => copy.nav.jobs, short: (copy) => copy.nav.find },
  { href: "/worker/ongoing", icon: "work", label: (copy) => copy.work.title, inside: ["/worker/bookings/", "/worker/applications", "/worker/history"] },
  { href: MESSAGES, icon: "messages", label: (copy) => copy.nav.messages },
];
const SIDE_NAV: NavItem[] = [
  ...NAV,
  { href: "/worker/work", icon: "taka", label: (copy) => copy.gigs.title },
  { href: "/worker/machines", icon: "machine", label: (_, lang) => machineContent[lang].rentOut, inside: ["/worker/rentals/"] },
];
const ACCOUNT_NAV: NavItem[] = [
  { href: NEWS, icon: "bell", label: (_, lang) => notificationContent[lang].title, inside: ["/worker/appeals/"] },
  { href: "/worker/profile", icon: "profile", label: (copy) => copy.profile.title },
  { href: "/worker/settings", icon: "settings", label: (copy) => copy.more.settings },
];
const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700";

/** Cuts the side next to the online button a little hollow, 6 px around the button. `x` is the middle of the button, 34 px from the edge. */
const hollow = (x: string) =>
  `radial-gradient(circle at ${x} calc(100% - 42px - env(safe-area-inset-bottom)), transparent 41.5px, #000 42.5px)`;

const isActive = ({ href, inside = [] }: NavItem, pathname: string) =>
  pathname === href || (href !== HOME && pathname.startsWith(`${href}/`)) || inside.some((prefix) => pathname.startsWith(prefix));

/** Frame for every worker screen: a bar at the bottom of phones, a sidebar on computers, and the incoming work request. */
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
  const { home, profile, receivedAt, connectionLost, notice, setNotice } = useWorker();

  useEffect(() => {
    const session = getUserSession();
    const start = session ? homePath(session.role) : "/login";
    if (start !== "/worker") router.replace(start);
  }, [router]);

  // The color of the navigation repeats the state that the online button says in words.
  const online = home?.online ?? false;
  const surface = `transition-colors duration-300 ${online ? "on-lagoon" : "bg-white"}`;
  // Clay in both states. On lagoon a light one, since the normal one has nearly the same brightness and disappears.
  const current = `font-semibold ${online ? "text-[#ffbd9b]" : "text-clay"}`;
  const badge = ({ href }: NavItem, className = "") =>
    href === MESSAGES ? (
      <CountBadge count={unread} label={chatContent[lang].unread} className={`ring-2 ring-white ${className}`} />
    ) : href === NEWS ? (
      <CountBadge count={news} label={notificationContent[lang].unread} className={`ring-2 ring-white ${className}`} />
    ) : null;

  return (
    <div
      onPointerDown={unlockRing}
      className={`fresh-look min-h-dvh bg-canvas text-ink ${inChat ? "" : "pb-28"} md:pb-0 md:pl-64 ${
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
      <main className={`mx-auto w-full md:py-6 ${pathname === HOME ? "max-w-6xl" : "max-w-2xl"}`}>{children}</main>

      <aside className={`${surface} fixed inset-y-3 left-3 z-40 hidden w-58 flex-col overflow-y-auto rounded-[28px] rounded-br-[72px] px-3 py-6 shadow-sm shadow-ink/10 md:flex`}>
        <Link href={HOME} className={`mx-2 w-fit rounded-lg ${FOCUS}`}>
          <BrandLogo size="sm" />
        </Link>
        <div className="mt-6">
          <OnlineButton wide />
        </div>
        <nav className="mt-6 flex flex-col gap-6">
          {[SIDE_NAV, ACCOUNT_NAV].map((group, i) => (
            <ul key={i} className="flex flex-col gap-1">
              {group.map((item) => {
                const active = isActive(item, pathname);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`relative flex h-11 items-center gap-3 rounded-[14px] px-3 text-base transition-colors ${FOCUS} ${
                        active ? current : "text-ink-soft hover:bg-black/5"
                      }`}
                    >
                      {active && <span aria-hidden="true" className="absolute left-0 h-5 w-[3px] rounded-full bg-current" />}
                      <Icon name={item.icon} className="h-5 w-5" />
                      <span className="min-w-0 flex-1 truncate">{item.label(copy, lang)}</span>
                      {badge(item)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ))}
        </nav>
        {profile && (
          <div className="mt-auto pt-6">
            <Link
              href={MORE}
              aria-current={pathname === MORE ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-[14px] px-3 py-2 transition-colors hover:bg-black/5 ${FOCUS}`}
            >
              <Avatar name={profile.fullName} src={profile.profileImageUrl} className="h-8 w-8 text-sm" />
              <span className="truncate text-base font-medium">{profile.fullName}</span>
            </Link>
          </div>
        )}
      </aside>

      {/* Two halves on the edge of the screen, with the online button standing in the gap between them. */}
      <nav className={`${inChat || typing ? "hidden" : "flex"} fixed inset-x-0 bottom-0 z-40 mx-auto max-w-lg items-end gap-17 md:hidden`}>
        {/* Keeps text of the page from showing in the gap. */}
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-8 bg-canvas" />
        {[NAV.slice(0, 2), NAV.slice(2)].map((half, i) => (
          <Fragment key={i}>
            {i === 1 && (
              <div className="absolute bottom-[calc(0.375rem+env(safe-area-inset-bottom))] left-1/2 z-10 -translate-x-1/2">
                <OnlineButton />
              </div>
            )}
            {/* The shadow is on the outside, since the mask would cut it off. */}
            <div className="min-w-0 flex-1 drop-shadow-[0_-3px_8px_rgb(15_42_45/0.12)]">
              <ul
                className={`${surface} flex pb-[env(safe-area-inset-bottom)] ${i === 0 ? "rounded-tl-[28px] rounded-tr-[22px] pl-1.5 pr-3" : "rounded-tl-[22px] rounded-tr-[28px] pl-3 pr-1.5"}`}
                style={{ maskImage: hollow(i === 0 ? "calc(100% + 34px)" : "-34px") }}
              >
                {half.map((item) => {
                  const active = isActive(item, pathname);
                  return (
                    <li key={item.href} className="flex-auto">
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`relative flex h-15 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-[22px] pb-1 text-[13px] leading-4 transition-colors ${FOCUS} ${
                          active ? current : "text-ink-soft"
                        }`}
                      >
                        <span className="relative">
                          <Icon name={item.icon} />
                          {badge(item, "absolute -right-3 -top-1.5")}
                        </span>
                        {(item.short ?? item.label)(copy, lang)}
                        {active && <span aria-hidden="true" className="absolute bottom-1 h-[3px] w-6 rounded-full bg-current" />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </Fragment>
        ))}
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

/** The own photo, which opens everything that is not in the phone bar. */
export function OwnPhoto() {
  const [lang] = useLanguage();
  const { profile } = useWorker();
  return (
    <Link
      href={MORE}
      aria-label={workerContent[lang].nav.more}
      className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[18px] border-2 border-white bg-white shadow-sm shadow-ink/20 focus-visible:outline-2 focus-visible:outline-emerald-700 md:hidden"
    >
      {profile ? (
        <Avatar name={profile.fullName} src={profile.profileImageUrl} className="h-full w-full rounded-none! text-lg" />
      ) : (
        <Icon name="profile" />
      )}
    </Link>
  );
}

/** The top of a main screen: its title, the news and the own photo. */
function TitleRow({ children }: { children: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-3 px-5 pb-5 pt-5">
      <h1 className="min-w-0 text-[32px] font-semibold leading-10">{children}</h1>
      <div className="flex shrink-0 items-center gap-2">
        <NotificationBell />
        <OwnPhoto />
      </div>
    </header>
  );
}

/** Screen heading. `back` adds a step back, its path is only used when there is none. Main screens have no `back`. `side` stands next to the title. */
export function PageTitle({ children, back, side }: { children: ReactNode; back?: string; side?: ReactNode }) {
  const [lang] = useLanguage();
  const goBack = useGoBack(back ?? HOME);
  if (!back) return <TitleRow>{children}</TitleRow>;
  return (
    <>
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
      <div className="flex items-start gap-4 px-5 pb-4 pt-2">
        <h1 className="min-w-0 flex-1 text-[30px] font-semibold leading-10">{children}</h1>
        {side}
      </div>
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
