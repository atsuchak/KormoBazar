"use client";

import { useEffect, useRef, useState } from "react";
import { FormError } from "@/components/auth/Field";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { CARD, type RoleProps } from "@/components/machines/MachineParts";
import { PhotoButton } from "@/components/machines/PhotoViewer";
import { DockPanel } from "@/components/worker/Dock";
import { Icon } from "@/components/worker/icons";
import { handoverContent } from "@/data/handoverContent";
import { fetchRentalPhoto } from "@/lib/api";
import { frameToPhoto } from "@/lib/image";
import { useLanguage } from "@/lib/language";

interface CameraPhotosProps extends RoleProps {
  title: string;
  note: string;
  submitLabel: string;
  busy: boolean;
  onSubmit: (photos: string[]) => void;
}

/** Takes the photos of a machine with the live camera. There is no way to choose a file, the photos are evidence. */
export function CameraPhotos({ worker, title, note, submitLabel, busy, onSubmit }: CameraPhotosProps) {
  const [lang] = useLanguage();
  const copy = handoverContent[lang];
  const video = useRef<HTMLVideoElement>(null);
  const [photos, setPhotos] = useState<(string | null)[]>(() => copy.sides.map(() => null));
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<"denied" | "noCamera" | null>(null);
  const next = photos.indexOf(null);
  const done = next === -1;
  const live = open && !done;

  useEffect(() => {
    if (!live) return;
    // The button can be far away from the picture.
    video.current?.scrollIntoView({ block: "center" });
    let stream: MediaStream | null = null;
    let closed = false;
    const start = async () => {
      try {
        // Browsers hide the camera on pages without HTTPS.
        if (!navigator.mediaDevices) throw new Error("No camera");
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 960 } },
        });
        if (closed || !video.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        video.current.srcObject = stream;
        await video.current.play();
      } catch (err) {
        if (closed) return;
        setError(err instanceof DOMException && err.name === "NotAllowedError" ? "denied" : "noCamera");
        setOpen(false);
      }
    };
    void start();
    return () => {
      closed = true;
      stream?.getTracks().forEach((track) => track.stop());
      setReady(false);
    };
  }, [live]);

  const take = () => {
    if (!video.current) return;
    const photo = frameToPhoto(video.current);
    setPhotos((prev) => prev.map((old, i) => (i === next ? photo : old)));
  };

  const shoot = (
    <button type="button" disabled={!ready} onClick={take} className={`${PRIMARY_BUTTON} mt-3 gap-2`}>
      <Icon name="camera" className="h-5 w-5" />
      {copy.shoot}
    </button>
  );
  const openCamera = (
    <button
      type="button"
      onClick={() => {
        setError(null);
        setOpen(true);
      }}
      className={`${PRIMARY_BUTTON} gap-2`}
    >
      <Icon name="camera" className="h-5 w-5" />
      {copy.open}
    </button>
  );
  const submit = (
    <button
      type="button"
      disabled={!done || busy}
      onClick={() => onSubmit(photos.filter((photo) => photo !== null))}
      className={`${done ? PRIMARY_BUTTON : SECONDARY_BUTTON} disabled:cursor-not-allowed disabled:opacity-50`}
    >
      {busy ? copy.sending : submitLabel}
    </button>
  );

  const section = (
    <section className={`${CARD} p-5`}>
      <h2 className="text-lg font-semibold leading-7">{title}</h2>
      <p className="text-base leading-6 text-ink-soft">{note}</p>

      {live && (
        <div className="mt-4">
          <p aria-live="polite" className="mb-2 text-base font-medium leading-6">
            {copy.take(copy.sides[next])}
          </p>
          <video
            ref={video}
            muted
            playsInline
            onLoadedData={() => setReady(true)}
            className="aspect-4/3 w-full rounded-xl bg-ink object-contain"
          />
          {!worker && shoot}
        </div>
      )}

      <ul className="mt-4 grid grid-cols-4 gap-2">
        {copy.sides.map((side, i) => {
          const photo = photos[i];
          return (
            <li key={side} className="text-center">
              {photo ? (
                <button
                  type="button"
                  disabled={busy}
                  aria-label={copy.retake(side)}
                  onClick={() => {
                    setPhotos((prev) => prev.map((old, at) => (at === i ? null : old)));
                    setOpen(true);
                  }}
                  className="block w-full rounded-xl focus-visible:outline-2 focus-visible:outline-emerald-700"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- a picture that only exists in this tab */}
                  <img src={photo} alt="" className="aspect-square w-full rounded-xl object-cover" />
                </button>
              ) : (
                <span className={`flex aspect-square w-full items-center justify-center rounded-xl border border-dashed ${
                    live && i === next ? "border-emerald-700 bg-emerald-100 text-emerald-800" : "border-ink/25 text-ink-soft"
                  }`}>
                  <Icon name="camera" className="h-6 w-6" />
                </span>
              )}
              <span className="mt-1 block text-sm leading-5 text-ink-soft">{side}</span>
            </li>
          );
        })}
      </ul>
      {photos.some(Boolean) && <p className="mt-2 text-sm leading-5 text-ink-soft">{copy.retakeHint}</p>}

      <FormError message={error && copy[error]} />
      {!worker && (
        <div className="mt-4 flex flex-col gap-3">
          {!live && !done && openCamera}
          {submit}
        </div>
      )}
    </section>
  );
  if (!worker) return section;
  // The dock always holds the one thing to press now.
  return (
    <>
      {section}
      <DockPanel>{live ? shoot : done ? submit : openCamera}</DockPanel>
    </>
  );
}

/** Photos that were sent. They need the login, so a plain image address cannot show them. */
export function RentalPhotos({ rentalId, title, ids }: { rentalId: number; title: string; ids: string[] }) {
  const [lang] = useLanguage();
  const copy = handoverContent[lang];
  const [urls, setUrls] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const key = ids.join();

  useEffect(() => {
    if (!key) return;
    let closed = false;
    let made: string[] = [];
    Promise.all(key.split(",").map((id) => fetchRentalPhoto(rentalId, id))).then(
      (blobs) => {
        if (closed) return;
        made = blobs.map((blob) => URL.createObjectURL(blob));
        setUrls(made);
        setFailed(false);
      },
      () => !closed && setFailed(true)
    );
    return () => {
      closed = true;
      made.forEach((url) => URL.revokeObjectURL(url));
      setUrls(null);
    };
  }, [rentalId, key]);

  if (!key) return null;
  return (
    <section>
      <h2 className="text-lg font-semibold leading-7">{title}</h2>
      {failed && <p className="text-base text-ink-soft">{copy.photosFailed}</p>}
      <ul className="mt-2 grid grid-cols-4 gap-2">
        {urls?.map((url, i) => (
          <li key={url}>
            <PhotoButton src={url} alt={`${title}, ${copy.sides[i] ?? ""}`} className="block w-full overflow-hidden rounded-xl">
              {/* eslint-disable-next-line @next/next/no-img-element -- a blob, the image optimizer cannot read it */}
              <img src={url} alt={copy.sides[i] ?? ""} className="aspect-square w-full object-cover" />
            </PhotoButton>
          </li>
        ))}
      </ul>
    </section>
  );
}
