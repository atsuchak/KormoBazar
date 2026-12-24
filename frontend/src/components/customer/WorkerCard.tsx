"use client";

import Link from "next/link";
import { Avatar } from "@/components/customer/Avatar";
import { customerContent } from "@/data/customerContent";
import type { GigCard as Gig, MarketplaceLaborItem } from "@/lib/api";
import { categoryName, formatDistance, formatMoney, formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** Green text next to a name. Nothing while offline. */
export function OnlineMark({ online }: { online: boolean }) {
  const [lang] = useLanguage();
  if (!online) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-sm text-emerald-800">
      <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-600" />
      {customerContent[lang].worker.online}
    </span>
  );
}

type Rating = Pick<MarketplaceLaborItem, "averageRating" | "totalReviews">;
type Worker = Omit<MarketplaceLaborItem, "area" | keyof Rating> &
  Partial<Rating> & { area?: string | null; distanceKm?: number };

/** Stars out of five, or that nobody has rated yet. */
export function RatingMark({ averageRating, totalReviews }: Rating) {
  const [lang] = useLanguage();
  const copy = customerContent[lang];
  if (totalReviews === 0) return <span className="text-sm text-ink-soft">{copy.market.fresh}</span>;
  return (
    <span className="text-sm">
      <span aria-hidden="true" className="text-amber-600">
        ★{" "}
      </span>
      <span className="sr-only">{copy.worker.rating(formatNumber(averageRating, lang, 1))}</span>
      <span aria-hidden="true" className="font-medium">
        {formatNumber(averageRating, lang, 1)}
      </span>{" "}
      <span className="text-ink-soft">({formatNumber(totalReviews, lang)})</span>
    </span>
  );
}

interface CompactCardProps extends Partial<Rating> {
  workerId: number;
  name: string;
  image: string | null;
  online: boolean;
  price: number;
  unit: string;
  /** Line under the name. */
  work: string;
  /** Last line, empty parts are left out. */
  facts: (string | null | undefined)[];
}

/** The one card for workers and their services. The whole card opens the worker. */
function CompactCard({ workerId, name, image, online, price, unit, work, facts, averageRating, totalReviews }: CompactCardProps) {
  const [lang] = useLanguage();
  const line = facts.filter(Boolean).join(" · ");
  return (
    <Link
      href={`/marketplace/workers/${workerId}`}
      className="flex h-full items-center gap-3 rounded-2xl border border-ink/10 bg-white p-4 transition-colors hover:border-ink/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
    >
      <span className="relative shrink-0">
        <Avatar name={name} src={image} className="h-12 w-12 text-lg" />
        {online && (
          <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-600">
            <span className="sr-only">{customerContent[lang].worker.online}</span>
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="truncate text-base font-medium leading-6">{name}</span>
          <span className="shrink-0 text-lg font-semibold leading-6 tabular-nums">
            {formatMoney(price, lang)}
            <span className="text-sm font-normal text-ink-soft">{unit}</span>
          </span>
        </span>
        <span className="flex items-baseline justify-between gap-3 leading-5">
          <span className="truncate text-sm text-ink-soft">{work}</span>
          {averageRating !== undefined && totalReviews !== undefined && (
            <span className="shrink-0">
              <RatingMark averageRating={averageRating} totalReviews={totalReviews} />
            </span>
          )}
        </span>
        {line && <span className="block truncate text-sm leading-5 text-ink-soft">{line}</span>}
      </span>
    </Link>
  );
}

export function WorkerCard({ worker }: { worker: Worker }) {
  const [lang] = useLanguage();
  const { worker: copy, market } = customerContent[lang];
  const { area, distanceKm } = worker;
  return (
    <CompactCard
      workerId={worker.workerId}
      name={worker.fullName}
      image={worker.profileImageUrl}
      online={worker.online}
      price={worker.expectedDailyWage}
      unit={copy.perDay}
      work={worker.skills.map((skill) => categoryName(skill, lang)).join(", ")}
      facts={[
        distanceKm === undefined ? area : formatDistance(distanceKm, lang),
        market.years(formatNumber(worker.experienceYears, lang)),
      ]}
      averageRating={worker.averageRating}
      totalReviews={worker.totalReviews}
    />
  );
}

/** A service a worker has posted. */
export function GigCard({ gig }: { gig: Gig }) {
  const [lang] = useLanguage();
  const { units } = customerContent[lang].worker;
  const kind = categoryName(gig.category, lang);
  return (
    <CompactCard
      workerId={gig.workerId}
      name={gig.workerName}
      image={gig.workerImageUrl}
      online={gig.online}
      price={gig.price}
      unit={(gig.priceUnit === "FIXED" ? " " : "") + units[gig.priceUnit]}
      work={gig.title}
      facts={[gig.title === kind ? null : kind, gig.distanceKm === null ? null : formatDistance(gig.distanceKm, lang)]}
      averageRating={gig.averageRating}
      totalReviews={gig.totalReviews}
    />
  );
}
