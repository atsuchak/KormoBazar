"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type * as LeafletNS from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Language } from "@/data/landingContent";

export interface SelectedGeoLocation {
  latitude: number;
  longitude: number;
  address?: string;
}

interface SearchResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

interface LocationPickerMapProps {
  lang: Language;
  initialLocation: { latitude: number; longitude: number } | null;
  onSelectLocation: (loc: SelectedGeoLocation) => void;
}

const DEFAULT_CENTER: [number, number] = [23.8103, 90.4125];
const DEFAULT_ZOOM = 12;
const VERIFIED_ZOOM = 16;

type MapLayerMode = "street" | "satellite";

const TILE_URLS: Record<MapLayerMode, string> = {
  street: "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}",
  satellite: "https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}",
};

function createPinIcon(L: typeof LeafletNS): LeafletNS.DivIcon {
  return L.divIcon({
    className: "kormobazar-map-pin",
    html: `<div style="transform: translate(-50%, -100%); filter: drop-shadow(0 3px 6px rgba(15,23,42,0.35));">
      <svg width="34" height="42" viewBox="0 0 34 42" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M17 0C7.611 0 0 7.611 0 17C0 29.75 17 42 17 42C17 42 34 29.75 34 17C34 7.611 26.389 0 17 0Z" fill="#dc2626"/>
        <circle cx="17" cy="17" r="6.5" fill="#ffffff"/>
      </svg>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

async function reverseGeocode(
  lat: number,
  lng: number,
  lang: Language
): Promise<string | undefined> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=${
        lang === "bn" ? "bn,en" : "en"
      }`,
      { headers: { Accept: "application/json" } }
    );
    if (!res.ok) return undefined;
    const data = (await res.json()) as { display_name?: string };
    return data.display_name;
  } catch {
    return undefined;
  }
}

