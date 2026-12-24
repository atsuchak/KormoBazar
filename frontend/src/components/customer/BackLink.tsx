"use client";

import Link from "next/link";
import { Icon } from "@/components/worker/icons";
import { workerContent } from "@/data/workerContent";
import { useGoBack } from "@/lib/back";
import { useLanguage } from "@/lib/language";

/** Top of every screen that is opened from another one. `href` is only used when there is no step to go back to. */
export function BackLink({ href }: { href: string }) {
  const [lang] = useLanguage();
  const goBack = useGoBack(href);
  return (
    <Link
      href={href}
      onNavigate={(e) => {
        e.preventDefault();
        goBack();
      }}
      className="-ml-1 mb-2 flex h-11 w-fit items-center gap-1 rounded-lg pr-2 text-base font-medium text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
    >
      <Icon name="next" className="h-5 w-5 rotate-180" />
      {workerContent[lang].common.back}
    </Link>
  );
}
