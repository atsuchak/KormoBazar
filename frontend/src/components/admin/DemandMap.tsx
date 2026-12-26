"use client";

import { useEffect, useRef } from "react";
import type * as LeafletNS from "leaflet";
import "leaflet/dist/leaflet.css";
import type { DemandArea } from "@/lib/api";

/** Half of the squares in InsightRepository, in degrees. */
const HALF = 0.01;
const DHAKA: LeafletNS.LatLngTuple = [23.78, 90.4];

/** More requests than workers who could take them. */
export const isShort = ({ requests, workers }: DemandArea) => requests > workers;

/** Squares with the number of requests and workers in them. The table next to the map has the same numbers. */
export function DemandMap({ areas }: { areas: DemandArea[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let map: LeafletNS.Map | undefined;
    let active = true;
    void import("leaflet").then((L) => {
      if (!active || !containerRef.current) return;
      map = L.map(containerRef.current, { center: DHAKA, zoom: 11 });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 15,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      const squares = areas.map((area) => {
        const color = isShort(area) ? "#c2410c" : "#047857";
        // An element and not a string, since Leaflet would read the name of the area as HTML.
        const label = document.createElement("span");
        label.textContent = `${area.area}: ${area.requests} requests, ${area.workers} workers`;
        return L.rectangle(
          [
            [area.latitude - HALF, area.longitude - HALF],
            [area.latitude + HALF, area.longitude + HALF],
          ],
          { color, weight: 1.5, fillOpacity: 0.3 }
        )
          .bindTooltip(label)
          .addTo(map!);
      });
      if (squares.length > 0) map.fitBounds(L.featureGroup(squares).getBounds(), { padding: [24, 24], maxZoom: 13 });
    });
    return () => {
      active = false;
      map?.remove();
    };
  }, [areas]);

  return <div ref={containerRef} className="isolate h-full w-full" />;
}
