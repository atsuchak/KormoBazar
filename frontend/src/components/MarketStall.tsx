"use client";

import { useId, useState, type CSSProperties } from "react";
import type { AuthCopy } from "@/data/authContent";

interface MarketStallProps {
  copy: AuthCopy["stall"];
  className?: string;
  /** Lets sky, trees and road run past the box. The parent section has to clip them. */
  wide?: boolean;
}

const AWNING_COLORS = ["#fbbf24", "#ffffff"];
const BRICK_ROWS = [3, 2, 3, 2];
const BRICKS = BRICK_ROWS.flatMap((count, row) =>
  Array.from({ length: count }, (_, i) => ({ x: 78 + i * 46 + (row % 2) * 23, y: 297 - row * 21 }))
);
const FLAG_COLORS = ["#c2573f", "#fbbf24", "#007a55"];

const vars = (values: Record<string, string | number>) => values as CSSProperties;

/** Animated KormoBazar stall. The work inside changes trade by trade. */
export function MarketStall({ copy, className = "", wide = false }: MarketStallProps) {
  const [paused, setPaused] = useState(false);
  // Unique per stall: the home page renders one for phones and one for desktop.
  const id = useId();

  return (
    <div className={`relative ${wide ? "" : "overflow-hidden"} ${paused ? "stall-paused" : ""} ${className}`}>
      <svg
        viewBox="0 0 360 440"
        preserveAspectRatio={wide ? "xMidYMax meet" : "xMidYMid slice"}
        role="img"
        aria-label={copy.alt}
        className={`absolute inset-0 h-full w-full ${wide ? "overflow-visible" : ""}`}
      >
        <defs>
          <clipPath id={`${id}-room`}>
            <rect x="56" y="160" width="248" height="158" />
          </clipPath>
          <clipPath id={`${id}-bucket`}>
            <path d="M150 268H222L214 318H158Z" />
          </clipPath>
        </defs>

        {/* Sky, village tree line and ground */}
        <rect x="-3000" y="-400" width="6360" height="1040" fill="#cfe8d6" />
        <path
          d="M-3000 312C-2000 290-1500 316-1000 304C-800 298-700 312-560 308C-440 300-380 286-300 296C-220 306-160 286-90 268V360H-3000Z M450 268C520 286 580 306 660 296C740 286 800 300 1000 306C1500 316 2000 290 3360 312V360H450Z"
          fill="#a9d2b2"
        />
        <path
          d="M-100 270C-70 220-30 214-6 232C10 190 60 186 78 220C110 180 250 180 284 220C300 184 350 188 366 230C390 212 430 222 460 270V360H-100Z"
          fill="#a9d2b2"
        />
        <rect x="-3000" y="340" width="6360" height="300" fill="#e6d3ae" />
        <path d="M-3000 392H3360" stroke="#d8c196" strokeWidth="3" strokeDasharray="26 18" />

        {/* Bunting */}
        {wide && <path d="M-20 24V344M380 24V344" stroke="#b98d54" strokeWidth="5" strokeLinecap="round" />}
        <path d="M-20 34Q180 92 380 34" fill="none" stroke="#4b5e52" strokeWidth="1.5" />
        {Array.from({ length: 11 }, (_, i) => {
          const x = 6 + i * 34;
          const y = 63 - ((x - 180) / 200) ** 2 * 29;
          return (
            <path
              key={x}
              className="stall-sway"
              style={{ animationDelay: `${i * -0.37}s` }}
              d={`M${x - 9} ${y}H${x + 9}L${x} ${y + 20}Z`}
              fill={FLAG_COLORS[i % 3]}
            />
          );
        })}

        {/* Stall: posts, back wall, name board */}
        <path d="M94 100V140M266 100V140" stroke="#8a6a3f" strokeWidth="6" />
        <rect x="48" y="160" width="264" height="204" fill="#8a6a3f" />
        <rect x="56" y="160" width="248" height="158" fill="#fbf3e0" />

        <g clipPath={`url(#${id}-room)`}>
          <g className="stall-scene" style={vars({ "--d": "0s" })}>
            {BRICKS.map((brick, i) => (
              <g key={i} className="stall-brick" style={vars({ "--i": i })}>
                <rect x={brick.x} y={brick.y} width="44" height="21" fill="#e8dcc4" />
                <rect x={brick.x} y={brick.y} width="44" height="19" rx="2" fill="#c2573f" />
                <rect x={brick.x} y={brick.y + 13} width="44" height="6" rx="2" fill="#a84732" />
              </g>
            ))}
            <g transform="translate(262 312)">
              <g className="stall-trowel">
                <path d="M0 0L-24-50Q0-60 24-50Z" fill="#9fb0a8" />
                <path d="M0 0L0-55Q14-55 24-50Z" fill="#84978e" />
                <path d="M0-54V-68" stroke="#5c6d64" strokeWidth="6" />
                <rect x="-7" y="-100" width="14" height="34" rx="7" fill="#d99a3d" />
              </g>
            </g>
          </g>

          <g className="stall-scene" style={vars({ "--d": "3.5s" })}>
            <circle className="stall-light" cx="180" cy="256" r="88" fill="#fde9a8" />
            <path d="M180 160V218" stroke="#15261c" strokeWidth="3" />
            <rect x="169" y="214" width="22" height="18" rx="3" fill="#4b5e52" />
            <path d="M171 232C171 242 152 246 152 268A28 28 0 0 0 208 268C208 246 189 242 189 232Z" fill="#dfe8e2" />
            <path
              className="stall-light"
              d="M171 232C171 242 152 246 152 268A28 28 0 0 0 208 268C208 246 189 242 189 232Z"
              fill="#fbbf24"
            />
            <path d="M172 274L176 260L180 270L184 260L188 274" fill="none" stroke="#8a5a12" strokeWidth="2" />
            {/* Multimeter */}
            <rect x="76" y="238" width="46" height="74" rx="7" fill="#d99a3d" />
            <rect x="82" y="245" width="34" height="20" rx="3" fill="#26382d" />
            <text className="stall-light" x="99" y="260" textAnchor="middle" fontSize="13" fontWeight="600" fill="#a7f3d0">
              220
            </text>
            <circle cx="99" cy="288" r="12" fill="#26382d" />
            <path d="M99 288L106 281" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
            {/* Switchboard */}
            <path d="M262 160V236" stroke="#4b5e52" strokeWidth="2.5" />
            <rect x="240" y="236" width="44" height="54" rx="5" fill="#ffffff" stroke="#c9d4cd" strokeWidth="2" />
            <rect x="248" y="246" width="12" height="20" rx="2" fill="#c9d4cd" />
            <rect x="264" y="246" width="12" height="20" rx="2" fill="#c9d4cd" />
            <rect className="stall-light" x="264" y="246" width="12" height="20" rx="2" fill="#007a55" />
            <path d="M256 276v6M268 276v6" stroke="#4b5e52" strokeWidth="3" strokeLinecap="round" />
          </g>

          <g className="stall-scene" style={vars({ "--d": "7s" })}>
            <path d="M56 212H176Q190 212 190 226V240" fill="none" stroke="#84978e" strokeWidth="16" />
            <path d="M56 208H176" stroke="#b4c2bb" strokeWidth="4" />
            <rect x="178" y="238" width="24" height="8" rx="2" fill="#5c6d64" />
            <path d="M150 204V192M134 189H166" stroke="#c2573f" strokeWidth="7" strokeLinecap="round" />
            <path className="stall-drop" d="M190 246C195 254 197 257 197 260A7 7 0 0 1 183 260C183 257 185 254 190 246Z" fill="#4aa3c4" />
            <path d="M150 268H222L214 318H158Z" fill="#e3ecef" />
            <g clipPath={`url(#${id}-bucket)`}>
              <rect className="stall-water" x="146" y="276" width="80" height="42" fill="#4aa3c4" />
            </g>
            <path d="M150 268H222L214 318H158Z" fill="none" stroke="#5c6d64" strokeWidth="4" strokeLinejoin="round" />
            <path
              transform="translate(232 246) scale(2.7)"
              d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z"
              fill="#c2573f"
            />
          </g>

          <g className="stall-scene" style={vars({ "--d": "10.5s" })}>
            <rect x="80" y="200" width="144" height="110" fill="#ffffff" stroke="#e0d3b6" strokeWidth="2" />
            {[0, 1, 2].map((i) => (
              <rect
                key={i}
                className="stall-paint"
                style={{ ...vars({ "--i": i }), transformOrigin: i === 1 ? "bottom" : "top" }}
                x={80 + i * 48}
                y="200"
                width="48"
                height="110"
                fill="#4fae83"
              />
            ))}
            <g className="stall-roller">
              <path d="M128 209H134V232H104V246" fill="none" stroke="#5c6d64" strokeWidth="4" />
              <rect x="80" y="200" width="48" height="18" rx="6" fill="#2f8f66" />
              <rect x="98" y="244" width="12" height="40" rx="6" fill="#d99a3d" />
            </g>
            <path d="M246 272H296L291 318H251Z" fill="#b4c2bb" />
            <ellipse cx="271" cy="272" rx="25" ry="7" fill="#4fae83" />
            <path d="M247 272C250 240 292 240 295 272" fill="none" stroke="#5c6d64" strokeWidth="2.5" />
          </g>
        </g>

        {/* Counter with the trade name */}
        <rect x="40" y="318" width="280" height="46" rx="4" fill="#006045" />
        <rect x="40" y="318" width="280" height="6" rx="3" fill="#00805c" />
        <g>
          {[copy.mason, copy.electrician, copy.plumber, copy.painter].map((name, i) => (
            <g key={name} className="stall-scene" style={vars({ "--d": `${i * 3.5}s` })}>
              <text x="180" y="348" textAnchor="middle" fontSize="20" fontWeight="600" fill="#ffffff">
                {name}
              </text>
            </g>
          ))}
        </g>

        {/* Awning and name board */}
        <rect x="40" y="182" width="280" height="8" fill="#15261c" opacity="0.08" />
        {Array.from({ length: 8 }, (_, i) => {
          const top = 58 + i * 30.5;
          const bottom = 36 + i * 36;
          return (
            <g key={i} fill={AWNING_COLORS[i % 2]}>
              <path d={`M${top} 134H${top + 30.5}L${bottom + 36} 173H${bottom}Z`} />
              <path
                className="stall-sway"
                style={{ animationDelay: `${i * -0.3}s` }}
                d={`M${bottom} 171.5H${bottom + 36}A18 18 0 0 1 ${bottom} 171.5Z`}
              />
            </g>
          );
        })}
        <rect x="78" y="84" width="204" height="46" rx="6" fill="#006045" stroke="#fbbf24" strokeWidth="3" />
        <text
          x="180"
          y="116"
          textAnchor="middle"
          fontSize="26"
          fontWeight="700"
          fill="#ffffff"
          style={{ fontFamily: "var(--font-bangla-stack)" }}
        >
          কর্মবাজার
        </text>
      </svg>

      <button
        type="button"
        onClick={() => setPaused((prev) => !prev)}
        aria-label={paused ? copy.play : copy.pause}
        className="absolute bottom-0 right-0 flex h-11 w-11 items-center justify-center text-ink/60 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-emerald-700 motion-reduce:hidden"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
          <path d={paused ? "M8 5l11 7-11 7z" : "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"} />
        </svg>
      </button>
    </div>
  );
}
