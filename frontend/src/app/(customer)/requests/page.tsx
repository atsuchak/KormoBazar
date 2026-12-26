"use client";

import Link from "next/link";
import { QUIET_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { WorkList } from "@/components/customer/WorkList";
import { Icon } from "@/components/worker/icons";
import { customerContent } from "@/data/customerContent";
import { useLanguage } from "@/lib/language";

export default function CustomerRequestsPage() {
  const [lang] = useLanguage();
  const copy = customerContent[lang];

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-[30px] font-semibold leading-[1.3]">{copy.nav.work}</h1>
        <Link href="/requests/history" className={`flex h-11 items-center text-base ${TEXT_LINK}`}>
          {copy.requests.history}
        </Link>
      </div>
      <WorkList />
      {/* Computers have it in the sidebar. */}
      <Link href="/jobs/new" className={`${QUIET_BUTTON} mt-8 gap-2 lg:hidden`}>
        <Icon name="plus" className="h-5 w-5" />
        {copy.nav.post}
      </Link>
    </div>
  );
}
