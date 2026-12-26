"use client";

import { useState } from "react";
import { SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { StatementForm } from "@/components/shared/StatementForm";
import { caseContent } from "@/data/caseContent";
import { askForHelp, type WorkRequest } from "@/lib/api";
import { useLanguage } from "@/lib/language";

/** While an admin decides, nobody can end or cancel the work. */
export const isWithAdmin = (help: WorkRequest["help"]) => help === "ANSWER" || help === "WAITING";

interface AdminHelpProps {
  requestId: number;
  help: WorkRequest["help"];
  /** Loads the work again. */
  onSent: () => Promise<void> | void;
  /** Asks with a text button, where the main action stands somewhere else. */
  quiet?: boolean;
}

/** For two sides who do not agree that the work is done: ask an admin, or tell the own side. */
export function AdminHelp({ requestId, help, onSent, quiet }: AdminHelpProps) {
  const [lang] = useLanguage();
  const copy = caseContent[lang].help;
  const [asking, setAsking] = useState(false);
  if (!help) return null;

  const send = async (text: string) => {
    await askForHelp(requestId, text);
    await onSent();
  };
  const form = { label: copy.title, send: copy.send, failed: copy.failed, onSend: send };

  if (isWithAdmin(help)) {
    return (
      <div className="mt-3">
        <div role="status" className="rounded-xl bg-amber-100 px-4 py-3 text-base leading-6 text-amber-950">
          <p className="font-semibold">{copy.looking}</p>
          <p>{help === "ANSWER" ? copy.answer : copy.waiting}</p>
        </div>
        {help === "ANSWER" && <StatementForm {...form} />}
      </div>
    );
  }
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className={quiet ? `mx-auto flex h-12 items-center px-4 text-base ${TEXT_LINK}` : `${SECONDARY_BUTTON} mt-3`}>
        {copy.button}
      </button>
    );
  }
  return (
    <div className="mt-3">
      <p className="text-base leading-6 text-ink-soft">{copy.note}</p>
      <StatementForm {...form}>
        <button type="button" onClick={() => setAsking(false)} className={SECONDARY_BUTTON}>
          {copy.cancel}
        </button>
      </StatementForm>
    </div>
  );
}
