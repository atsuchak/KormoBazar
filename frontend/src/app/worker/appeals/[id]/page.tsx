"use client";

import { useParams } from "next/navigation";
import { NoShowAppeal } from "@/components/shared/NoShowAppeal";
import { PageTitle } from "@/components/worker/WorkerShell";
import { caseContent } from "@/data/caseContent";
import { useLanguage } from "@/lib/language";

export default function WorkerAppealPage() {
  const { id } = useParams<{ id: string }>();
  const [lang] = useLanguage();
  return (
    <>
      <PageTitle back="/worker/notifications">{caseContent[lang].appeal.title}</PageTitle>
      <div className="px-5 pb-6">
        <NoShowAppeal key={id} of="requestId" id={Number(id)} />
      </div>
    </>
  );
}
