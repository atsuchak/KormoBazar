import { words } from "@/components/admin/format";

const COLORS: Record<string, string> = {
  SUSPENDED: "text-amber-800",
  DELETED: "text-ink-soft",
  NEEDS_REVIEW: "text-amber-800",
  WAITING_FOR_BKASH: "text-amber-800",
};

/** The status in words. The color only helps to find it. */
export function Status({ value }: { value: string }) {
  return <span className={`whitespace-nowrap ${COLORS[value] ?? ""}`}>{words(value)}</span>;
}
