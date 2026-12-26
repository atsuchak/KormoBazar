import { useEffect, useState } from "react";
import { fetchRoute, metersBetween, REROUTE_METERS, watchPoint, type GeoPoint, type Route } from "@/lib/location";

/** The way along the roads from the worker to `place`. Follows the phone while the screen is open. Null asks for nothing. */
export function useRouteTo(place: GeoPoint | null) {
  const [route, setRoute] = useState<Route | null>(null);
  /** Where the last route was asked from, also when there was none. */
  const [from, setFrom] = useState<GeoPoint | null>(null);
  const [error, setError] = useState<"routeNoLocation" | "routeFailed" | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!place) return;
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
            if (active) setFrom(me);
          });
      },
      () => setError("routeNoLocation")
    );
    return () => {
      active = false;
      stop();
    };
  }, [place, attempt]);

  const retry = () => {
    setError(null);
    setAttempt(attempt + 1);
  };
  return { route, from, error, retry };
}
