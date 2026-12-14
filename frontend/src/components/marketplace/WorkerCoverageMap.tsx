"use client";

import { useEffect, useRef, useState } from "react";
import type * as LeafletNS from "leaflet";
import "leaflet/dist/leaflet.css";

interface WorkerCoverageMapProps {
  latitude: number;
  longitude: number;
  radiusKm: number;
  addressLabel: string;
  streetLabel: string;
  satelliteLabel: string;
}

type MapLayerMode = "street" | "satellite";

const TILE_URLS: Record<MapLayerMode, string> = {
  street: "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}",
  satellite: "https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}",
};

export function WorkerCoverageMap({
  latitude,
  longitude,
  radiusKm,
  addressLabel,
  streetLabel,
  satelliteLabel,
}: WorkerCoverageMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const tileLayerRef = useRef<LeafletNS.TileLayer | null>(null);
  const [layerMode, setLayerMode] = useState<MapLayerMode>("street");

  useEffect(() => {
    let active = true;
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const init = async () => {
      const L = await import("leaflet");
      if (!active || !containerRef.current) return;

      const map = L.map(containerRef.current, {
        center: [latitude, longitude],
        zoom: 12,
        zoomControl: false,
        scrollWheelZoom: false,
      });

      L.control.zoom({ position: "bottomright" }).addTo(map);

      const tiles = L.tileLayer(TILE_URLS.street, {
        subdomains: ["0", "1", "2", "3"],
        maxZoom: 19,
        attribution: "Map data © Google",
      }).addTo(map);

      const safeRadiusMeters = Math.max(radiusKm, 1) * 1000;
      const circle = L.circle([latitude, longitude], {
        radius: safeRadiusMeters,
        color: "#047857",
        weight: 1.5,
        dashArray: "5 5",
        fillColor: "#10b981",
        fillOpacity: 0.1,
      }).addTo(map);

      const pinIcon = L.divIcon({
        className: "kb-worker-pin",
        html: `<div style="transform: translate(-50%, -50%);">
          <div style="width:16px;height:16px;border-radius:9999px;background:#065f46;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.35);"></div>
        </div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      L.marker([latitude, longitude], { icon: pinIcon })
        .addTo(map)
        .bindTooltip(addressLabel, { direction: "top", offset: [0, -10] });

      map.fitBounds(circle.getBounds(), { padding: [24, 24], maxZoom: 13 });

      mapRef.current = map;
      tileLayerRef.current = tiles;
    };

    void init();

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        tileLayerRef.current = null;
      }
    };
  }, [latitude, longitude, radiusKm, addressLabel]);

  useEffect(() => {
    if (!tileLayerRef.current) return;
    tileLayerRef.current.setUrl(TILE_URLS[layerMode]);
  }, [layerMode]);

  return (
    <div className="relative overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
      <div className="absolute left-3 top-3 z-[400] inline-flex border border-stone-200 bg-white/95 p-0.5 rounded-lg">
        <button
          type="button"
          onClick={() => setLayerMode("street")}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
            layerMode === "street"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          {streetLabel}
        </button>
        <button
          type="button"
          onClick={() => setLayerMode("satellite")}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
            layerMode === "satellite"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          {satelliteLabel}
        </button>
      </div>

      <div ref={containerRef} className="z-0 h-[250px] w-full sm:h-[290px]" />
    </div>
  );
}
