"use client";

import Link from "next/link";
import { JobList } from "@/components/customer/JobList";
import { WorkTitle } from "@/components/customer/WorkTitle";
import { Icon } from "@/components/worker/icons";
import { customerContent } from "@/data/customerContent";
import { useLanguage } from "@/lib/language";

export default function CustomerPostsPage() {
  const [lang] = useLanguage();
  return (
    <div className="mx-auto max-w-3xl max-lg:pb-10">
      <WorkTitle open="posts" />
      <JobList />
      {/* Floats above the bar like the map button of Find work. Computers have it in the sidebar. */}
      <Link href="/jobs/new" className="fixed bottom-[calc(6.25rem+env(safe-area-inset-bottom))] right-4 z-20 flex h-13 items-center gap-2 rounded-2xl border border-ink/10 bg-white px-4 text-base font-semibold text-lagoon-deep shadow-lg shadow-ink/20 transition-colors hover:bg-lagoon-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 lg:hidden">
        <Icon name="plus" className="h-5 w-5" />
        {customerContent[lang].jobs.add}
      </Link>
    </div>
  );
}
