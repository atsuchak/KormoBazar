"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Icon } from "@/components/worker/icons";
import { machineContent } from "@/data/machineContent";
import { useLanguage } from "@/lib/language";

const MAX_ZOOM = 5;
const STEP = 1.6;
const DOUBLE_TAP_ZOOM = 2.5;
const PAN_PX = 60;
const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [PAN_PX, 0],
  ArrowRight: [-PAN_PX, 0],
  ArrowUp: [0, PAN_PX],
  ArrowDown: [0, -PAN_PX],
};
const TOOL =
  "flex h-13 w-13 items-center justify-center rounded-xl bg-black/70 text-white transition-colors hover:bg-black focus-visible:outline-2 focus-visible:outline-white disabled:opacity-40";

interface Point {
  x: number;
  y: number;
}

interface PhotoButtonProps {
  /** Without a photo only the children are shown. */
  src?: string | null;
  alt: string;
  className?: string;
  children: ReactNode;
}

/** Makes a photo open on the full screen when it is pressed. */
export function PhotoButton({ src, alt, className = "", children }: PhotoButtonProps) {
  const [lang] = useLanguage();
  const [open, setOpen] = useState(false);
  if (!src) return children;
  return (
    <>
      <button
        type="button"
        aria-label={`${machineContent[lang].viewer.open}: ${alt}`}
        onClick={() => setOpen(true)}
        className={`cursor-zoom-in focus-visible:outline-2 focus-visible:outline-emerald-700 ${className}`}
      >
        {children}
      </button>
      {open && <PhotoViewer src={src} alt={alt} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Zooms with two fingers, a double tap, the wheel or the buttons. A zoomed photo moves with the finger. */
function PhotoViewer({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const [lang] = useLanguage();
  const copy = machineContent[lang].viewer;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pointers = useRef(new Map<number, Point>());
  // The offset is measured from the middle of the screen.
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });

  /** Zooms around `at`, which stays under the finger, and then moves by `by`. */
  const change = useCallback((factor: number, at?: Point, by: Point = { x: 0, y: 0 }) => {
    const { innerWidth: width, innerHeight: height } = window;
    const centerX = at ? at.x - width / 2 : 0;
    const centerY = at ? at.y - height / 2 : 0;
    setView((old) => {
      const scale = Math.min(MAX_ZOOM, Math.max(1, old.scale * factor));
      const grow = scale / old.scale;
      const keepInside = (offset: number, size: number) => {
        const most = ((scale - 1) * size) / 2;
        return Math.min(most, Math.max(-most, offset));
      };
      return {
        scale,
        x: keepInside(centerX - (centerX - old.x) * grow + by.x, width),
        y: keepInside(centerY - (centerY - old.y) * grow + by.y, height),
      };
    });
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    // React listens passively, which would let the page behind scroll.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      change(Math.exp(-e.deltaY / 400), { x: e.clientX, y: e.clientY });
    };
    dialog.addEventListener("wheel", onWheel, { passive: false });
    return () => dialog.removeEventListener("wheel", onWheel);
  }, [change]);

  const move = (e: PointerEvent) => {
    const old = pointers.current.get(e.pointerId);
    if (!old) return;
    const now = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, now);
    const by = { x: now.x - old.x, y: now.y - old.y };
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    if (!other) {
      change(1, undefined, by);
      return;
    }
    const distance = (point: Point) => Math.max(1, Math.hypot(point.x - other.x, point.y - other.y));
    const middle = { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 };
    change(distance(now) / distance(old), middle, { x: by.x / 2, y: by.y / 2 });
  };
  const lift = (e: PointerEvent) => pointers.current.delete(e.pointerId);

  return (
    <dialog
      ref={dialogRef}
      aria-label={alt}
      onClose={onClose}
      onKeyDown={(e) => KEYS[e.key] && change(1, undefined, { x: KEYS[e.key][0], y: KEYS[e.key][1] })}
      className="m-0 h-full max-h-none w-full max-w-none overflow-hidden bg-black text-white"
    >
      <div
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={move}
        onPointerUp={lift}
        onPointerCancel={lift}
        onDoubleClick={(e) => change(view.scale > 1 ? 1 / MAX_ZOOM : DOUBLE_TAP_ZOOM, { x: e.clientX, y: e.clientY })}
        className={`h-full w-full touch-none select-none ${view.scale > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- served by the backend, or a blob */}
        <img
          src={src}
          alt={alt}
          draggable={false}
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
          className="h-full w-full object-contain"
        />
      </div>
      <button
        type="button"
        aria-label={copy.close}
        onClick={() => dialogRef.current?.close()}
        className={`${TOOL} absolute right-3 top-[calc(0.75rem+env(safe-area-inset-top))]`}
      >
        <Icon name="close" className="h-7 w-7" />
      </button>
      <div className="absolute inset-x-0 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] mx-auto flex w-fit gap-3">
        <button type="button" aria-label={copy.smaller} disabled={view.scale === 1} onClick={() => change(1 / STEP)} className={TOOL}>
          <Icon name="minus" />
        </button>
        <button type="button" aria-label={copy.larger} disabled={view.scale === MAX_ZOOM} onClick={() => change(STEP)} className={TOOL}>
          <Icon name="plus" />
        </button>
      </div>
    </dialog>
  );
}