export function LocationPickerMap({
  lang,
  initialLocation,
  onSelectLocation,
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const markerRef = useRef<LeafletNS.Marker | null>(null);
  const tileLayerRef = useRef<LeafletNS.TileLayer | null>(null);
  const leafletRef = useRef<typeof LeafletNS | null>(null);
  const onSelectRef = useRef(onSelectLocation);

  const [layerMode, setLayerMode] = useState<MapLayerMode>("street");
  const [searchText, setSearchText] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [locatingGps, setLocatingGps] = useState(false);
  const [mapNotice, setMapNotice] = useState<string | null>(null);

  const langRef = useRef(lang);

  useEffect(() => {
    onSelectRef.current = onSelectLocation;
  }, [onSelectLocation]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  /** Tells the new place at once, so nobody can send the old one. The address follows, unless the pin has moved again. */
  const pick = useCallback((latitude: number, longitude: number) => {
    onSelectRef.current({ latitude, longitude });
    void reverseGeocode(latitude, longitude, langRef.current).then((address) => {
      const pin = markerRef.current?.getLatLng();
      if (address && pin?.lat === latitude && pin.lng === longitude) onSelectRef.current({ latitude, longitude, address });
    });
  }, []);

  useEffect(() => {
    let active = true;
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const init = async () => {
      const L = await import("leaflet");
      if (!active || !containerRef.current) return;
      leafletRef.current = L;

      const startCenter: [number, number] = initialLocation
        ? [initialLocation.latitude, initialLocation.longitude]
        : DEFAULT_CENTER;
      const startZoom = initialLocation ? VERIFIED_ZOOM : DEFAULT_ZOOM;

      const map = L.map(containerRef.current, {
        center: startCenter,
        zoom: startZoom,
        zoomControl: false,
      });
      L.control.zoom({ position: "bottomright" }).addTo(map);

      const tiles = L.tileLayer(TILE_URLS.street, {
        subdomains: ["0", "1", "2", "3"],
        maxZoom: 20,
        attribution: "Map data © Google",
      }).addTo(map);

      const placeMarker = (lat: number, lng: number, shouldReverse: boolean) => {
        if (markerRef.current) {
          markerRef.current.setLatLng([lat, lng]);
        } else {
          const marker = L.marker([lat, lng], {
            icon: createPinIcon(L),
            draggable: true,
          }).addTo(map);
          marker.on("dragend", () => {
            setMapNotice(null);
            const { lat, lng } = marker.getLatLng();
            pick(lat, lng);
          });
          markerRef.current = marker;
        }

        if (shouldReverse) pick(lat, lng);
      };

      if (initialLocation) {
        placeMarker(initialLocation.latitude, initialLocation.longitude, false);
      }

      map.on("click", (e: LeafletNS.LeafletMouseEvent) => {
        setSearchResults([]);
        setMapNotice(null);
        placeMarker(e.latlng.lat, e.latlng.lng, true);
      });

      mapRef.current = map;
      tileLayerRef.current = tiles;
    };

    void init();

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
        tileLayerRef.current = null;
      }
    };
    // Map initializes once; initialLocation updates are handled in the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!initialLocation || !mapRef.current || !leafletRef.current) return;
    const { latitude, longitude } = initialLocation;
    mapRef.current.setView([latitude, longitude], VERIFIED_ZOOM);

    if (markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
    } else {
      const L = leafletRef.current;
      const marker = L.marker([latitude, longitude], {
        icon: createPinIcon(L),
        draggable: true,
      }).addTo(mapRef.current);
      marker.on("dragend", () => {
        setMapNotice(null);
        const { lat, lng } = marker.getLatLng();
        pick(lat, lng);
      });
      markerRef.current = marker;
    }
  }, [initialLocation, pick]);

  useEffect(() => {
    if (!tileLayerRef.current) return;
    tileLayerRef.current.setUrl(TILE_URLS[layerMode]);
  }, [layerMode]);

  const moveToPoint = (lat: number, lng: number, address?: string) => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;

    map.flyTo([lat, lng], VERIFIED_ZOOM, { duration: 0.7 });

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else {
      const marker = L.marker([lat, lng], {
        icon: createPinIcon(L),
        draggable: true,
      }).addTo(map);
      marker.on("dragend", () => {
        setMapNotice(null);
        const { lat, lng } = marker.getLatLng();
        pick(lat, lng);
      });
      markerRef.current = marker;
    }

    onSelectLocation({ latitude: lat, longitude: lng, address });
  };

  const handleSearch = async () => {
    const query = searchText.trim();
    if (!query) return;

    setSearching(true);
    setMapNotice(null);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=bd&limit=5&q=${encodeURIComponent(
          query
        )}`,
        { headers: { Accept: "application/json" } }
      );
      if (!res.ok) throw new Error("Search failed");
      const results = (await res.json()) as SearchResult[];
      setSearchResults(results);
      if (results.length === 0) {
        setMapNotice(
          lang === "bn"
            ? "এই নামে কোনো এলাকা পাওয়া যায়নি। ম্যাপে সরাসরি ক্লিক করে পিন বসান।"
            : "No matching place found. Click directly on the map to drop the pin."
        );
      }
    } catch {
      setMapNotice(
        lang === "bn"
          ? "লোকেশন সার্চ করা যায়নি। ম্যাপে সরাসরি ক্লিক করুন।"
          : "Location search failed. Please click directly on the map."
      );
    } finally {
      setSearching(false);
    }
  };

  const handleUseCurrentGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setMapNotice(
        lang === "bn"
          ? "আপনার ব্রাউজারে GPS লোকেশন সাপোর্ট করে না।"
          : "Geolocation is not supported by your browser."
      );
      return;
    }

    setLocatingGps(true);
    setMapNotice(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const addr = await reverseGeocode(lat, lng, langRef.current);
        moveToPoint(lat, lng, addr);
        setLocatingGps(false);
      },
      () => {
        setLocatingGps(false);
        setMapNotice(
          lang === "bn"
            ? "GPS অনুমতি পাওয়া যায়নি। ব্রাউজার সেটিংস থেকে লোকেশন অনুমতি দিন অথবা ম্যাপে ক্লিক করুন।"
            : "Location permission denied. Enable GPS permission or click on the map."
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-3">
      {/* Search + GPS Bar */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleSearch();
              }
            }}
            placeholder={
              lang === "bn"
                ? "এলাকা বা ঠিকানা খুঁজুন (যেমন: মিরপুর ১০, ঢাকা)"
                : "Search area or address (e.g. Mirpur 10, Dhaka)"
            }
            className="h-13 w-full rounded-xl border border-ink/20 bg-white pl-4 pr-24 text-base text-ink outline-none transition-colors placeholder:text-ink-soft focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700"
          />
          <button
            type="button"
            onClick={() => void handleSearch()}
            disabled={searching}
            className="absolute inset-y-1 right-1 rounded-lg px-4 text-base font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:opacity-60"
          >
            {searching ? "..." : lang === "bn" ? "খুঁজুন" : "Search"}
          </button>

          {searchResults.length > 0 && (
            <div className="absolute left-0 right-0 top-full z-[500] mt-1.5 max-h-52 overflow-y-auto rounded-2xl border border-ink/10 bg-white p-1.5 shadow-xl shadow-ink/15">
              {searchResults.map((item) => (
                <button
                  key={item.place_id}
                  type="button"
                  onClick={() => {
                    const lat = Number(item.lat);
                    const lng = Number(item.lon);
                    setSearchResults([]);
                    setSearchText(item.display_name);
                    moveToPoint(lat, lng, item.display_name);
                  }}
                  className="block min-h-12 w-full rounded-[10px] px-3 py-2 text-left text-base leading-6 text-ink hover:bg-ink/5 focus-visible:bg-ink/5 focus-visible:outline-none"
                >
                  {item.display_name}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleUseCurrentGps}
          disabled={locatingGps}
          className="inline-flex h-13 shrink-0 items-center justify-center gap-2 rounded-xl border border-ink/20 bg-white px-4 text-base font-medium text-ink transition-colors hover:border-ink/40 focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:opacity-60"
        >
          <svg className="h-5 w-5 text-emerald-800" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
            />
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <span>
            {locatingGps
              ? lang === "bn"
                ? "খোঁজা হচ্ছে..."
                : "Locating..."
              : lang === "bn"
                ? "বর্তমান লোকেশন"
                : "Use My GPS"}
          </span>
        </button>
      </div>

      {mapNotice && (
        <p className="rounded-xl bg-amber-100 px-4 py-3 text-base leading-6 text-amber-950">
          {mapNotice}
        </p>
      )}

      {/* Map Container */}
      <div className="relative overflow-hidden isolate rounded-2xl border border-ink/10 bg-ink/5">
        <div className="absolute left-3 top-3 z-[400] inline-flex rounded-xl bg-white p-1 shadow-md">
          <button
            type="button"
            onClick={() => setLayerMode("street")}
            className={`h-10 rounded-[10px] px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-emerald-700 ${
              layerMode === "street" ? "bg-emerald-700 text-white" : "text-ink-soft hover:text-ink"
            }`}
          >
            {lang === "bn" ? "ম্যাপ" : "Map"}
          </button>
          <button
            type="button"
            onClick={() => setLayerMode("satellite")}
            className={`h-10 rounded-[10px] px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-emerald-700 ${
              layerMode === "satellite" ? "bg-emerald-700 text-white" : "text-ink-soft hover:text-ink"
            }`}
          >
            {lang === "bn" ? "স্যাটেলাইট" : "Satellite"}
          </button>
        </div>

        <div ref={containerRef} className="z-0 h-[340px] w-full sm:h-[380px] lg:h-[clamp(360px,42vh,520px)]" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm leading-5 text-ink-soft">
        <span>
          {lang === "bn"
            ? "ম্যাপে ক্লিক করুন অথবা পিন টেনে লোকেশন ঠিক করুন।"
            : "Click on the map or drag the pin to set your location."}
        </span>
      </div>
    </div>
  );
}
