"use client";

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

const GROUP = "divide-y divide-ink/8 rounded-2xl border border-ink/10 bg-white px-5";

export default function WorkerMorePage() {
  const { home } = useWorker();
  const { unread } = useNotifications();
  const [lang] = useLanguage();
  const { more: copy, profile, work, gigs, applications } = workerContent[lang];
  const notifications = notificationContent[lang];

  const logout = async () => {
    // Signing out still works when going offline fails. The server does it later on its own.
    if (home?.online) await setWorkerPresence(false).catch(() => undefined);
    await leaveAccount();
  };

  return (
    <>
      <PageTitle>{copy.title}</PageTitle>
      <div className="flex flex-col gap-5 px-5 pb-6">
        <div className={GROUP}>
          <MenuLink href="/worker/history" icon="history" label={work.title} />
          <MenuLink href="/worker/applications" icon="sent" label={applications.title} />
          <MenuLink href="/worker/work" icon="work" label={gigs.title} />
          <MenuLink href="/worker/machines" icon="machine" label={machineContent[lang].rentOut} />
        </div>
        <div className={GROUP}>
          <MenuLink href="/worker/profile" icon="profile" label={profile.title} />
          <MenuLink
            href="/worker/notifications"
            icon="bell"
            label={notifications.title}
            badge={<CountBadge count={unread} label={notifications.unread} />}
          />
        </div>
        <div className={GROUP}>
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
