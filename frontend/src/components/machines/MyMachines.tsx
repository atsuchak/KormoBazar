"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PRIMARY_BUTTON } from "@/components/auth/styles";
import { basePath, CARD, isOpenRental, MachineCard, RentalList, Screen, type RoleProps } from "@/components/machines/MachineParts";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { HiddenNote } from "@/components/shared/HiddenNote";
import { StatementForm } from "@/components/shared/StatementForm";
import { Dock } from "@/components/worker/Dock";
import { Icon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { machineContent } from "@/data/machineContent";
import { appealAgainstBlock, fetchMyMachines, fetchRentals, type MyMachines as Mine, type Rental } from "@/lib/api";
import { useLanguage } from "@/lib/language";

/** What the user rents out, with the requests that wait for an answer on top. */
export function MyMachines({ worker }: RoleProps) {
  const [lang] = useLanguage();
  const { myMachines, mine: copy } = machineContent[lang];
  const { version } = useNotifications();
  const [data, setData] = useState<{ mine: Mine; rentals: Rental[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const base = basePath(worker);

  const load = useCallback(() => {
    Promise.all([fetchMyMachines(), fetchRentals()])
      .then(([mine, rentals]) => {
        setData({ mine, rentals: rentals.filter((rental) => rental.mine) });
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);
  // A new notification can mean a new request.
  useEffect(() => load(), [load, version]);

  if (!data) {
    return (
      <Screen worker={worker} title={myMachines} back={`${base}/more`}>
        <LoadState failed={failed} onRetry={load} />
      </Screen>
    );
  }
  const { machines, blocked } = data.mine;
  const open = data.rentals.filter(isOpenRental);
  // The next handover first.
  if (worker) open.sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  const past = data.rentals.filter((rental) => !isOpenRental(rental));
  const heading = "mb-3 text-[22px] font-semibold leading-8";
  const add = (
    <Link href={`${base}/machines/new`} className={`${PRIMARY_BUTTON} gap-2 ${worker ? "rounded-[20px]!" : "sm:w-fit! sm:px-8!"}`}>
      <Icon name="plus" className="h-5 w-5" />
      {copy.add}
    </Link>
  );

  return (
    <Screen worker={worker} title={myMachines} back={`${base}/more`}>
      {/* The space at the end keeps the last row clear of the floating button. */}
      <div className={`flex flex-col gap-8 ${worker && !blocked ? "max-md:pb-16" : ""}`}>
        {blocked ? (
          <section>
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-base leading-6 text-red-800">
              {copy.blocked}
            </p>
            {data.mine.appeal && (
              <div className={`${CARD} mt-3 p-5 text-base leading-6`}>
                {data.mine.appeal.status ? (
                  <div role="status">
                    <p>{data.mine.appeal.status === "OPEN" ? copy.appeal.open : copy.appeal.rejected}</p>
                    {data.mine.appeal.decisionReason && (
                      <p className="mt-1 text-ink-soft [overflow-wrap:anywhere]">{copy.appeal.reason(data.mine.appeal.decisionReason)}</p>
                    )}
                  </div>
                ) : (
                  <>
                    <h2 className="text-lg font-semibold leading-7">{copy.appeal.question}</h2>
                    <p className="text-ink-soft">{copy.appeal.note}</p>
                    <StatementForm
                      label={copy.appeal.text}
                      send={copy.appeal.send}
                      failed={copy.appeal.failed}
                      onSend={async (text) => {
                        const mine = await appealAgainstBlock(text);
                        setData((old) => old && { ...old, mine });
                      }}
                    />
                  </>
                )}
              </div>
            )}
          </section>
        ) : worker ? (
          <Dock>{add}</Dock>
        ) : (
          add
        )}
        {open.length > 0 && (
          <section>
            <h2 className={heading}>{copy.requests}</h2>
            <RentalList rentals={open} worker={worker} />
          </section>
        )}
        {machines.length === 0 ? (
          <div className={`text-center ${worker ? "py-10" : `${CARD} p-5`}`}>
            <p className="text-lg font-medium">{copy.empty}</p>
            <p className="mt-1 text-base leading-6 text-ink-soft">{copy.emptyNote}</p>
          </div>
        ) : (
          <section aria-label={copy.machines}>
            <ul className={`grid gap-3 ${worker ? "" : "items-start lg:grid-cols-2"}`}>
              {machines.map((machine) => (
                <li key={machine.id} className="flex flex-col gap-2">
                  <HiddenNote reason={machine.hiddenReason} />
                  <MachineCard machine={machine} href={`${base}/machines/${machine.id}`} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {past.length > 0 && (
          <section>
            <h2 className={heading}>{copy.past}</h2>
            <RentalList rentals={past} worker={worker} />
          </section>
        )}
      </div>
    </Screen>
  );
}
