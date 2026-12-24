"use client";

import { useEffect, useRef, useState } from "react";
import type * as LeafletNS from "leaflet";
import "leaflet/dist/leaflet.css";
import { formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";
import type { GeoPoint } from "@/lib/location";

const DOT =
  "flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-sm font-semibold text-white shadow-md";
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

export interface PointMapProps<T extends GeoPoint> {
  center: GeoPoint;
  /** Leaves out the dot at the center, for maps that are not about the user's own place. */
  hideCenter?: boolean;
  /** Nearest first. */
  points: T[];
  /** Busy areas, drawn as orange circles. */
  zones?: (GeoPoint & { radiusMeters: number })[];
  /** A way along the roads from the user, drawn as a blue line. It can change without drawing the map again. */
  path?: GeoPoint[];
  /** Follows the number of points at a dot, for screen readers. */
  dotLabel: string;
  /** Points without this are drawn grey. All are green when it is left out. */
  isStrong?: (point: T) => boolean;
  /** Gets every point at or right beside the tapped dot. */
  onSelect?: (points: T[]) => void;
}

/** Things around the user as dots. Keep the props stable, a new value draws the map again. */
export function PointMap<T extends GeoPoint>({
  center,
  hideCenter = false,
  points,
  zones,
  path,
  dotLabel,
  isStrong,
  onSelect,
}: PointMapProps<T>) {
  const [lang] = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [view, setView] = useState<{ L: typeof LeafletNS; map: LeafletNS.Map } | null>(null);
  const fitted = useRef<LeafletNS.Map | null>(null);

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

      // Rounded points put close neighbours on the same spot, so they share one dot.
      const dots = new Map<string, T[]>();
      for (const entry of points) {
        const key = `${entry.latitude},${entry.longitude}`;
        dots.set(key, [...(dots.get(key) ?? []), entry]);
      }

      const markers: { marker: LeafletNS.Marker; here: T[] }[] = [];
      for (const here of dots.values()) {
        const color = !isStrong || here.some(isStrong) ? "bg-emerald-700" : "bg-stone-500";
        const marker = L.marker([here[0].latitude, here[0].longitude], {
          title: `${formatNumber(here.length, lang)} ${dotLabel}`,
          icon: L.divIcon({
            className: "flex items-center justify-center",
            html: `<span class="${DOT} ${color}">${here.length > 1 ? formatNumber(here.length, lang) : ""}</span>`,
            iconSize: [44, 44],
          }),
        }).addTo(map);
        marker.on("click", () => {
          const tapped = map!.latLngToContainerPoint(marker.getLatLng());
          const near = markers.filter(
            (other) => map!.latLngToContainerPoint(other.marker.getLatLng()).distanceTo(tapped) <= TAP_RADIUS_PX
          );
          for (const other of markers) {
            const dot = other.marker.getElement()?.firstElementChild;
            SELECTED.forEach((name) => dot?.classList.toggle(name, near.includes(other)));
          }
          onSelect?.(near.flatMap((other) => other.here));
        });
        markers.push({ marker, here });
      }

      const nearest = [...dots.values()]
        .slice(0, DOTS_IN_FIRST_VIEW)
        .map(([first]): [number, number] => [first.latitude, first.longitude]);
      if (nearest.length > 0) map.fitBounds([me, ...nearest], { padding: [32, 32], maxZoom: 14 });
      setView({ L, map });
    });

    return () => {
      active = false;
      setView(null);
      map?.remove();
    };
  }, [center, hideCenter, points, zones, dotLabel, isStrong, lang, onSelect]);

  useEffect(() => {
    if (!view || !path) return;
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
    if (fitted.current !== map) map.fitBounds(line.getBounds(), { padding: [32, 32], maxZoom: 17 });
    fitted.current = map;
    return () => void layer.remove();
  }, [view, path]);

  // Map controls use high z-index values, "isolate" keeps them under the bottom navigation.
  return <div ref={containerRef} className="isolate h-full w-full" />;
}
