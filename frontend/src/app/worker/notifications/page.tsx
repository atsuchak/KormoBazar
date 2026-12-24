"use client";

import { NotificationList } from "@/components/notifications/NotificationList";
import { PageTitle } from "@/components/worker/WorkerShell";
import { notificationContent } from "@/data/notificationContent";
import { useLanguage } from "@/lib/language";

export default function WorkerNotificationsPage() {
  const [lang] = useLanguage();
  return (
    <>
      <PageTitle back="/worker/more">{notificationContent[lang].title}</PageTitle>
      <div className="px-5 pb-6">
        <NotificationList worker />
      </div>
    </>
  );
}
