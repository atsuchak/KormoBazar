"use client";

import { useEffect } from "react";
import { useWorker } from "@/components/worker/WorkerProvider";
import { ApiError, shareWorkerLocation } from "@/lib/api";
import { watchPoint, type GeoPoint } from "@/lib/location";

const SHARE_MS = 5_000;
const LOOK_AGAIN_MS = 60_000;

/**
 * Lets the customer see the worker coming, on every screen of the worker app, until the work starts.
 * shortcut: a browser stops this while the phone is locked, only a native app could go on.
 */
export function ShareLocation() {
  const { home, refresh } = useWorker();
  const current = home?.current;
  const id = current?.startPlace ? current.id : null;
  const upcoming = current?.status === "CONFIRMED" && !current.startPlace && !current.startedAt;

  // Sharing begins an hour before the work, without any news from the server.
  useEffect(() => {
    if (!upcoming) return;
    const timer = setInterval(refresh, LOOK_AGAIN_MS);
    return () => clearInterval(timer);
  }, [upcoming, refresh]);

  useEffect(() => {
    if (id === null) return;
    let last: GeoPoint | null = null;
    let sending = false;
    const send = () => {
      if (!last || sending) return;
      sending = true;
      shareWorkerLocation(id, last)
        // 409: started or cancelled in the meantime. Anything else is tried again with the next one.
        .catch((err) => err instanceof ApiError && err.status === 409 && refresh())
        .finally(() => {
          sending = false;
        });
    };
    const stop = watchPoint(
      (point) => {
        const first = !last;
        last = point;
        if (first) send();
      },
      () => undefined
    );
    // Also while standing still, so the customer knows that the worker is connected.
    const timer = setInterval(send, SHARE_MS);
    return () => {
      stop();
      clearInterval(timer);
    };
  }, [id, refresh]);

  return null;
}
