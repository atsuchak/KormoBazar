"use client";

import Link from "next/link";
import { Avatar } from "@/components/customer/Avatar";
import { CountBadge, useNotifications } from "@/components/notifications/NotificationProvider";
import { MENU_ROW, MenuLink } from "@/components/shared/Settings";
import { Icon } from "@/components/worker/icons";
import { useWorker } from "@/components/worker/WorkerProvider";
import { PageTitle } from "@/components/worker/WorkerShell";
import { machineContent } from "@/data/machineContent";
import { notificationContent } from "@/data/notificationContent";
import { workerContent } from "@/data/workerContent";
import { leaveAccount, setWorkerPresence } from "@/lib/api";
import { useLanguage } from "@/lib/language";

const GROUP = "divide-y divide-ink/10 border-y border-ink/10";

export default function WorkerMorePage() {
  const { home, profile: own } = useWorker();
  const { unread } = useNotifications();
  const [lang] = useLanguage();
  const { more: copy, profile, gigs } = workerContent[lang];
  const notifications = notificationContent[lang];

  const logout = async () => {
    // Signing out still works when going offline fails. The server does it later on its own.
    if (home?.online) await setWorkerPresence(false).catch(() => undefined);
    await leaveAccount();
  };

  return (
    <>
      <PageTitle>{copy.title}</PageTitle>
      <div className="flex flex-col gap-8 px-5 pb-6">
        <Link
          href="/worker/profile"
          className="flex items-center gap-4 rounded-xl focus-visible:outline-2 focus-visible:outline-emerald-700"
        >
          <Avatar name={own?.fullName ?? ""} src={own?.profileImageUrl} className="h-16 w-16 text-2xl" />
          <span className="min-w-0 flex-1">
            {own && <span className="block truncate text-[22px] font-semibold leading-8">{own.fullName}</span>}
            <span className="block text-base leading-6 text-ink-soft">{profile.title}</span>
          </span>
          <Icon name="next" className="h-5 w-5 text-ink-soft" />
        </Link>
        <div className={GROUP}>
          <MenuLink href="/worker/work" icon="taka" label={gigs.title} />
          <MenuLink href="/worker/machines" icon="machine" label={machineContent[lang].rentOut} />
        </div>
        <div className={GROUP}>
          <MenuLink
            href="/worker/notifications"
            icon="bell"
            label={notifications.title}
            badge={<CountBadge count={unread} label={notifications.unread} />}
          />
          <MenuLink href="/worker/settings" icon="settings" label={copy.settings} />
          <MenuLink href="/help" icon="help" label={copy.help} />
          <button type="button" onClick={() => void logout()} className={`${MENU_ROW} font-medium text-red-700`}>
            <Icon name="logout" />
            {copy.logout}
          </button>
        </div>
      </div>
    </>
  );
}
