import Link from "next/link";

interface PageTabsProps {
  label: string;
  open: string;
  tabs: { key: string; href: string; label: string }[];
  className?: string;
}

/** The parts of one screen as text with a line under the open one. Each part has its own address. */
export function PageTabs({ label, open, tabs, className = "" }: PageTabsProps) {
  return (
    <nav aria-label={label} className={`flex gap-7 border-b border-ink/10 ${className}`}>
      {tabs.map(({ key, href, label }) => (
        <Link
          key={key}
          href={href}
          replace
          aria-current={key === open ? "page" : undefined}
          className={`-mb-px flex h-12 items-center whitespace-nowrap border-b-[3px] pt-[3px] text-lg transition-colors focus-visible:outline-2 focus-visible:outline-emerald-700 ${
            key === open ? "border-clay font-semibold" : "border-transparent text-ink-soft hover:text-ink"
          }`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
