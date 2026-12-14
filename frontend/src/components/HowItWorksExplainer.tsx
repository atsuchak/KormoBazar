"use client";

import { useEffect, useState } from "react";
import type { Language, StepItem } from "@/data/landingContent";

interface HowItWorksExplainerProps {
  lang: Language;
  demoBadge: string;
  steps: StepItem[];
}

interface BoardRowCopy {
  tag: string;
  title: string;
  action: string;
}

const BOARD_ROWS: Record<Language, { header: string; pause: string; play: string; rows: BoardRowCopy[] }> = {
  bn: {
    header: "কর্মবাজার লাইভ বোর্ড",
    pause: "বিরতি",
    play: "চালান",
    rows: [
      { tag: "০১", title: "কাছের কাজ দেখুন ও আবেদন দিন", action: "Apply" },
      { tag: "০২", title: "কাজ অ্যাকসেপ্ট + ৫০% অ্যাডভান্স", action: "50% Lock" },
      { tag: "০৩", title: "কাজ শেষ + 'Work Done' ক্লিক", action: "Work Done" },
      { tag: "০৪", title: "অটোমেটিক অ্যাকাউন্টে পে-আউট", action: "Auto Paid" },
    ],
  },
  en: {
    header: "KormoBazar Smart Board",
    pause: "Pause",
    play: "Play",
    rows: [
      { tag: "01", title: "Browse nearby jobs & apply", action: "Apply" },
      { tag: "02", title: "Accepted + 50% escrow locked", action: "50% Lock" },
      { tag: "03", title: "Finish work & tap Work Done", action: "Work Done" },
      { tag: "04", title: "Remaining payout auto-released", action: "Auto Paid" },
    ],
  },
};

const ARM_ANGLES = [-36, -12, 15, 38];
const ROW_Y = [86, 132, 178, 224];

