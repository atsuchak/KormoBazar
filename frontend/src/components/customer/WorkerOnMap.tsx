"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PointMap } from "@/components/shared/PointMap";
import { customerContent } from "@/data/customerContent";
import { ApiError, fetchWorkerLocation, type WorkRequest } from "@/lib/api";
import { formatCountdown, formatDistance } from "@/lib/format";
import { useLanguage } from "@/lib/language";
import { fetchRoute, metersBetween, REROUTE_METERS, type GeoPoint, type Route } from "@/lib/location";

const POLL_MS = 5_000;
/** Without news for this long, the map says that the worker may be offline. */
const SILENT_MS = 15_000;
/** Before asking the free route server again after it failed. */
const ROUTE_RETRY_MS = 30_000;

/** The way that is left: from where the worker is now, along the last route. */
function restOf(route: Route | null, me: GeoPoint, place: GeoPoint): GeoPoint[] {
  if (!route) return [me, place];
  const distances = route.path.map((point) => metersBetween(point, me));
  const nearest = distances.indexOf(Math.min(...distances));
  const rest = route.path.slice(nearest + 1);
  return [me, ...(rest.length > 0 ? rest : [place])];
}

interface WorkerOnMapProps {
  request: WorkRequest;
  name: string;
  /** The location is no longer shared, since the work has started or ended. */
  onOver: () => void;
}

/** The worker coming to the place of work, live until the work starts. */
export function WorkerOnMap({ request, name, onOver }: WorkerOnMapProps) {
  const [lang] = useLanguage();
  const copy = customerContent[lang].tracking;
  const { id, latitude, longitude } = request;
  const { place, points } = useMemo(() => {
    const point = { latitude, longitude };
    return { place: point, points: [point] };
  }, [latitude, longitude]);
  const [now, setNow] = useState(() => Date.now());
  const [answeredAt, setAnsweredAt] = useState(now);
  const [seen, setSeen] = useState<{ point: GeoPoint; at: number } | null>(null);
  const [answered, setAnswered] = useState(false);
  const [route, setRoute] = useState<Route | null>(null);
  const [routeFailed, setRouteFailed] = useState(false);
  const routed = useRef<{ from: GeoPoint; at: number; failed: boolean } | null>(null);
  const routing = useRef(false);

  useEffect(() => {
    let active = true;
    let loading = false;
    const poll = () => {
      if (loading || document.visibilityState !== "visible") return;
      loading = true;
      fetchWorkerLocation(id)
        .then(
          (found) => {
            if (!active) return;
            const at = Date.now();
            setNow(at);
            setAnsweredAt(at);
            setAnswered(true);
            if (found.latitude === null || found.longitude === null) return;
            const point = { latitude: found.latitude, longitude: found.longitude };
            const seenAt = at - (found.secondsAgo ?? 0) * 1000;
            // The same point stays the same object, so the map only draws again after a movement.
            setSeen((old) => ({
              point: old && metersBetween(old.point, point) < 1 ? old.point : point,
              at: seenAt,
            }));
          },
          (err) => {
            if (!active) return;
            setNow(Date.now());
            if (err instanceof ApiError && err.status === 409) onOver();
          }
        )
        .finally(() => {
          loading = false;
        });
    };
    poll();
    const timer = setInterval(poll, POLL_MS);
    document.addEventListener("visibilitychange", poll);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [id, onOver]);

  const point = seen?.point;
  // Also looks at `now`, so a failed route is tried again while the worker stands still.
  useEffect(() => {
    if (!point || routing.current) return;
    const last = routed.current;
    const moved = !last || metersBetween(last.from, point) >= REROUTE_METERS;
    const wait = last?.failed && Date.now() - last.at < ROUTE_RETRY_MS;
    if (wait || (!moved && !last.failed)) return;
    routing.current = true;
    const done = (failed: boolean) => {
      routed.current = { from: point, at: Date.now(), failed };
      routing.current = false;
      setRouteFailed(failed);
    };
    fetchRoute(point, place).then(
      (found) => {
        setRoute(found);
        done(false);
      },
      () => done(true)
    );
  }, [point, place, now]);

  // Nothing is drawn while the first route is loading, a straight line only when there is none.
  const path = useMemo(
    () => (point && (route || routeFailed) ? restOf(route, point, place) : undefined),
    [point, route, routeFailed, place]
  );

  const noInternet = now - answeredAt > SILENT_MS;
  const silent = seen !== null && now - seen.at > SILENT_MS;
  const warning = noInternet
    ? copy.noInternet
    : silent
      ? copy.silent(name, formatCountdown(Math.round((now - seen.at) / 1000), lang))
      : null;

  return (
    <section aria-label={copy.title} className="mt-6">
      <h2 className="mb-3 text-lg font-semibold leading-7">{copy.title}</h2>
      <div className="h-72 overflow-hidden rounded-2xl border border-ink/10">
        <PointMap center={place} hideCenter points={points} path={path} dotLabel={copy.place} />
      </div>
      {warning ? (
        <p className="mt-3 rounded-xl bg-amber-100 px-4 py-3 text-base leading-6 text-amber-950">{warning}</p>
      ) : (
        <p className="mt-3 text-base font-medium leading-6">
          {seen === null
            ? answered
              ? copy.notYet(name)
              : copy.loading
            : route
              ? copy.left(formatDistance(route.distanceKm, lang))
              : routeFailed
                ? copy.noRoute
                : copy.loading}
        </p>
      )}
      {seen !== null && <p className="mt-1 text-sm leading-5 text-ink-soft">{copy.legend(name)}</p>}
    </section>
  );
}
