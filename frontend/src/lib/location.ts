export interface GeoPoint {
  latitude: number;
  longitude: number;
}

/** Null when the phone cannot or may not share its location. */
export function getPoint(): Promise<GeoPoint | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 }
    );
  });
}

/** Follows the phone until the returned function is called. */
export function watchPoint(onPoint: (point: GeoPoint) => void, onError: () => void): () => void {
  if (!navigator.geolocation) {
    onError();
    return () => undefined;
  }
  const watch = navigator.geolocation.watchPosition(
    ({ coords }) => onPoint({ latitude: coords.latitude, longitude: coords.longitude }),
    onError,
    { enableHighAccuracy: true, timeout: 10_000, maximumAge: 5_000 }
  );
  return () => navigator.geolocation.clearWatch(watch);
}

/** Flat-earth distance, exact enough within one city. */
export function metersBetween(a: GeoPoint, b: GeoPoint): number {
  const north = a.latitude - b.latitude;
  const east = (a.longitude - b.longitude) * Math.cos((a.latitude * Math.PI) / 180);
  return Math.hypot(north, east) * 111_195;
}

/** The way is worked out again after this much movement. */
export const REROUTE_METERS = 30;

export interface Route {
  path: GeoPoint[];
  distanceKm: number;
}

/**
 * The shortest way along the roads by bicycle or rickshaw. Sends only the two points, nothing about the people.
 * shortcut: free community server without any uptime promise, move to an own or paid server before a real launch.
 */
export async function fetchRoute(from: GeoPoint, to: GeoPoint): Promise<Route> {
  const stops = [from, to].map(({ latitude, longitude }) => `${longitude},${latitude}`).join(";");
  const response = await fetch(
    `https://routing.openstreetmap.de/routed-bike/route/v1/driving/${stops}?overview=full&geometries=geojson&alternatives=true`,
    { signal: AbortSignal.timeout(10_000), referrerPolicy: "origin" }
  );
  if (!response.ok) throw new Error(`No route: ${response.status}`);
  const { routes } = (await response.json()) as {
    routes: { distance: number; geometry: { coordinates: [number, number][] } }[];
  };
  // The server puts the fastest way first, which is not always the shortest.
  const shortest = routes.reduce((best, route) => (route.distance < best.distance ? route : best));
  const road = shortest.geometry.coordinates.map(([longitude, latitude]) => ({ latitude, longitude }));
  // The road ends a few steps from both places.
  return { path: [from, ...road, to], distanceKm: shortest.distance / 1000 };
}
