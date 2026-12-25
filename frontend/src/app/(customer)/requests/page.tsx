"use client";

import Link from "next/link";
import { PRIMARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { BackLink } from "@/components/customer/BackLink";
import { WorkList } from "@/components/customer/WorkList";
import { customerContent } from "@/data/customerContent";
import { useLanguage } from "@/lib/language";

export default function CustomerRequestsPage() {
  const [lang] = useLanguage();
  const copy = customerContent[lang];

  return (
    <div className="mx-auto max-w-3xl max-lg:pb-16">
      <BackLink href="/more" />
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-[28px] font-semibold leading-10">{copy.nav.work}</h1>
        <Link href="/requests/history" className={`flex h-11 items-center text-base ${TEXT_LINK}`}>
          {copy.requests.history}
        </Link>
      </div>
      <WorkList />
      {/* Right above the raised button of the phone's bottom bar. Computers have it in the sidebar. */}
      <div className="fixed inset-x-0 bottom-[calc(6.25rem+env(safe-area-inset-bottom))] z-30 lg:hidden">
        <div className="mx-auto max-w-3xl px-4 py-2 sm:px-8">
          <Link href="/jobs/new" className={PRIMARY_BUTTON}>
            {copy.nav.post}
          </Link>
        </div>
      </div>
    </div>
  );
}
