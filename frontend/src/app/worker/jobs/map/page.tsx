"use client";

import { useEffect } from "react";
import { NearbyMap, NearbyResults, useNearbyJobs } from "@/components/worker/NearbyJobs";
import { PageTitle } from "@/components/worker/WorkerShell";
import { workerContent } from "@/data/workerContent";
import { useLanguage } from "@/lib/language";

export default function WorkerJobMapPage() {
  const [lang] = useLanguage();
  const nearby = useNearbyJobs();
  const { load } = nearby;
  useEffect(() => load(), [load]);

  return (
    <>
      <PageTitle back="/worker/jobs">{workerContent[lang].map.title}</PageTitle>
      <div className="h-[max(50dvh,18rem)] overflow-hidden md:rounded-2xl">
        <NearbyMap nearby={nearby} />
      </div>
      <NearbyResults nearby={nearby} />
    </>
  );
}
