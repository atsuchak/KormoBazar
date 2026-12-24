"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/worker/icons";
import { useWorker } from "@/components/worker/WorkerProvider";
import { workerContent } from "@/data/workerContent";
import { ApiError, setWorkerPresence } from "@/lib/api";
import { useLanguage } from "@/lib/language";
import { getPoint } from "@/lib/location";

/** The raised middle button of the navigation. Color and text show the current state, a tap changes it. */
export function OnlineButton() {
  const [lang] = useLanguage();
  const copy = workerContent[lang].home;
  const router = useRouter();
  const { home, busy, run, setNotice } = useWorker();
  const [locating, setLocating] = useState(false);
  const online = home?.online ?? false;

  const status = locating ? copy.wait : online ? copy.statusOnline : copy.statusOffline;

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
      className="group flex h-16 w-full flex-col items-center justify-end gap-1 pb-2 text-[13px] font-semibold leading-4 text-ink outline-none md:h-auto md:py-2"
    >
      <span
        className={`-mt-9 flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 border-white text-white shadow-md transition-colors group-focus-visible:outline-2 group-focus-visible:outline-emerald-700 md:mt-0 ${
          online ? "bg-emerald-700 group-hover:bg-emerald-800" : "bg-orange-600 group-hover:bg-orange-700"
        } ${locating || busy ? "opacity-60" : ""}`}
      >
        <Icon name="power" className="h-7 w-7" />
      </span>
      {status}
    </button>
  );
}
