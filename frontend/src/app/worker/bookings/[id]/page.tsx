"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { TEXT_LINK } from "@/components/auth/styles";
import { Avatar } from "@/components/customer/Avatar";
import { RatingMark } from "@/components/customer/WorkerCard";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { PointMap } from "@/components/shared/PointMap";
import { CancelWork, WorkActions } from "@/components/worker/WorkCard";
import { useWorker } from "@/components/worker/WorkerProvider";
import { LoadState, PageTitle } from "@/components/worker/WorkerShell";
import { workerContent } from "@/data/workerContent";
import { ApiError, fetchBooking, type BookingDetails, type WorkList } from "@/lib/api";
import { categoryName, formatDistance, formatMoney, formatWhen } from "@/lib/format";
import { useGoBack } from "@/lib/back";
import { useLanguage } from "@/lib/language";
import { fetchRoute, metersBetween, watchPoint, type GeoPoint, type Route } from "@/lib/location";

/** The rough point is rounded to about 500 m, so the real place is inside this circle. */
const ROUGH_AREA_METERS = 500;

/** The way is worked out again after this much movement. */
const REROUTE_METERS = 30;

export default function WorkerBookingPage() {
  const { id } = useParams<{ id: string }>();
  // A new key per booking, so nothing carries over to another one.
  return <Booking key={id} id={Number(id)} />;
}

function Booking({ id }: { id: number }) {
  const [lang] = useLanguage();
  const { work: copy, request } = workerContent[lang];
  const goBack = useGoBack("/worker");
  const { refresh } = useWorker();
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
  // A new notification can mean that this booking changed.
  useEffect(() => load(), [load, version]);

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

  return (
    <>
      <PageTitle back="/worker">{categoryName(work.category, lang)}</PageTitle>
      <div className="px-5 pb-6">
        <p className="text-4xl font-semibold leading-12 tabular-nums">{formatMoney(work.offerAmount, lang)}</p>
        <p className="mt-1 text-base leading-6">{formatWhen(work.startAt, work.endAt, lang)}</p>
        {work.note && <p className="mt-2 text-base leading-6 text-ink-soft break-words">{work.note}</p>}

        <section className="mt-6">
          <h2 className="mb-3 text-lg font-semibold">{copy.customer}</h2>
          <div className="flex items-center gap-4 rounded-2xl border border-ink/10 bg-white p-4">
            <Avatar name={booking.customerName} src={booking.customerImageUrl} className="h-14 w-14 text-xl" />
            <div className="min-w-0">
              <p className="text-lg font-medium leading-7 [overflow-wrap:anywhere]">{booking.customerName}</p>
              <RatingMark averageRating={booking.averageRating} totalReviews={booking.totalReviews} />
            </div>
          </div>
        </section>

        <section className="mt-6">
          <h2 className="text-lg font-semibold">{copy.place}</h2>
          <p className="mb-3 text-base leading-6 text-ink-soft break-words">
            {work.address ?? work.area}
            {!booking.exact && booking.distanceKm !== null && ` · ${formatDistance(booking.distanceKm, lang)} ${request.away}`}
          </p>
          <PlaceMap latitude={booking.latitude} longitude={booking.longitude} exact={booking.exact} />
          {!booking.exact && work.status !== "COMPLETED" && (
            <p className="mt-2 text-sm leading-5 text-ink-soft">{copy.roughPlace}</p>
          )}
        </section>

        <div className="mt-6 rounded-2xl border border-ink/10 bg-white px-4 pb-4 pt-1">
          <WorkActions item={work} receivedAt={receivedAt} onAnswered={onAnswered} />
        </div>
        {work.cancellable && <CancelWork id={id} onCancelled={onAnswered} />}
      </div>
    </>
  );
}

function PlaceMap({ latitude, longitude, exact }: { latitude: number; longitude: number; exact: boolean }) {
  const [lang] = useLanguage();
  const { work: copy, common } = workerContent[lang];
  const [route, setRoute] = useState<Route | null>(null);
  const [error, setError] = useState<"routeNoLocation" | "routeFailed" | null>(null);
  // The map draws again when a prop changes, so these stay the same objects.
  const { place, points, zones } = useMemo(() => {
    const point = { latitude, longitude };
    return { place: point, points: exact ? [point] : [], zones: exact ? [] : [{ ...point, radiusMeters: ROUGH_AREA_METERS }] };
  }, [latitude, longitude, exact]);

  const [attempt, setAttempt] = useState(0);
  // Only confirmed work has an exact place to go to. Follows the worker while this screen is open.
  useEffect(() => {
    if (!exact) return;
    let active = true;
    let loading = false;
    let last: GeoPoint | null = null;
    const stop = watchPoint(
      (me) => {
        if (loading || (last && metersBetween(last, me) < REROUTE_METERS)) return;
        loading = true;
        last = me;
        fetchRoute(me, place)
          .then(
            (found) => {
              if (!active) return;
              setRoute(found);
              setError(null);
            },
            () => active && setError("routeFailed")
          )
          .finally(() => {
            loading = false;
          });
      },
      () => setError("routeNoLocation")
    );
    return () => {
      active = false;
      stop();
    };
  }, [exact, place, attempt]);

  const shown = exact ? route : null;
  return (
    <>
      <div className="h-64 overflow-hidden rounded-2xl border border-ink/10">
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
              onClick={() => {
                setError(null);
                setAttempt(attempt + 1);
              }}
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
