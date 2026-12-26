"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { BackLink } from "@/components/customer/BackLink";
import { SheetEdge } from "@/components/customer/Banner";
import { CustomerFrame } from "@/components/customer/CustomerFrame";
import { MachinePhoto, Rate } from "@/components/machines/MachineParts";
import { PhotoButton } from "@/components/machines/PhotoViewer";
import { HiddenNote } from "@/components/shared/HiddenNote";
import { ReportButton } from "@/components/shared/ReportButton";
import { RatingText } from "@/components/shared/Stars";
import { RentForm } from "@/components/machines/RentForm";
import { Icon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { machineContent } from "@/data/machineContent";
import { ApiError, fetchMachine, getUserSession, machinePhoto, type Machine } from "@/lib/api";
import { categoryName, formatDistance, formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";

const subscribeNever = () => () => {};
const LIST = "/marketplace?tab=equipment";

export default function MachinePage() {
  return (
    <Suspense>
      <SignedInOnly />
    </Suspense>
  );
}

function SignedInOnly() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const signedIn = useSyncExternalStore(subscribeNever, () => getUserSession() !== null, () => false);

  useEffect(() => {
    if (!getUserSession()) router.replace("/login");
  }, [router]);

  if (!signedIn) return null;
  return (
    <CustomerFrame>
      <MachineDetails key={id} id={Number(id)} />
    </CustomerFrame>
  );
}

function MachineDetails({ id }: { id: number }) {
  const [lang] = useLanguage();
  const copy = machineContent[lang];
  const [machine, setMachine] = useState<Machine | null>(null);
  const [error, setError] = useState<"notFound" | "failed" | null>(null);
  const [shown, setShown] = useState(0);

  const load = useCallback(() => {
    fetchMachine(id)
      .then((data) => {
        setMachine(data);
        setError(null);
      })
      .catch((err) =>
        setError(err instanceof ApiError && (err.status === 404 || err.status === 400) ? "notFound" : "failed")
      );
  }, [id]);
  useEffect(() => load(), [load]);

  if (error === "notFound") {
    return (
      <div className="py-12 text-center">
        <p className="text-lg">{copy.notFound}</p>
        <Link href={LIST} className={`mx-auto mt-1 flex h-11 w-fit items-center ${TEXT_LINK}`}>
          {copy.find}
        </Link>
      </div>
    );
  }
  if (!machine) return <LoadState failed={error !== null} onRetry={load} />;

  const facts = [
    categoryName(machine.category, lang),
    machine.condition && copy.conditions[machine.condition],
    machine.operatorFee !== null && copy.withOperator,
  ].filter(Boolean);
  const place = [
    machine.ownerName,
    machine.area,
    machine.distanceKm !== null && !machine.mine && `${formatDistance(machine.distanceKm, lang)} ${copy.away}`,
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-5xl">
      <div className="hidden lg:block">
        <BackLink href={LIST} />
      </div>
      <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-16">
        <div className="min-w-0">
          <div className="relative -mx-4 -mt-5 sm:-mx-8 lg:m-0">
            <PhotoButton
              src={machine.photos[shown] && machinePhoto(machine.photos[shown])}
              alt={machine.name}
              className="block w-full focus-visible:-outline-offset-2 lg:rounded-2xl"
            >
              <MachinePhoto
                id={machine.photos[shown]}
                alt={machine.name}
                className="aspect-4/3 max-h-[60dvh] w-full lg:max-h-none lg:rounded-2xl"
              />
              <span className="absolute right-4 top-3 flex h-11 w-11 items-center justify-center rounded-[10px] bg-white text-emerald-800 sm:right-8 lg:right-3">
                <Icon name="jobs" className="h-5 w-5" />
              </span>
            </PhotoButton>
            <div className="absolute left-4 top-3 rounded-[10px] bg-white pl-3 pr-1 sm:left-8 lg:hidden [&>a]:mb-0">
              <BackLink href={LIST} />
            </div>
          </div>
          <SheetEdge />
          {machine.photos.length > 1 && (
            <ul className="grid grid-cols-5 gap-2 lg:mt-3">
              {machine.photos.map((photo, i) => (
                <li key={photo}>
                  <button
                    type="button"
                    aria-label={copy.photo(formatNumber(i + 1, lang))}
                    aria-pressed={i === shown}
                    onClick={() => setShown(i)}
                    className={`block w-full overflow-hidden rounded-xl border-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                      i === shown ? "border-emerald-700" : "border-transparent"
                    }`}
                  >
                    <MachinePhoto id={photo} className="aspect-square w-full" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <h1 className="mt-4 text-[30px] font-semibold leading-[1.3] lg:text-[40px] [overflow-wrap:anywhere]">{machine.name}</h1>
          <p className="mt-1 flex items-baseline gap-3">
            <Rate machine={machine} />
            <RatingText rating={machine.rating} count={machine.ratings} />
          </p>
          <p className="mt-3 text-base leading-6">{facts.join(" · ")}</p>
          <p className="text-base leading-6 text-ink-soft [overflow-wrap:anywhere]">{place.join(" · ")}</p>
          {machine.description && (
            <p className="mt-3 whitespace-pre-line text-base leading-6 [overflow-wrap:anywhere]">{machine.description}</p>
          )}
          {!machine.mine && <ReportButton target="MACHINE" targetId={machine.id} name={machine.name} className="mt-2" />}
        </div>
        {machine.mine ? (
          <div>
            <p className="mb-3 text-lg">{copy.rent.own}</p>
            {machine.hiddenReason && <div className="mb-3"><HiddenNote reason={machine.hiddenReason} /></div>}
            <Link href={`/machines/${machine.id}`} className={SECONDARY_BUTTON}>
              {copy.rent.edit}
            </Link>
          </div>
        ) : (
          <RentForm machine={machine} onChanged={load} />
        )}
      </div>
    </div>
  );
}
