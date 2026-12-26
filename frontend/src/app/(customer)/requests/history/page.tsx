"use client";

import { BackLink } from "@/components/customer/BackLink";
import { WorkList } from "@/components/customer/WorkList";
import { customerContent } from "@/data/customerContent";
import { useLanguage } from "@/lib/language";

export default function CustomerHistoryPage() {
  const [lang] = useLanguage();
  return (
    <div className="mx-auto max-w-3xl">
      <BackLink href="/requests" />
      <h1 className="text-[30px] font-semibold leading-[1.3]">{customerContent[lang].requests.history}</h1>
      <WorkList past />
    </div>
  );
}
