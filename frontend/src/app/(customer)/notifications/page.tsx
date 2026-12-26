"use client";

import { BackLink } from "@/components/customer/BackLink";
import { NotificationList } from "@/components/notifications/NotificationList";
import { notificationContent } from "@/data/notificationContent";
import { useLanguage } from "@/lib/language";

export default function CustomerNotificationsPage() {
  const [lang] = useLanguage();
  return (
    <div className="mx-auto max-w-3xl">
      <div className="lg:hidden">
        <BackLink href="/more" />
      </div>
      <h1 className="mb-4 text-[30px] font-semibold leading-[1.3]">{notificationContent[lang].title}</h1>
      <NotificationList />
    </div>
  );
}
