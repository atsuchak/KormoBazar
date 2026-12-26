"use client";

import { useEffect, useState } from "react";
import { DeleteChat } from "@/components/chat/DeleteChat";
import { ReportDialog } from "@/components/shared/ReportButton";
import { Icon } from "@/components/worker/icons";
import { caseContent } from "@/data/caseContent";
import { chatContent } from "@/data/chatContent";
import { useLanguage } from "@/lib/language";

interface ChatMenuProps {
  chatId: number;
  name: string;
  /** There is nothing to report before someone writes. */
  canReport: boolean;
  onDeleted: () => void;
}

const ITEM =
  "flex h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-base font-medium transition-colors hover:bg-ink/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700";

/** The three bars at the top of a chat, with what can be done about all of it. */
export function ChatMenu({ chatId, name, canReport, onDeleted }: ChatMenuProps) {
  const [lang] = useLanguage();
  const copy = chatContent[lang];
  const [open, setOpen] = useState<"menu" | "report" | "delete" | null>(null);

  useEffect(() => {
    if (open !== "menu") return;
    const closeOnEscape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label={copy.menu}
        aria-expanded={open === "menu"}
        onClick={() => setOpen(open === "menu" ? null : "menu")}
        className="flex h-12 w-12 items-center justify-center rounded-xl transition-colors hover:bg-ink/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
      >
        <Icon name="more" />
      </button>
      {open === "menu" && (
        <>
          {/* Any tap outside closes it. The keyboard has Escape and the button itself. */}
          <div aria-hidden="true" onClick={() => setOpen(null)} className="fixed inset-0 z-10" />
          <div className="absolute right-0 top-full z-20 w-max min-w-52 rounded-2xl border border-ink/10 bg-white p-1.5 shadow-lg shadow-ink/20">
            {canReport && (
              <button type="button" onClick={() => setOpen("report")} className={ITEM}>
                <Icon name="flag" className="h-5 w-5" />
                {caseContent[lang].report.button}
              </button>
            )}
            <button type="button" onClick={() => setOpen("delete")} className={`${ITEM} text-red-700`}>
              <Icon name="trash" className="h-5 w-5" />
              {copy.delete}
            </button>
          </div>
        </>
      )}
      {open === "report" && <ReportDialog target="CHAT" targetId={chatId} onClose={() => setOpen(null)} />}
      {open === "delete" && <DeleteChat chatId={chatId} name={name} onClose={() => setOpen(null)} onDeleted={onDeleted} />}
    </div>
  );
}
