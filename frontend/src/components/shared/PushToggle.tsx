"use client";

import { useEffect, useState } from "react";
import { MENU_ROW } from "@/components/shared/Settings";
import { Icon } from "@/components/worker/icons";
import { notificationContent } from "@/data/notificationContent";
import { fetchPushKey } from "@/lib/api";
import { useLanguage } from "@/lib/language";
import { getPushSubscription, isPushSupported, turnPushOff, turnPushOn } from "@/lib/push";

type Note = "blocked" | "failed" | "iphone";

/** Notifications while the app is closed. Not shown where the server or the browser cannot do it. */
export function PushToggle() {
  const [lang] = useLanguage();
  const { push: copy } = notificationContent[lang];
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!(await fetchPushKey()).publicKey) return;
      if (isPushSupported()) setEnabled((await getPushSubscription()) !== null);
      else if (/iPhone|iPad/.test(navigator.userAgent)) setNote("iphone");
    };
    load().catch(() => undefined);
  }, []);

  const change = async (next: boolean) => {
    setBusy(true);
    setNote(null);
    try {
      if (!next) await turnPushOff();
      else if (!(await turnPushOn(lang))) {
        setNote("blocked");
        return;
      }
      setEnabled(next);
    } catch {
      setNote("failed");
    } finally {
      setBusy(false);
    }
  };

  if (enabled === null && !note) return null;
  return (
    <div>
      <label className={`${MENU_ROW} ${enabled === null ? "" : "cursor-pointer"}`}>
        <Icon name="bell" />
        <span className="flex-1 leading-6">{copy.label}</span>
        {enabled !== null && (
          <input
            type="checkbox"
            checked={enabled}
            disabled={busy}
            aria-describedby={note ? "push-note" : undefined}
            onChange={(e) => void change(e.target.checked)}
            className="h-6 w-6 accent-emerald-700 disabled:opacity-60"
          />
        )}
      </label>
      <p id="push-note" role="status" className={note ? "pb-4 text-base leading-6 text-ink-soft" : ""}>
        {note && copy[note]}
      </p>
    </div>
  );
}
