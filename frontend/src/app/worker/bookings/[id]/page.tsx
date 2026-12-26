"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { TEXT_LINK } from "@/components/auth/styles";
import { PastChatLink } from "@/components/chat/PastChatLink";
import { Avatar } from "@/components/customer/Avatar";
import { RatingMark } from "@/components/customer/WorkerCard";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { AdminHelp, isWithAdmin } from "@/components/shared/AdminHelp";
import { BillRows } from "@/components/shared/BillRows";
import { PointMap } from "@/components/shared/PointMap";
import { Icon, TradeIcon } from "@/components/worker/icons";
import { CancelWork, ContactButtons, isWorkOver, NextStep, workState } from "@/components/worker/WorkCard";
import { useRouteTo } from "@/components/worker/useRouteTo";
import { useWorker } from "@/components/worker/WorkerProvider";
import { LoadState, PageTitle } from "@/components/worker/WorkerShell";
import { workerContent } from "@/data/workerContent";
import { ApiError, fetchBooking, fetchWork, type BookingDetails, type WorkItem, type WorkList } from "@/lib/api";
import { formatDistance, formatMoment, formatMoney, formatTime, workName } from "@/lib/format";
import { useGoBack } from "@/lib/back";
import { useLanguage } from "@/lib/language";

/** The rough point is rounded to about 500 m, so the real place is inside this circle. */
const ROUGH_AREA_METERS = 500;

export default function WorkerBookingPage() {
  const { id } = useParams<{ id: string }>();
  // A new key per booking, so nothing carries over to another one.
  return <Booking key={id} id={Number(id)} />;
}

function Booking({ id }: { id: number }) {
  const [lang] = useLanguage();
  const { work: copy, request } = workerContent[lang];
  const goBack = useGoBack("/worker");
  const { home, refresh } = useWorker();
  const { version } = useNotifications();
  const [data, setData] = useState<{ booking: BookingDetails; receivedAt: number } | null>(null);
  const [error, setError] = useState<"notFound" | "failed" | null>(null);

  const load = useCallback(() => {
    fetchBooking(id)
      .then((booking) => {
        setData({ booking, receivedAt: Date.now() });
        setError(null);
      })
      .catch((err) =>
        setError(err instanceof ApiError && (err.status === 404 || err.status === 400) ? "notFound" : "failed")
      );
  }, [id]);
  // The home is polled, so it also tells when the time to pay runs out. A new notification can mean a change too.
  const currentKey = `${home?.current?.id}-${home?.current?.status}-${version}`;
  useEffect(() => load(), [load, currentKey]);

  if (error === "notFound") {
    return (
      <>
        <PageTitle back="/worker">{copy.details}</PageTitle>
        <p className="px-5 py-12 text-center text-lg">{copy.notFound}</p>
      </>
    );
  }
  if (!data) {
    return (
      <>
        <PageTitle back="/worker">{copy.details}</PageTitle>
        <LoadState failed={error !== null} onRetry={load} />
      </>
    );
  }

  const { booking, receivedAt } = data;
  const { work } = booking;
  const onAnswered = (list: WorkList) => {
    refresh();
    if (list.requests.some((item) => item.id === id)) load();
    else goBack();
  };
  const state = workState(work, lang);
  const end = new Date(work.endAt);
  const sameDay = end.toDateString() === new Date(work.startAt).toDateString();
  const withAdmin = isWithAdmin(work.help);
  const help = work.status === "CONFIRMED" && (
    <AdminHelp requestId={id} help={work.help} onSent={async () => onAnswered(await fetchWork())} quiet />
  );

  return (
    <>
      <PageTitle back="/worker">
        <span className={`mb-1 block text-base font-medium leading-6 ${state.waiting ? "text-amber-800" : "text-emerald-800"}`}>
          {state.text}
        </span>
        {formatMoment(work.startAt, lang)}
      </PageTitle>
      {/* The dock floats over the end of the page on phones, but not over the reasons for cancelling. */}
      <div className="flex flex-col gap-7 px-5 pb-6 max-md:has-[[data-dock]]:pb-40 max-md:has-[[data-cancel]]:[&_[data-dock]]:hidden">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[18px] bg-lagoon-tint text-lagoon-deep">
            <TradeIcon trade={work.category.icon} className="h-6 w-6" />
          </span>
          <p className="min-w-0 text-base leading-6">
            <span className="block text-lg font-semibold leading-7 [overflow-wrap:anywhere]">{workName(work, lang)}</span>
            <span className="text-ink-soft">{copy.until(sameDay ? formatTime(end, lang) : formatMoment(work.endAt, lang))}</span>
          </p>
        </div>

        {work.status !== "CANCELLED" && <Steps item={work} />}

        {/* A dock that floats takes no room here, so there is only one gap. */}
        <div className="empty:hidden max-md:has-[>:first-child>[data-dock]]:-mb-7">
          {withAdmin && help}
          <NextStep item={work} receivedAt={receivedAt} onAnswered={onAnswered} />
        </div>

        <section>
          <h2 className="text-[22px] font-semibold leading-8">{copy.place}</h2>
          <p className="mb-3 text-base leading-6 text-ink-soft break-words">
            {work.address ?? work.area}
            {!booking.exact && booking.distanceKm !== null && ` · ${formatDistance(booking.distanceKm, lang)} ${request.away}`}
          </p>
          <PlaceMap latitude={booking.latitude} longitude={booking.longitude} exact={booking.exact} />
          {!booking.exact && !isWorkOver(work) && (
            <p className="mt-2 text-sm leading-5 text-ink-soft">{copy.roughPlace}</p>
          )}
        </section>

        <section>
          <h2 className="text-[22px] font-semibold leading-8">{copy.customer}</h2>
          <div className="mt-3 flex items-center gap-4">
            <Avatar name={booking.customerName} src={booking.customerImageUrl} className="h-14 w-14 text-xl" />
            <div className="min-w-0">
              <p className="text-lg font-medium leading-7 [overflow-wrap:anywhere]">{booking.customerName}</p>
              <RatingMark averageRating={booking.averageRating} totalReviews={booking.totalReviews} />
            </div>
          </div>
          {work.status === "CONFIRMED" && <ContactButtons item={work} />}
          {isWorkOver(work) && <PastChatLink chatId={work.id} basePath="/worker/messages" className="mt-3" />}
        </section>

        <section className="rounded-[28px] rounded-tr-[64px] bg-white p-5 shadow-sm shadow-ink/10">
          {work.note && <p className="mb-4 border-b border-ink/10 pb-4 pr-8 text-base leading-6 break-words">{work.note}</p>}
          {work.bill && work.status !== "CANCELLED" ? (
            <BillRows bill={work.bill} worker />
          ) : (
            <>
              <h2 className="text-base leading-6 text-ink-soft">{copy.pay}</h2>
              <p className="text-[40px] font-semibold leading-[1.25] tabular-nums">{formatMoney(work.offerAmount, lang)}</p>
            </>
          )}
        </section>

        <div className="empty:hidden">
          {!withAdmin && help}
          {work.cancellable && <CancelWork id={id} onCancelled={onAnswered} />}
        </div>
      </div>
    </>
  );
}

