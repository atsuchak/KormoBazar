"use client";

import { useCallback, useEffect, useState } from "react";
import { StatementForm } from "@/components/shared/StatementForm";
import { LoadState } from "@/components/worker/WorkerShell";
import { caseContent } from "@/data/caseContent";
import { ApiError, fetchAppeal, sendAppeal, type AppealCase, type MyAppeal } from "@/lib/api";
import { formatMoment } from "@/lib/format";
import { useLanguage } from "@/lib/language";

interface NoShowAppealProps {
  of: AppealCase;
  id: number;
  /** For a rental that may have been cancelled in another way: shows nothing then, instead of an error. */
  optional?: boolean;
}

/** For someone who was marked as not having come: disagree once, then see the answer. */
export function NoShowAppeal({ of, id, optional }: NoShowAppealProps) {
  const [lang] = useLanguage();
  const copy = caseContent[lang].appeal;
  const [appeal, setAppeal] = useState<MyAppeal | null>(null);
  const [error, setError] = useState<"notFound" | "failed" | null>(null);

  const load = useCallback(() => {
    fetchAppeal(of, id)
      .then((data) => {
        setAppeal(data);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError && (err.status === 404 || err.status === 400) ? "notFound" : "failed"));
  }, [of, id]);
  useEffect(() => load(), [load]);

  if (!appeal) {
    if (error === "notFound") return optional ? null : <p className="py-12 text-center text-lg">{copy.notFound}</p>;
    return <LoadState failed={error !== null} onRetry={load} />;
  }
  return (
    <section className={`text-base leading-6 ${optional ? "rounded-2xl border border-ink/10 bg-white p-4" : ""}`}>
      {!optional && (
        <div className="mb-4 border-b border-ink/10 pb-4">
          <p className="text-lg font-semibold leading-7 [overflow-wrap:anywhere]">{appeal.title}</p>
          <p className="text-ink-soft">{formatMoment(appeal.startAt, lang)}</p>
        </div>
      )}
      {appeal.canAppeal ? (
        <>
          <h2 className="text-lg font-semibold leading-7">{copy.question}</h2>
          <p className="text-ink-soft">{copy.note}</p>
          <StatementForm
            label={copy.text}
            send={copy.send}
            failed={copy.failed}
            onSend={async (text) => setAppeal(await sendAppeal(of, id, text))}
          />
        </>
      ) : (
        <div role="status">
          <p>{appeal.status ? copy.status[appeal.status] : copy.late}</p>
          {appeal.decisionReason && <p className="mt-1 text-ink-soft [overflow-wrap:anywhere]">{copy.reason(appeal.decisionReason)}</p>}
        </div>
      )}
    </section>
  );
}
