/** KormoBazar mark: a K made of two parts held by a dovetail joint. Keep app/icon.svg and app/favicon.ico in step. */
export function BrandIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={className}>
      <path fill="var(--logo-stem, #006045)" d="M3 3H17V14L9.5 10.5V29.5L17 26V37H3Z" />
      <path fill="#fbbf24" d="M10.8 12.6L18.4 16.1V13.5L25 3H37L27 20L37 37H25L18.4 26.5V23.9L10.8 27.4Z" />
    </svg>
  );
}

interface BrandLogoProps {
  size?: "sm" | "md";
  className?: string;
  /** White parts, for the teal top of the first screens. */
  onTeal?: boolean;
}

/** Shared KormoBazar lockup with icon on the left and fixed English wordmark. */
export function BrandLogo({ size = "md", className = "", onTeal = false }: BrandLogoProps) {
  const iconClass = size === "sm" ? "h-8 w-8 shrink-0" : "h-9 w-9 shrink-0";
  const textClass =
    size === "sm"
      ? "text-[16px] font-bold tracking-tight"
      : "text-lg font-bold tracking-tight";

  return (
    <span className={`inline-flex items-center gap-2.5 ${onTeal ? "[--color-ink:#fff] [--logo-stem:#fff]" : ""} ${className}`.trim()}>
      <BrandIcon className={iconClass} />
      <span className={`font-english-mode text-ink ${textClass}`}>
        KormoBazar
      </span>
    </span>
  );
}
