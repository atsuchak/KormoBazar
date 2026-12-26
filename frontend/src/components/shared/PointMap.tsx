"use client";

import { useEffect, useRef, useState } from "react";
import type * as LeafletNS from "leaflet";
import "leaflet/dist/leaflet.css";
import { tradeColor, tradePath } from "@/components/worker/icons";
import { formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";
import type { GeoPoint } from "@/lib/location";

const DOT =
  "flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-sm font-semibold text-white shadow-md";
/** A drop with its tip at the bottom, and the picture of the trade upright in it. */
const PIN = "flex h-9 w-9 rotate-45 items-center justify-center rounded-full rounded-br-none border-2 border-white text-white shadow-md";
const PIN_COUNT =
  "absolute -right-0.5 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-white bg-ink px-1 text-xs font-semibold text-white";
/** From the top of the 44 px marker to the tip of the drop. */
const PIN_TIP = 47;
/** Pins of different trades at one place stand side by side. */
const PIN_STEP = 38;
const SELECTED = ["ring-4", "ring-emerald-700/40"];
const ME_DOT: LeafletNS.CircleMarkerOptions = {
  pane: "tooltipPane",
  radius: 8,
  color: "#ffffff",
  weight: 3,
  fillColor: "#1d4ed8",
  fillOpacity: 1,
  interactive: false,
};
/** The first view shows the worker and this many of the nearest dots. */
const DOTS_IN_FIRST_VIEW = 5;
/** Dots this close to the tapped one count as tapped too, since they overlap when zoomed out. */
const TAP_RADIUS_PX = 24;

const CREDIT_SHOWN_MS = 5000;

/**
 * Folds the source of the map into a small "i" after a moment. OpenStreetMap allows that, but not leaving it out.
 * See https://osmfoundation.org/wiki/Licence/Attribution_Guidelines
 */
function foldCredit(L: typeof LeafletNS, map: LeafletNS.Map) {
  const credit = map.attributionControl.setPrefix(false).getContainer();
  if (!credit?.parentElement) return;
  const fold = document.createElement("details");
  fold.className = "map-credit leaflet-control";
  fold.open = true;
  const button = document.createElement("summary");
  button.textContent = "i";
  button.setAttribute("aria-label", "© OpenStreetMap");
  credit.parentElement.append(fold);
  fold.append(button, credit);
  L.DomEvent.disableClickPropagation(fold);
  setTimeout(() => (fold.open = false), CREDIT_SHOWN_MS);
}

export interface PointMapProps<T extends GeoPoint> {
  center: GeoPoint;
  /** Leaves out the dot at the center, for maps that are not about the user's own place. */
  hideCenter?: boolean;
  /** Pixels at the top that something else covers. */
  coveredTop?: number;
  /** Nearest first. */
  points: T[];
  /** Busy areas, drawn as orange circles. */
  zones?: (GeoPoint & { radiusMeters: number })[];
  /** A way along the roads from the user, drawn as a blue line. It can change without drawing the map again. */
  path?: GeoPoint[];
  /** Follows the number of points at a dot, for screen readers. */
  dotLabel: string;
  /** Draws pins with the picture and color of a trade instead of dots. Each trade gets its own pin. */
  pinOf?: (point: T) => { trade: string; label: string };
  /** For a map with other things over its bottom and right side. */
  embedded?: boolean;
  /** Gets every point at or right beside the tapped dot. */
  onSelect?: (points: T[]) => void;
}

/** Things around the user as dots. New points only change the dots, a new center or zones draw the map again. */
export function PointMap<T extends GeoPoint>({
  center,
  hideCenter = false,
  coveredTop = 0,
  points,
  zones,
  path,
  dotLabel,
  pinOf,
  embedded = false,
  onSelect,
}: PointMapProps<T>) {
  const [lang] = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [view, setView] = useState<{ L: typeof LeafletNS; map: LeafletNS.Map } | null>(null);
  // The map on screen. `view` still holds a removed one until the next render.
  const alive = useRef<LeafletNS.Map | null>(null);
  const fitted = useRef<LeafletNS.Map | null>(null);
  const fittedPoints = useRef<LeafletNS.Map | null>(null);

  useEffect(() => {
    let map: LeafletNS.Map | undefined;
    let active = true;

    void import("leaflet").then((L) => {
      if (!active || !containerRef.current) return;
      const me: [number, number] = [center.latitude, center.longitude];
      map = L.map(containerRef.current, { center: me, zoom: 14, zoomControl: false });
      L.control.zoom({ position: "bottomright" }).addTo(map);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);

      foldCredit(L, map);

      for (const zone of zones ?? []) {
        L.circle([zone.latitude, zone.longitude], {
          radius: zone.radiusMeters,
          color: "#c2410c",
          weight: 2,
          fillColor: "#f97316",
          fillOpacity: 0.22,
          interactive: false,
        }).addTo(map);
      }

      // Above the other dots, so the user is never hidden. Taps still reach the dots below.
      if (!hideCenter) L.circleMarker(me, ME_DOT).addTo(map);
      alive.current = map;
      setView({ L, map });
    });

    return () => {
      active = false;
      alive.current = null;
      setView(null);
      map?.remove();
    };
  }, [center, hideCenter, zones]);

  useEffect(() => {
    if (!view || alive.current !== view.map) return;
    const { L, map } = view;
    const layer = L.layerGroup().addTo(map);

    // Rounded points put close neighbours on the same spot, so they share one dot, or one pin for each trade.
    const places = new Map<string, Map<string, T[]>>();
    for (const entry of points) {
      const key = `${entry.latitude},${entry.longitude}`;
      const trade = pinOf?.(entry).trade ?? "";
      const place = places.get(key) ?? new Map<string, T[]>();
      places.set(key, place.set(trade, [...(place.get(trade) ?? []), entry]));
    }
    const dots = [...places.values()].flatMap((place) =>
      [...place.values()].map((here, i) => ({ here, shift: (i - (place.size - 1) / 2) * PIN_STEP }))
    );

    const markers: { marker: LeafletNS.Marker; here: T[]; shift: number }[] = [];
    const spotOf = ({ marker, shift }: (typeof markers)[number]) =>
      map.latLngToContainerPoint(marker.getLatLng()).add([shift, 0]);
    for (const { here, shift } of dots) {
      const pin = pinOf?.(here[0]);
      const count = here.length > 1 ? formatNumber(here.length, lang) : "";
      const marker = L.marker([here[0].latitude, here[0].longitude], {
        title: `${pin ? `${pin.label}: ` : ""}${formatNumber(here.length, lang)} ${dotLabel}`,
        icon: L.divIcon({
          className: "flex items-center justify-center",
          html: pin
            ? `<span class="${PIN}" style="background:${tradeColor(pin.trade)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5 -rotate-45"><path d="${tradePath(pin.trade)}"/></svg></span>${count && `<span class="${PIN_COUNT}">${count}</span>`}`
            : `<span class="${DOT} bg-emerald-700">${count}</span>`,
          iconSize: [44, 44],
          iconAnchor: pin ? [22 - shift, PIN_TIP] : undefined,
        }),
      }).addTo(layer);
      const own = { marker, here, shift };
      marker.on("click", () => {
        const near = markers.filter((other) => spotOf(other).distanceTo(spotOf(own)) <= TAP_RADIUS_PX);
        for (const other of markers) {
          const dot = other.marker.getElement()?.firstElementChild;
          SELECTED.forEach((name) => dot?.classList.toggle(name, near.includes(other)));
        }
        onSelect?.(near.flatMap((other) => other.here));
      });
      markers.push(own);
    }

    const nearest = dots
      .slice(0, DOTS_IN_FIRST_VIEW)
      .map(({ here: [first] }): [number, number] => [first.latitude, first.longitude]);
    // Only once per map, so later points do not move a map the user has zoomed or dragged.
    if (nearest.length > 0 && fittedPoints.current !== map) {
      map.fitBounds([[center.latitude, center.longitude], ...nearest], {
        paddingTopLeft: [32, 48 + coveredTop],
        paddingBottomRight: [embedded ? 72 : 32, embedded ? 112 : 48],
        maxZoom: 14,
        // An animation would still run after the map is gone when the user leaves at once.
        animate: false,
      });
      fittedPoints.current = map;
    }
    return () => void layer.remove();
  }, [view, center, coveredTop, points, dotLabel, pinOf, embedded, lang, onSelect]);

  useEffect(() => {
    if (!view || alive.current !== view.map || !path) return;
    const { L, map } = view;
    const points = path.map(({ latitude, longitude }): [number, number] => [latitude, longitude]);
    const line = L.polyline(points, {
      color: "#1d4ed8",
      weight: 5,
      opacity: 0.85,
      interactive: false,
      attribution: '<a href="https://routing.openstreetmap.de/about.html">FOSSGIS</a>',
    });
    const layer = L.layerGroup([line, L.circleMarker(points[0], ME_DOT)]).addTo(map);
    // Only once per map, so a user who has zoomed in keeps that view while moving.
    if (fitted.current !== map) {
      map.fitBounds(line.getBounds(), {
        paddingTopLeft: [32, 32 + coveredTop],
        paddingBottomRight: [embedded ? 72 : 32, embedded ? 112 : 32],
        maxZoom: 17,
        animate: false,
      });
    }
    fitted.current = map;
    return () => void layer.remove();
  }, [view, path, coveredTop, embedded]);

  // Map controls use high z-index values, "isolate" keeps them under the bottom navigation.
  return <div ref={containerRef} className="isolate h-full w-full" />;
}
