"use client";

import Link from "next/link";
import { TEXT_LINK } from "@/components/auth/styles";
import { customerContent } from "@/data/customerContent";
import { formatMoney } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** How much of a paid advance comes back. The filled part of the bar is the customer's. */
export function RefundSplit({ refund, advance, cancelled }: { refund: number; advance: number; cancelled: boolean }) {
  const [lang] = useLanguage();
  const copy = customerContent[lang].status.refund;
  const fee = Math.max(0, advance - refund);
  return (
    <div className="rounded-xl bg-canvas p-5">
      <p className="text-base leading-6 text-ink-soft">{cancelled ? copy.back : copy.wouldBack}</p>
      <p className="text-4xl font-semibold leading-12 tabular-nums">{formatMoney(refund, lang)}</p>
      <div aria-hidden="true" className="mt-3 flex h-2 gap-1">
        <span className="rounded-full bg-emerald-700" style={{ flexGrow: refund }} />
        {fee > 0 && <span className="rounded-full bg-ink/15" style={{ flexGrow: fee }} />}
      </div>
      <dl className="mt-3 text-base leading-6 tabular-nums">
        <div className="flex justify-between gap-4">
          <dt className="text-ink-soft">{copy.paid}</dt>
          <dd>{formatMoney(advance, lang)}</dd>
        </div>
        {fee > 0 && (
          <div className="flex justify-between gap-4">
            <dt className="text-ink-soft">{copy.fee}</dt>
            <dd>{formatMoney(fee, lang)}</dd>
          </div>
        )}
      </dl>
      <p className="mt-3 text-sm leading-5 text-ink-soft">
        {copy.where}{" "}
        <Link href="/profile" className={TEXT_LINK}>
          {copy.number}
        </Link>
      </p>
    </div>
  );
}