export function HowItWorksExplainer({
  lang,
  demoBadge,
  steps,
}: HowItWorksExplainerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const boardCopy = BOARD_ROWS[lang];

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % steps.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [isPlaying, steps.length]);

  const armAngle = ARM_ANGLES[activeIndex % ARM_ANGLES.length];

  return (
    <div className="mt-12 grid items-center gap-8 lg:grid-cols-12">
      {/* Left: Animated Character + Smart Board */}
      <div className="lg:col-span-7">
        <div className="overflow-hidden rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 via-white to-amber-50/40 p-4 shadow-sm sm:p-5">
          {/* Top Video-Style Bar */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-semibold text-emerald-800">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              {demoBadge}
            </span>

            <button
              type="button"
              onClick={() => setIsPlaying((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-300 hover:text-emerald-700"
            >
              {isPlaying ? (
                <>
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
                  </svg>
                  {boardCopy.pause}
                </>
              ) : (
                <>
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                  {boardCopy.play}
                </>
              )}
            </button>
          </div>

          {/* Animated SVG Scene */}
          <svg
            viewBox="0 0 540 326"
            className="h-auto w-full select-none"
            role="img"
            aria-label={boardCopy.header}
          >
            {/* Floor Shadows */}
            <ellipse cx="96" cy="306" rx="46" ry="7" fill="#D1FAE5" />
            <ellipse cx="348" cy="308" rx="135" ry="7" fill="#E2E8F0" opacity="0.65" />

            {/* Smart Board Stand */}
            <path d="M250 280L236 306M446 280L460 306" stroke="#334155" strokeWidth="6" strokeLinecap="round" />
            <rect x="224" y="303" width="24" height="5" rx="2.5" fill="#1E293B" />
            <rect x="448" y="303" width="24" height="5" rx="2.5" fill="#1E293B" />

            {/* Smart Board Frame */}
            <rect x="176" y="24" width="346" height="258" rx="15" fill="#0F172A" />
            <rect x="184" y="32" width="330" height="242" rx="10" fill="#FFFFFF" />

            {/* Board Top Bar */}
            <rect x="184" y="32" width="330" height="38" rx="10" fill="#ECFDF5" />
            <rect x="184" y="58" width="330" height="12" fill="#ECFDF5" />
            <circle cx="204" cy="51" r="4" fill="#10B981" />
            <circle cx="217" cy="51" r="4" fill="#FBBF24" />
            <circle cx="230" cy="51" r="4" fill="#CBD5E1" />
            <text
              x="246"
              y="55"
              fill="#065F46"
              fontSize="12"
              fontWeight="700"
            >
              {boardCopy.header}
            </text>

            {/* Board Process Rows */}
            {boardCopy.rows.map((row, idx) => {
              const y = ROW_Y[idx];
              const isActive = idx === activeIndex;
              return (
                <g
                  key={row.tag}
                  onClick={() => {
                    setActiveIndex(idx);
                    setIsPlaying(false);
                  }}
                  style={{ cursor: "pointer" }}
                >
                  <rect
                    x="198"
                    y={y}
                    width="302"
                    height="38"
                    rx="10"
                    fill={isActive ? "#ECFDF5" : "#F8FAFC"}
                    stroke={isActive ? "#10B981" : "#E2E8F0"}
                    strokeWidth={isActive ? "2" : "1"}
                  />
                  {/* Step Number Pill */}
                  <rect
                    x="206"
                    y={y + 8}
                    width="26"
                    height="22"
                    rx="6"
                    fill={isActive ? "#059669" : "#E2E8F0"}
                  />
                  <text
                    x="219"
                    y={y + 23}
                    textAnchor="middle"
                    fill={isActive ? "#FFFFFF" : "#475569"}
                    fontSize="11"
                    fontWeight="700"
                  >
                    {row.tag}
                  </text>

                  {/* Row Title */}
                  <text
                    x="241"
                    y={y + 23}
                    fill={isActive ? "#0F172A" : "#475569"}
                    fontSize="11.5"
                    fontWeight={isActive ? "700" : "500"}
                  >
                    {row.title}
                  </text>

                  {/* Action Chip */}
                  <rect
                    x="426"
                    y={y + 8}
                    width="66"
                    height="22"
                    rx="11"
                    fill={
                      isActive
                        ? idx === 1
                          ? "#F59E0B"
                          : "#059669"
                        : "#E2E8F0"
                    }
                  />
                  <text
                    x="459"
                    y={y + 22.5}
                    textAnchor="middle"
                    fill={isActive ? "#FFFFFF" : "#64748B"}
                    fontSize="10"
                    fontWeight="700"
                  >
                    {row.action}
                  </text>
                </g>
              );
            })}

            {/* Animated Character Explaining at the Smart Board */}
            <g className="animate-kb-bob">
              {/* Legs */}
              <path d="M80 232V296M104 232V296" stroke="#1E293B" strokeWidth="13" strokeLinecap="round" />
              <ellipse cx="83" cy="300" rx="10" ry="5" fill="#0F172A" />
              <ellipse cx="107" cy="300" rx="10" ry="5" fill="#0F172A" />

              {/* Left Relaxed Arm */}
              <path
                d="M72 170C58 186 58 210 68 224"
                stroke="#047857"
                strokeWidth="12"
                strokeLinecap="round"
                fill="none"
              />
              <circle cx="69" cy="226" r="6" fill="#E6AD82" />

              {/* Torso / Emerald Work Vest */}
              <rect x="66" y="156" width="54" height="80" rx="18" fill="#059669" />
              {/* Shirt Collar */}
              <path d="M82 156L93 172L104 156Z" fill="#ECFDF5" />
              {/* Amber Worker Badge */}
              <rect x="75" y="182" width="14" height="9" rx="2.5" fill="#FBBF24" />

              {/* Neck & Head */}
              <rect x="86" y="142" width="14" height="16" rx="6" fill="#E6AD82" />
              <circle cx="93" cy="122" r="22" fill="#E6AD82" />
              {/* Hair */}
              <path
                d="M71 119C71 103 82 95 94 95C107 95 116 105 115 119C110 110 100 108 92 108C83 108 75 112 71 119Z"
                fill="#1E293B"
              />
              {/* Blinking Eyes & Smile */}
              <g className="animate-kb-blink">
                <circle cx="88" cy="121" r="2.2" fill="#0F172A" />
                <circle cx="101" cy="121" r="2.2" fill="#0F172A" />
              </g>
              <path
                d="M89 131C92 134 98 134 101 131"
                stroke="#7C2D12"
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
              />

              {/* Animated Pointing Right Arm + Pointer Stick */}
              <g
                style={{
                  transform: `translate(108px, 168px) rotate(${armAngle}deg)`,
                  transition: "transform 0.65s cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              >
                <line x1="0" y1="0" x2="36" y2="0" stroke="#047857" strokeWidth="12" strokeLinecap="round" />
                <circle cx="40" cy="0" r="6" fill="#E6AD82" />
                <line x1="42" y1="0" x2="80" y2="0" stroke="#334155" strokeWidth="3.2" strokeLinecap="round" />
                <circle cx="82" cy="0" r="5" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="1.5" />
              </g>
            </g>
          </svg>

          {/* Progress Dots */}
          <div className="mt-2 flex items-center justify-center gap-2">
            {steps.map((s, idx) => (
              <button
                key={s.step}
                type="button"
                aria-label={`${s.step} ${s.title}`}
                onClick={() => {
                  setActiveIndex(idx);
                  setIsPlaying(false);
                }}
                className={`h-2 rounded-full transition-all ${
                  idx === activeIndex
                    ? "w-7 bg-emerald-600"
                    : "w-2 bg-emerald-200 hover:bg-emerald-300"
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Right: Synchronized Step Cards */}
      <div className="space-y-3 lg:col-span-5">
        {steps.map((s, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={s.step}
              type="button"
              onClick={() => {
                setActiveIndex(idx);
                setIsPlaying(false);
              }}
              className={`w-full rounded-2xl border p-4 text-left transition-all ${
                isActive
                  ? "border-emerald-300 bg-white shadow-md shadow-emerald-950/5"
                  : "border-emerald-100 bg-white/75 hover:border-emerald-200 hover:bg-white"
              }`}
            >
              <div className="flex items-start gap-3.5">
                <span
                  className={`mt-0.5 inline-flex h-7 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold transition-colors ${
                    isActive
                      ? "bg-emerald-600 text-white"
                      : "bg-emerald-100/80 text-emerald-800"
                  }`}
                >
                  {s.step}
                </span>
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {s.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    {s.description}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
