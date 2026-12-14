import { useId } from "react";

interface BrandIconProps {
  className?: string;
}

/** Custom KormoBazar emblem combining a home roof arch and precision work gear. */
export function BrandIcon({ className = "h-9 w-9" }: BrandIconProps) {
  const gradientId = useId();

  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="4"
          y1="2"
          x2="32"
          y2="34"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="9" fill={`url(#${gradientId})`} />
      <path
        d="M7.5 16.9L18 7.9L28.5 16.9"
        stroke="#FFFFFF"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M16.68 17.47L16.72 15.11H19.28L19.32 17.47L21.61 18.79L23.67 17.64L24.95 19.87L22.93 21.08V23.72L24.95 24.93L23.67 27.16L21.61 26.01L19.32 27.33L19.28 29.69H16.72L16.68 27.33L14.39 26.01L12.33 27.16L11.05 24.93L13.07 23.72V21.08L11.05 19.87L12.33 17.64L14.39 18.79Z M18 20.15A2.25 2.25 0 1 0 18 24.65A2.25 2.25 0 1 0 18 20.15Z"
        fill="#FBBF24"
      />
    </svg>
  );
}

interface BrandLogoProps {
  size?: "sm" | "md";
  className?: string;
}

/** Shared KormoBazar lockup with icon on the left and fixed English wordmark. */
export function BrandLogo({ size = "md", className = "" }: BrandLogoProps) {
  const iconClass = size === "sm" ? "h-8 w-8 shrink-0" : "h-9 w-9 shrink-0";
  const textClass =
    size === "sm"
      ? "text-[16px] font-bold tracking-tight"
      : "text-lg font-bold tracking-tight";

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`.trim()}>
      <BrandIcon className={iconClass} />
      <span className={`font-english-mode text-slate-900 ${textClass}`}>
        Kormo<span className="text-emerald-600">Bazar</span>
      </span>
    </span>
  );
}
