"use client";

import { CountBadge, useNotifications } from "@/components/notifications/NotificationProvider";
import { MENU_ROW, MenuLink } from "@/components/shared/Settings";
import { Icon } from "@/components/worker/icons";
import { customerContent } from "@/data/customerContent";
import { machineContent } from "@/data/machineContent";
import { notificationContent } from "@/data/notificationContent";
import { leaveAccount } from "@/lib/api";
import { useLanguage } from "@/lib/language";

export default function CustomerMorePage() {
  const [lang] = useLanguage();
  const { more: copy, nav, requests } = customerContent[lang];
  const notifications = notificationContent[lang];
  const machines = machineContent[lang];
  const { unread } = useNotifications();

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-[28px] font-semibold leading-10">{copy.title}</h1>
      <div className="mt-4 divide-y divide-ink/8 rounded-2xl border border-ink/10 bg-white px-5">
        <MenuLink href="/requests" icon="work" label={nav.work} />
        <MenuLink href="/requests/history" icon="history" label={requests.history} />
        <MenuLink href="/jobs/new" icon="plus" label={nav.post} />
      </div>
      <div className="mt-5 divide-y divide-ink/8 rounded-2xl border border-ink/10 bg-white px-5">
        <MenuLink href="/marketplace?tab=equipment" icon="machine" label={machines.find} />
        <MenuLink href="/rentals" icon="history" label={machines.myRentals} />
        <MenuLink href="/machines" icon="plus" label={machines.rentOut} />
      </div>
      <div className="mt-5 divide-y divide-ink/8 rounded-2xl border border-ink/10 bg-white px-5">
        <MenuLink href="/profile" icon="profile" label={nav.profile} />
        <MenuLink
          href="/notifications"
          icon="bell"
          label={notifications.title}
          badge={<CountBadge count={unread} label={notifications.unread} />}
        />
      </div>
      <div className="mt-5 divide-y divide-ink/8 rounded-2xl border border-ink/10 bg-white px-5">
        <MenuLink href="/settings" icon="settings" label={copy.settings} />
        <MenuLink href="/help" icon="help" label={copy.help} />
        <button type="button" onClick={leaveAccount} className={`${MENU_ROW} font-medium text-red-700`}>
          <Icon name="logout" />
          {nav.logout}
        </button>
      </div>
    </div>
  );
}
