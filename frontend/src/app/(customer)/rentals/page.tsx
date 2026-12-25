"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PRIMARY_BUTTON } from "@/components/auth/styles";
import { CARD, RentalList, Screen } from "@/components/machines/MachineParts";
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

  return (
    <Screen title={copy.myRentals} back="/more">
      {!rentals ? (
        <LoadState failed={failed} onRetry={load} />
      ) : (
        <div className="flex flex-col gap-5">
          {rentals.length > 0 ? (
            <RentalList rentals={rentals} />
          ) : (
            <p className={`${CARD} p-5 text-lg font-medium`}>{copy.rental.empty}</p>
          )}
          <Link href="/marketplace?tab=equipment" className={PRIMARY_BUTTON}>
            {copy.find}
          </Link>
        </div>
      )}
    </Screen>
  );
}
