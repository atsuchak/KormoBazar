"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

/** Part of the free screen that the map takes, the page keeps the rest. */
const MAP_PART = 0.75;
/** Height of the bottom navigation on phones. */
const PHONE_NAV = 73;
const SHEET_CORNER = 28;
/** From here on there is a sidebar instead of the bottom navigation. */
const WIDE = "(min-width: 64rem)";
/** Same as duration-400 below. */
const SLIDE_MS = 400;
/** Less than this is a tap on the bar, not a drag. */
const TAP_PX = 6;

interface Frame {
  /** Kept while the map is open, so news in the hidden banner cannot move the page. */
  banner: number;
  shift: number;
  left: number;
  width: number;
  corner: number;
}

interface MapSheetProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  /** Say what the bar does. */
  openLabel: string;
  closeLabel: string;
  banner: ReactNode;
  /** Only rendered while it can be seen. */
  map: () => ReactNode;
  children: ReactNode;
}

/** A banner with the page as a sheet below it. Pulling its bar down shows a map, pulling it up hides the map again. */
export function MapSheet({ open, onOpen, onClose, openLabel, closeLabel, banner, map, children }: MapSheetProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLButtonElement>(null);
  const [frame, setFrame] = useState<Frame | null>(null);
  // The map stays until the sheet has covered it again.
  const [leaving, setLeaving] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  const [pulled, setPulled] = useState<number | null>(null);
  const drag = useRef({ from: 0, moved: false });

  if (wasOpen !== open) {
    setWasOpen(open);
    setLeaving(!open);
    setPulled(null);
  }

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(false), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  const measure = useCallback(() => {
    const section = sectionRef.current;
    const page = section?.closest("main")?.parentElement;
    if (!section || !page || !sheetRef.current || !bannerRef.current) return;
    const phone = !matchMedia(WIDE).matches;
    const { left, top } = section.getBoundingClientRect();
    const sidebar = parseFloat(getComputedStyle(page).paddingLeft);
    const room = window.innerHeight - (top + window.scrollY) - (phone ? PHONE_NAV : 0);
    setFrame({
      banner: bannerRef.current.offsetHeight,
      shift: Math.max(0, Math.round(room * MAP_PART - sheetRef.current.offsetTop)),
      left: sidebar - left,
      width: page.clientWidth - sidebar,
      corner: phone ? SHEET_CORNER : 0,
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    measure();
    barRef.current?.focus({ preventScroll: true });
    window.addEventListener("resize", measure);
    // On phones the sheet would scroll away together with the map.
    if (!matchMedia(WIDE).matches) document.documentElement.style.overflow = "hidden";
    return () => {
      window.removeEventListener("resize", measure);
      document.documentElement.style.overflow = "";
    };
  }, [open, measure]);

  const start = (e: PointerEvent) => {
    drag.current = { from: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (!open) measure();
  };
  const move = (e: PointerEvent) => {
    if (!frame || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    if (!drag.current.moved) {
      if (Math.abs(e.clientY - drag.current.from) <= TAP_PX) return;
      drag.current.moved = true;
      // The map belongs at the top of the page. The sheet stays under the finger.
      drag.current.from += window.scrollY;
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    const by = e.clientY - drag.current.from;
    setPulled(open ? Math.min(0, Math.max(-frame.shift, by)) : Math.max(0, Math.min(frame.shift, by)));
  };
  const toggle = open ? onClose : onOpen;
  const letGo = () => {
    if (pulled !== null && !open) setLeaving(true);
    setPulled(null);
  };
  const end = () => {
    if (pulled !== null && frame && Math.abs(pulled) > frame.shift / 4) toggle();
    else letGo();
  };

  const shift = frame ? (open ? frame.shift : 0) + (pulled ?? 0) : 0;
  const mapShown = open || leaving || pulled !== null;
  return (
    <section ref={sectionRef} className="relative isolate -mt-5 lg:-mt-8">
      <div ref={bannerRef} inert={open} style={open && frame ? { height: frame.banner } : undefined}>
        {banner}
      </div>
      {mapShown && frame && (
        <div
          inert={!open}
          className={`absolute top-0 z-10 overflow-hidden bg-lagoon-tint transition-opacity duration-400 motion-reduce:transition-none starting:opacity-0 [&_.leaflet-bottom]:bottom-(--corner)! ${
            leaving ? "opacity-0" : ""
          }`}
          style={{
            left: frame.left,
            width: frame.width,
            height: frame.banner + frame.shift,
            ["--corner" as string]: `${frame.corner}px`,
          }}
        >
          {map()}
        </div>
      )}
      <div
        ref={sheetRef}
        className={`relative z-20 -mx-4 -mt-7 min-h-[60dvh] rounded-t-[28px] bg-canvas px-4 pt-9 sm:-mx-8 sm:px-8 lg:mt-0 lg:rounded-none lg:pt-8 ${
          pulled === null ? "transition-transform duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none" : ""
        }`}
        style={shift ? { transform: `translateY(${shift}px)` } : undefined}
      >
        <button
          ref={barRef}
          type="button"
          aria-expanded={open}
          aria-label={open ? closeLabel : openLabel}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={letGo}
          // A drag ends with a click too. Clicks from the keyboard have no detail.
          onClick={(e) => (e.detail === 0 || !drag.current.moved) && toggle()}
          className="group absolute inset-x-0 top-0 flex h-9 cursor-grab touch-none items-center justify-center outline-none active:cursor-grabbing lg:h-8"
        >
          <span className="h-1.5 w-14 rounded-full bg-ink/30 transition-colors group-hover:bg-ink/50 group-focus-visible:outline-2 group-focus-visible:outline-offset-4 group-focus-visible:outline-emerald-700" />
        </button>
        {children}
      </div>
    </section>
  );
}
