"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

export interface HeroSlide {
  src: string;
  alt: string;
}

interface HeroCarouselProps {
  slides: HeroSlide[];
  intervalMs?: number;
}

interface CarouselState {
  active: number;
  prev: number | null;
  tick: number;
}

export function HeroCarousel({ slides, intervalMs = 2800 }: HeroCarouselProps) {
  const [state, setState] = useState<CarouselState>({
    active: 0,
    prev: null,
    tick: 0,
  });

  useEffect(() => {
    if (slides.length <= 1) return;

    const timer = setInterval(() => {
      setState((current) => ({
        active: (current.active + 1) % slides.length,
        prev: current.active,
        tick: current.tick + 1,
      }));
    }, intervalMs);

    return () => clearInterval(timer);
  }, [slides.length, intervalMs]);

  const goToSlide = (targetIndex: number) => {
    setState((current) => {
      if (targetIndex === current.active) return current;
      return {
        active: targetIndex,
        prev: current.active,
        tick: current.tick + 1,
      };
    });
  };

  return (
    <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-white p-2 shadow-sm">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-white">
        {state.prev !== null && (
          <div
            key={`prev-${state.prev}-${state.tick}`}
            className="animate-slide-out-ltr absolute inset-0"
          >
            <Image
              src={slides[state.prev].src}
              alt={slides[state.prev].alt}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
        )}

        <div
          key={`active-${state.active}-${state.tick}`}
          className={`absolute inset-0 ${
            state.prev !== null ? "animate-slide-in-ltr" : ""
          }`}
        >
          <Image
            src={slides[state.active].src}
            alt={slides[state.active].alt}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
          />
        </div>
      </div>

      {slides.length > 1 && (
        <div className="mt-2.5 flex items-center justify-center gap-1.5 pb-1">
          {slides.map((slide, idx) => (
            <button
              key={slide.src}
              type="button"
              onClick={() => goToSlide(idx)}
              aria-label={`Slide ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx === state.active
                  ? "w-6 bg-emerald-600"
                  : "w-2 bg-emerald-200 hover:bg-emerald-300"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
