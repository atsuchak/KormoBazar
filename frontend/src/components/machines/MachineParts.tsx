"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { BackLink } from "@/components/customer/BackLink";
import { RatingText } from "@/components/shared/Stars";
import { Icon } from "@/components/worker/icons";
import { PageTitle } from "@/components/worker/WorkerShell";
import { machineContent } from "@/data/machineContent";
import { machinePhoto, type Machine, type Rental } from "@/lib/api";
import { categoryName, formatDays, formatDistance, formatMoney, formatWhen, isPast } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** Machine screens are the same for both roles, only the frame around them differs. */
export interface RoleProps {
  worker?: boolean;
}

export const CARD = "rounded-2xl border border-ink/10 bg-white";
export const basePath = (worker?: boolean) => (worker ? "/worker" : "");

export function Screen({ worker, title, back, children }: RoleProps & { title: string; back: string; children: ReactNode }) {
  if (worker) {
    return (
      <>
        <PageTitle back={back}>{title}</PageTitle>
        <div className="px-5 pb-6">{children}</div>
      </>
    );
  }
  return (
    <div className="mx-auto max-w-2xl">
      <BackLink href={back} />
      <h1 className="mb-4 text-[28px] font-semibold leading-10 [overflow-wrap:anywhere]">{title}</h1>
      {children}
    </div>
  );
}

/** A photo of a machine, or a drawing when it has none. */
export function MachinePhoto({ id, alt = "", className }: { id?: string | null; alt?: string; className: string }) {
  return id ? (
    // eslint-disable-next-line @next/next/no-img-element -- already small, and served by the backend
    <img src={machinePhoto(id)} alt={alt} loading="lazy" className={`bg-ink/5 object-cover ${className}`} />
  ) : (
    <span className={`flex items-center justify-center bg-ink/5 text-ink-soft ${className}`}>
      <Icon name="machine" className="h-8 w-8" />
    </span>
  );
}

export function Rate({ machine }: { machine: Pick<Machine, "rate" | "rentUnit"> }) {
  const [lang] = useLanguage();
  return (
    <span className="text-lg font-semibold tabular-nums">
      {formatMoney(machine.rate, lang)}
      <span className="text-sm font-normal text-ink-soft">{machineContent[lang].per[machine.rentUnit]}</span>
    </span>
  );
}

/** One machine in a list. */
export function MachineCard({ machine, href }: { machine: Machine; href: string }) {
  const [lang] = useLanguage();
  const copy = machineContent[lang];
  const place = [
    machine.area,
    machine.distanceKm !== null && !machine.mine && `${formatDistance(machine.distanceKm, lang)} ${copy.away}`,
  ].filter(Boolean);
  return (
    <Link
      href={href}
      className={`${CARD} flex h-full gap-4 p-3 transition-colors hover:border-ink/25 focus-visible:outline-2 focus-visible:outline-emerald-700`}
    >
      <MachinePhoto id={machine.photos[0]} className="h-28 w-28 shrink-0 rounded-xl" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="line-clamp-2 text-lg font-medium leading-7 [overflow-wrap:anywhere]">{machine.name}</span>
        <span className="text-sm leading-5 text-ink-soft">{categoryName(machine.category, lang)}</span>
        {place.length > 0 && <span className="text-sm leading-5 text-ink-soft">{place.join(" · ")}</span>}
        <span className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 pt-1">
          <Rate machine={machine} />
          <RatingText rating={machine.rating} count={machine.ratings} />
          {machine.operatorFee !== null && <span className="text-sm text-emerald-800">{copy.withOperator}</span>}
        </span>
      </span>
    </Link>
  );
}

export function rentalWhen({ rentUnit, startAt, endAt }: Rental, lang: "bn" | "en"): string {
  return rentUnit === "DAILY" ? formatDays(startAt, endAt, lang) : formatWhen(startAt, endAt, lang);
}

export const isOpenRental = ({ status, endAt }: Rental) =>
  ["REQUESTED", "AWAITING_PAYMENT", "HANDOVER_SUBMITTED", "IN_USE", "RETURN_SUBMITTED", "DISPUTED"].includes(status) ||
  (status === "CONFIRMED" && !isPast(endAt));

export function rentalStatus(rental: Rental, lang: "bn" | "en"): string {
  const { rental: copy } = machineContent[lang];
  // The side that has to press something now.
  const asked = { REQUESTED: rental.mine, HANDOVER_SUBMITTED: !rental.mine, RETURN_SUBMITTED: rental.mine, DISPUTED: rental.damage?.canAnswer };
  if (rental.status in asked && asked[rental.status as keyof typeof asked]) return copy.answerNow;
  if (rental.status === "EXPIRED" && rental.payBy) return copy.unpaid;
  return rental.status === "CONFIRMED" && isPast(rental.endAt) ? copy.ended : copy.status[rental.status];
}

/** Rentals in a list, for the owner or the renter. */
export function RentalList({ rentals, worker }: RoleProps & { rentals: Rental[] }) {
  const [lang] = useLanguage();
  return (
    <ul className={`${CARD} divide-y divide-ink/8 overflow-hidden`}>
      {rentals.map((rental) => (
        <li key={rental.id}>
          <Link
            href={`${basePath(worker)}/rentals/${rental.id}`}
            className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-ink/3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700"
          >
            <MachinePhoto id={rental.photo} className="h-14 w-14 shrink-0 rounded-xl" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base font-medium leading-6">{rental.machineName}</span>
              <span className="block text-sm leading-5 text-ink-soft">{rentalWhen(rental, lang)}</span>
              <span className={`block text-sm leading-5 ${isOpenRental(rental) ? "font-medium text-emerald-800" : "text-ink-soft"}`}>
                {rentalStatus(rental, lang)}
              </span>
            </span>
            <span className="shrink-0 text-base font-semibold tabular-nums">{formatMoney(rental.price, lang)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
