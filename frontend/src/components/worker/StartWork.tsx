"use client";

import { useEffect, useState } from "react";
import { PRIMARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { Icon } from "@/components/worker/icons";
import { workerContent } from "@/data/workerContent";
import type { StartPlace } from "@/lib/api";
import { formatDistance, formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";
import { metersBetween, watchPoint, type GeoPoint } from "@/lib/location";

/** Can only be pressed close to the place of work. The backend checks the distance again. */
export function StartWork({ place, busy, onStart }: { place: StartPlace; busy: boolean; onStart: (at: GeoPoint) => void }) {
  const [lang] = useLanguage();
  const { work: copy, common } = workerContent[lang];
  const [me, setMe] = useState<GeoPoint | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(
    () =>
      watchPoint(
        (point) => {
          setMe(point);
          setFailed(false);
        },
        // Phones lose the signal for a moment, so the last point stays.
        () => setFailed(true)
      ),
    [attempt]
  );

  const meters = me && metersBetween(me, place);
  const near = meters !== null && meters <= place.radiusMeters;
  // Rounded up, so it never shows the limit while still being outside of it.
  const left =
    meters === null
      ? ""
      : meters < 1000
        ? `${formatNumber(Math.ceil(meters / 10) * 10, lang)} ${copy.meters}`
        : formatDistance(meters / 1000, lang);

  return (
    <>
      <button
        type="button"
        disabled={busy || !near}
        onClick={() => me && onStart(me)}
        className={`${PRIMARY_BUTTON} mt-3 gap-2`}
      >
        <Icon name="play" className="h-5 w-5" />
        {copy.start}
      </button>
      <p role="status" className="mt-2 text-sm leading-5 text-ink-soft">
        {near
          ? copy.startNote
          : meters !== null
            ? copy.startFar(formatNumber(place.radiusMeters, lang), left)
            : failed
              ? copy.startNoLocation
              : copy.startLocating}
      </p>
      {me && <p className="mt-1 text-sm leading-5 text-ink-soft">{copy.shared}</p>}
      {failed && !me && (
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setAttempt(attempt + 1);
          }}
          className={`h-12 ${TEXT_LINK}`}
        >
          {common.retry}
        </button>
      )}
    </>
  );
}
