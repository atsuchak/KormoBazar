"use client";

import { CountBadge, useNotifications } from "@/components/notifications/NotificationProvider";
import { PushToggle } from "@/components/shared/PushToggle";
import { LanguageChoice, MENU_ROW, MenuLink, SoundToggle } from "@/components/shared/Settings";
import { Icon } from "@/components/worker/icons";
import { useWorker } from "@/components/worker/WorkerProvider";
import { PageTitle } from "@/components/worker/WorkerShell";
import { notificationContent } from "@/data/notificationContent";
import { workerContent } from "@/data/workerContent";
import { leaveAccount, setWorkerPresence } from "@/lib/api";
import { useLanguage } from "@/lib/language";

export default function WorkerMorePage() {
  const { home } = useWorker();
  const { unread } = useNotifications();
  const [lang] = useLanguage();
  const { more: copy, profile, work, gigs } = workerContent[lang];
  const notifications = notificationContent[lang];

  const logout = async () => {
    // Signing out still works when going offline fails. The server does it later on its own.
    if (home?.online) await setWorkerPresence(false).catch(() => undefined);
    await leaveAccount();
  };

  return (
    <>
      <PageTitle>{copy.title}</PageTitle>
      <div className="px-5 pb-6">
        <div className="mb-8 divide-y divide-ink/10 border-y border-ink/10">
          <MenuLink
            href="/worker/notifications"
            icon="bell"
            label={notifications.title}
            badge={<CountBadge count={unread} label={notifications.unread} />}
          />
          <MenuLink href="/worker/profile" icon="profile" label={profile.title} />
          <MenuLink href="/worker/work" icon="work" label={gigs.title} />
          <MenuLink href="/worker/history" icon="history" label={work.title} />
        </div>
        <LanguageChoice />
        <div className="mt-8 divide-y divide-ink/10 border-y border-ink/10">
          <SoundToggle label={copy.sound} />
          <PushToggle />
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
