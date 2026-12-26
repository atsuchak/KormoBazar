"use client";

import { AuthShell } from "@/components/auth/AuthShell";
import { Icon } from "@/components/worker/icons";
import { authContent } from "@/data/authContent";
import { useLanguage } from "@/lib/language";

export default function HelpPage() {
  const [lang] = useLanguage();
  const { help } = authContent[lang];

  return (
    <AuthShell title={help.title}>
      <div className="divide-y divide-ink/10 border-y border-ink/10">
        {help.items.map((item) => (
          <details key={item.question} className="group py-1">
            <summary className="flex cursor-pointer list-none items-center gap-3 py-3 text-lg font-medium leading-7 [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-emerald-700">
              <span className="flex-1">{item.question}</span>
              <Icon name="next" className="h-5 w-5 rotate-90 text-ink-soft transition-transform group-open:-rotate-90" />
            </summary>
            <p className="pb-4 text-base leading-7 text-ink-soft">{item.answer}</p>
          </details>
        ))}
      </div>
    </AuthShell>
  );
}
