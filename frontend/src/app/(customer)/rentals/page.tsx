"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PRIMARY_BUTTON, QUIET_BUTTON } from "@/components/auth/styles";
import { CARD, isOpenRental, RentalList, Screen } from "@/components/machines/MachineParts";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { LoadState } from "@/components/worker/WorkerShell";
import { machineContent } from "@/data/machineContent";
import { fetchRentals, type Rental } from "@/lib/api";
import { useLanguage } from "@/lib/language";

/** Machines the customer rents from others. */
export default function MyRentalsPage() {
  const [lang] = useLanguage();
  const copy = machineContent[lang];
  const { version } = useNotifications();
  const [rentals, setRentals] = useState<Rental[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    fetchRentals()
      .then((all) => {
        setRentals(all.filter(({ mine }) => !mine));
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);
  useEffect(() => load(), [load, version]);

  const open = rentals?.filter(isOpenRental) ?? [];
  const past = rentals?.filter((rental) => !isOpenRental(rental)) ?? [];

  return (
    <Screen title={copy.myRentals} back="/more">
      {!rentals ? (
        <LoadState failed={failed} onRetry={load} />
      ) : (
        <div className="flex flex-col gap-8">
          {rentals.length === 0 && <p className={`${CARD} p-5 text-center text-lg font-medium`}>{copy.rental.empty}</p>}
          {open.length > 0 && <RentalList rentals={open} />}
          {past.length > 0 && (
            <section>
              <h2 className="mb-3 text-[22px] font-semibold leading-8">{copy.mine.past}</h2>
              <RentalList rentals={past} />
            </section>
          )}
          <Link href="/marketplace?tab=equipment" className={`${rentals.length > 0 ? QUIET_BUTTON : PRIMARY_BUTTON} sm:w-fit! sm:px-8!`}>
            {copy.find}
          </Link>
        </div>
      )}
    </Screen>
  );
}
