"use client";

import { billContent } from "@/data/billContent";
import type { Bill } from "@/lib/api";
import { formatMoney, formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** The final bill of a piece of work, with what still has to change hands on top. */
export function BillRows({ bill, worker }: { bill: Bill; worker: boolean }) {
  const [lang] = useLanguage();
  const copy = billContent[lang];
  const rows: [string, string][] = [[copy.price, formatMoney(bill.price, lang)]];
  if (bill.extraMinutes > 0) {
    rows.push([copy.extra(formatNumber(bill.extraMinutes, lang)), `+ ${formatMoney(bill.extraAmount, lang)}`]);
  }
  if (bill.advanceCredit > 0) {
    rows.push([worker ? copy.creditWorker : copy.credit, `− ${formatMoney(bill.advanceCredit, lang)}`]);
  }
  return (
    <div className="w-full rounded-xl bg-canvas p-5 text-left">
      <p className="text-base leading-6 text-ink-soft">{worker ? copy.dueWorker : copy.due}</p>
      <p className="text-4xl font-semibold leading-12 tabular-nums">{formatMoney(bill.due, lang)}</p>
      <dl className="mt-3 border-t border-ink/10 pt-3 text-base leading-6 tabular-nums">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-ink-soft">{label}</dt>
            <dd className="shrink-0">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
