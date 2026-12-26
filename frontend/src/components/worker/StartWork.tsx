"use client";

import { useEffect, useState, type ReactNode } from "react";
import { PRIMARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { TapeBar } from "@/components/Tape";
import { DockPanel } from "@/components/worker/Dock";
import { Icon } from "@/components/worker/icons";
import { workerContent } from "@/data/workerContent";
import type { StartPlace } from "@/lib/api";
import { formatDistance, formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";
import { metersBetween, watchPoint, type GeoPoint } from "@/lib/location";

/** The tape is full from here on, further away the number says enough. */
const TAPE_METERS = 1000;

interface StartWorkProps {
  place: StartPlace;
  busy: boolean;
  onStart: (at: GeoPoint) => void;
  /** An error, next to the button. */
  children?: ReactNode;
}

/** The way that is left on a tape, with the button in the dock. It can only be pressed close to the place of work. The backend checks the distance again. */
export function StartWork({ place, busy, onStart, children }: StartWorkProps) {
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
  const far = (value: number) =>
    value < 1000 ? `${formatNumber(Math.ceil(value / 10) * 10, lang)} ${copy.meters}` : formatDistance(value / 1000, lang);
  const missing = failed ? copy.startNoLocation : copy.startLocating;
  const retry = (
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
  );

  return (
    <>
      <div className="on-lagoon rounded-[28px] rounded-tr-[64px] p-5">
        {meters === null ? (
          <p role="status" className="pr-10 text-lg leading-7">
            {missing}
          </p>
        ) : (
          <>
            <p role="status" className="pr-10">
              {!near && <span className="block text-base leading-6 text-ink-soft">{copy.startLeft}</span>}
              <span className="block text-[34px] font-semibold leading-[1.25] tabular-nums">
                {near ? copy.startHere : far(meters - place.radiusMeters)}
              </span>
            </p>
            {!near && <TapeBar share={(meters - place.radiusMeters) / TAPE_METERS} />}
            <p className="mt-3 text-sm leading-5 text-ink-soft">{near ? copy.startNote : copy.shared}</p>
          </>
        )}
        {failed && !me && retry}
      </div>
      <DockPanel>
        <button
          type="button"
          disabled={busy || !near}
          onClick={() => me && onStart(me)}
          className={`${PRIMARY_BUTTON} mt-3 gap-2`}
        >
          <Icon name="play" className="h-5 w-5" />
          {copy.start}
        </button>
        {children}
      </DockPanel>
    </>
  );
}