/** How far the work is. Work that ended without a start leaves that step out. */
function Steps({ item: { status, startedAt } }: { item: WorkItem }) {
  const [lang] = useLanguage();
  const { work: copy, home } = workerContent[lang];
  const done = status === "COMPLETED";
  const steps = [
    { label: copy.steps.accepted, reached: status !== "REQUESTED" },
    { label: copy.steps.confirmed, reached: status === "CONFIRMED" || done },
    ...(done && !startedAt ? [] : [{ label: copy.steps.started, reached: startedAt !== null }]),
    { label: copy.steps.done, reached: done },
  ];
  return (
    <ol className="flex">
      {steps.map(({ label, reached }, i) => (
        <li key={label} className={`relative flex-1 text-center text-sm leading-5 ${reached ? "font-medium" : "text-ink-soft"}`}>
          {i > 0 && (
            <span
              aria-hidden="true"
              className={`absolute right-1/2 top-[13px] h-0.5 w-full ${reached ? "bg-lagoon" : "bg-ink/15"}`}
            />
          )}
          <span
            aria-hidden="true"
            className={`relative z-10 mx-auto mb-1.5 flex h-7 w-7 items-center justify-center rounded-full ${
              reached ? "bg-lagoon text-white" : "border-2 border-ink/20 bg-canvas"
            }`}
          >
            {reached && <Icon name="check" className="h-4 w-4" />}
          </span>
          {label}
          {reached && <span className="sr-only">. {home.stepDone}</span>}
        </li>
      ))}
    </ol>
  );
}

function PlaceMap({ latitude, longitude, exact }: { latitude: number; longitude: number; exact: boolean }) {
  const [lang] = useLanguage();
  const { work: copy, common } = workerContent[lang];
  // The map draws again when a prop changes, so these stay the same objects.
  const { place, points, zones } = useMemo(() => {
    const point = { latitude, longitude };
    return { place: point, points: exact ? [point] : [], zones: exact ? [] : [{ ...point, radiusMeters: ROUGH_AREA_METERS }] };
  }, [latitude, longitude, exact]);

  // Only confirmed work has an exact place to go to.
  const { route, error, retry } = useRouteTo(exact ? place : null);
  const shown = exact ? route : null;
  return (
    <>
      <div className="h-64 overflow-hidden rounded-[28px] rounded-tl-[72px]">
        <PointMap
          center={place}
          hideCenter
          points={points}
          zones={zones}
          path={shown?.path}
          dotLabel={copy.place}
        />
      </div>
      {exact && (
        <div role="status" className="mt-2 text-base leading-6">
          {shown ? (
            <>
              <p className="font-semibold">
                {copy.routeLength} {formatDistance(shown.distanceKm, lang)}
              </p>
              <p className="text-ink-soft">{copy.routeLegend}</p>
            </>
          ) : (
            <p>{error ? copy[error] : copy.routeLoading}</p>
          )}
          {!shown && error && (
            <button
              type="button"
              onClick={retry}
              className={`h-12 ${TEXT_LINK}`}
            >
              {common.retry}
            </button>
          )}
        </div>
      )}
    </>
  );
}
