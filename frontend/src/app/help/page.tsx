"use client";

import { AuthShell } from "@/components/auth/AuthShell";
import { authContent } from "@/data/authContent";
import { useLanguage } from "@/lib/language";

export default function HelpPage() {
  const [lang] = useLanguage();
  const { help } = authContent[lang];

  return (
    <AuthShell title={help.title}>
      <div className="divide-y divide-ink/10 border-y border-ink/10">
        {help.items.map((item) => (
          <details key={item.question} className="py-1">
            <summary className="cursor-pointer py-3 text-base font-medium focus-visible:outline-2 focus-visible:outline-emerald-700">
              {item.question}
            </summary>
            <p className="pb-4 text-base leading-7 text-ink-soft">{item.answer}</p>
          </details>
        ))}
      </div>
    </AuthShell>
  );
}
