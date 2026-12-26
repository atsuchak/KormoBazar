"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/worker/icons";
import { useWorker } from "@/components/worker/WorkerProvider";
import { workerContent } from "@/data/workerContent";
import { ApiError, setWorkerPresence } from "@/lib/api";
import { useLanguage } from "@/lib/language";
import { getPoint } from "@/lib/location";

/** Says the current state, a tap changes it. Stands in the middle of the phone bar, or is `wide` in the sidebar. */
export function OnlineButton({ wide }: { wide?: boolean }) {
  const [lang] = useLanguage();
  const copy = workerContent[lang].home;
  const router = useRouter();
  const { home, busy, run, setNotice } = useWorker();
  const [locating, setLocating] = useState(false);
  const online = home?.online ?? false;

  const status = locating || !home ? copy.wait : online ? copy.statusOnline : copy.statusOffline;

  const goOnline = async () => {
    if (!home?.ready) {
      setNotice("notReady");
      router.push("/worker/profile");
      return;
    }
    setNotice(null);
    setLocating(true);
    const point = await getPoint();
    try {
      await run(() => setWorkerPresence(true, point ?? undefined));
      if (!point) setNotice("savedLocation");
    } catch (err) {
      setNotice(err instanceof ApiError && err.status === 400 ? "location" : "failed");
    } finally {
      setLocating(false);
    }
  };

  const goOffline = () => run(() => setWorkerPresence(false)).catch(() => setNotice("failed"));

  return (
    <button
      type="button"
      disabled={!home || busy || locating}
      aria-label={`${status}. ${online ? copy.goOffline : copy.goOnline}`}
      onClick={() => void (online ? goOffline() : goOnline())}
      className={`flex shrink-0 items-center justify-center font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
        wide
          ? "h-14 w-full gap-2 rounded-[18px] bg-action text-base text-on-action hover:bg-action-press focus-visible:outline-emerald-700"
          : `h-18 w-18 flex-col gap-1 rounded-full text-[12px] leading-4 shadow-lg shadow-ink/20 focus-visible:outline-emerald-700 ${
              online ? "bg-white text-lagoon-deep" : "bg-clay text-white hover:bg-clay-deep"
            }`
      } ${locating || busy ? "opacity-60" : ""}`}
    >
      <Icon name="power" className={wide ? "h-6 w-6" : "h-7 w-7"} />
      {status}
    </button>
  );
}
