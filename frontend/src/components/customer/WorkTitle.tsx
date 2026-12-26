"use client";

import { PageTabs } from "@/components/shared/PageTabs";
import { customerContent } from "@/data/customerContent";
import { useLanguage } from "@/lib/language";

/** The top of My work with its three parts. */
export function WorkTitle({ open }: { open: "ongoing" | "posts" | "history" }) {
  const [lang] = useLanguage();
  const { nav, requests, jobs } = customerContent[lang];
  const tabs = [
    { key: "ongoing", href: "/requests", label: requests.tab },
    { key: "posts", href: "/requests/posts", label: jobs.tab },
    { key: "history", href: "/requests/history", label: requests.history },
  ];
  return (
    <>
      <h1 className="text-[30px] font-semibold leading-[1.3]">{nav.work}</h1>
      <PageTabs label={nav.work} open={open} tabs={tabs} className="mb-5 mt-2" />
    </>
  );
}
