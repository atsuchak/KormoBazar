"use client";

import Link from "next/link";
import { Avatar } from "@/components/customer/Avatar";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { CountBadge, useNotifications } from "@/components/notifications/NotificationProvider";
import { MENU_ROW, MenuLink } from "@/components/shared/Settings";
import { Icon } from "@/components/worker/icons";
import { customerContent } from "@/data/customerContent";
import { machineContent } from "@/data/machineContent";
import { notificationContent } from "@/data/notificationContent";
import { leaveAccount } from "@/lib/api";
import { useLanguage } from "@/lib/language";

const GROUP = "divide-y divide-ink/10 border-y border-ink/10";

export default function CustomerMorePage() {
  const [lang] = useLanguage();
  const { more: copy, nav, requests } = customerContent[lang];
  const notifications = notificationContent[lang];
  const machines = machineContent[lang];
  const { unread } = useNotifications();
  const profile = useCustomer().home?.profile;

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-[30px] font-semibold leading-[1.3]">{copy.title}</h1>
      <Link
        href="/profile"
        className="mt-4 flex items-center gap-4 rounded-xl py-2 focus-visible:outline-2 focus-visible:outline-emerald-700"
      >
        <Avatar name={profile?.fullName ?? ""} src={profile?.profileImageUrl} className="h-16 w-16 text-2xl" />
        <span className="min-w-0 flex-1">
          {profile && <span className="block truncate text-[22px] font-semibold leading-8">{profile.fullName}</span>}
          <span className="block text-base leading-6 text-ink-soft">{nav.profile}</span>
        </span>
        <Icon name="next" className="h-5 w-5 text-ink-soft" />
      </Link>
      <div className="mt-6 grid items-start gap-8 md:grid-cols-2 md:gap-12">
        <div className="flex flex-col gap-8">
          <div className={GROUP}>
            <MenuLink href="/requests" icon="work" label={nav.work} />
            <MenuLink href="/requests/history" icon="history" label={requests.history} />
            <MenuLink href="/jobs/new" icon="plus" label={nav.post} />
          </div>
          <div className={GROUP}>
            <MenuLink href="/marketplace?tab=equipment" icon="machine" label={machines.find} />
            <MenuLink href="/rentals" icon="history" label={machines.myRentals} />
            <MenuLink href="/machines" icon="plus" label={machines.rentOut} />
          </div>
        </div>
        <div className={GROUP}>
          <MenuLink
            href="/notifications"
            icon="bell"
            label={notifications.title}
            badge={<CountBadge count={unread} label={notifications.unread} />}
          />
          <MenuLink href="/settings" icon="settings" label={copy.settings} />
          <MenuLink href="/help" icon="help" label={copy.help} />
          <button type="button" onClick={leaveAccount} className={`${MENU_ROW} font-medium text-red-700`}>
            <Icon name="logout" />
            {nav.logout}
          </button>
        </div>
      </div>
    </div>
  );
}
