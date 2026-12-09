"use client";

import { useEffect, useRef, useState } from "react";
import { Info, LocateFixed, MapPin, X } from "lucide-react";
import type { LayerGroup, LeafletMouseEvent, Map as LeafletMap } from "leaflet";
import type { MapLocation } from "@/models/shipping";

const peninsulaBounds: [[number, number], [number, number]] = [[1.1, 99.5], [6.8, 104.7]];

function inMapArea(point: MapLocation) {
  return point.latitude >= peninsulaBounds[0][0] && point.latitude <= peninsulaBounds[1][0] &&
    point.longitude >= peninsulaBounds[0][1] && point.longitude <= peninsulaBounds[1][1];
}

export default function DeliveryMap({ destinationKey, latitude, longitude, targetLabel }: {
  destinationKey: string | null;
  latitude: number | null;
  longitude: number | null;
  targetLabel: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const overlays = useRef<LayerGroup | null>(null);
  const [ready, setReady] = useState(false);
  const [manualPin, setManualPin] = useState<{ key: string; point: MapLocation } | null>(null);
  const [position, setPosition] = useState<MapLocation | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const saved = latitude !== null && longitude !== null ? { latitude, longitude } : null;
  const usableSaved = saved && inMapArea(saved) ? saved : null;
  const manual = manualPin?.key === destinationKey ? manualPin.point : null;
  const target = manual ?? usableSaved;
  const targetLatitude = target?.latitude;
  const targetLongitude = target?.longitude;
  const isManual = Boolean(manual);
  const targetDescription = target ? `${targetLabel} ${manual ? "manual pin; confirm it matches the address" : "saved pin"}` : `${targetLabel} coordinates unavailable. Place a pin manually.`;

  useEffect(() => {
    let active = true;
    let map: LeafletMap | null = null;
    let resizeObserver: ResizeObserver | null = null;
    void import("leaflet").then((L) => {
      if (!active || !container.current) return;
      const bounds = L.latLngBounds(peninsulaBounds);
      map = L.map(container.current, { maxBounds: bounds, maxBoundsViscosity: 1 }).setView([3.139, 101.6869], 10);
      mapRef.current = map;
      const tiles = L.tileLayer(process.env.NEXT_PUBLIC_COURIER_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 22,
        maxNativeZoom: 19,
        noWrap: true,
      }).addTo(map);
      const keepViewWithinBounds = () => {
        if (!map) return;
        map.setMinZoom(0);
        map.setMinZoom(map.getBoundsZoom(bounds, true));
        map.panInsideBounds(bounds, { animate: false });
      };
      keepViewWithinBounds();
      map.on("resize", keepViewWithinBounds);
      resizeObserver = new ResizeObserver(() => map?.invalidateSize({ pan: false }));
      resizeObserver.observe(container.current);
      tiles.on("tileerror", () => setMessage({ text: "Some map tiles could not be loaded. You can still use the navigation link.", error: true }));
      setReady(true);
    }).catch(() => { if (active) setMessage({ text: "The map could not be loaded. You can still use the navigation link.", error: true }); });
    return () => { active = false; resizeObserver?.disconnect(); map?.remove(); mapRef.current = null; overlays.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const onClick = (event: LeafletMouseEvent) => {
      if (!destinationKey) { setMessage({ text: "Select a parcel before placing a destination pin.", error: true }); return; }
      const point = { latitude: event.latlng.lat, longitude: event.latlng.lng };
      if (!inMapArea(point)) { setMessage({ text: "Place the destination pin within the Peninsular Malaysia map area.", error: true }); return; }
      setManualPin({ key: destinationKey, point });
      setMessage({ text: "Manual pin placed. Confirm it matches the parcel address.", error: false });
    };
    map.on("click", onClick);
    return () => { map.off("click", onClick); };
  }, [ready, destinationKey]);

  useEffect(() => {
    let active = true;
    const map = mapRef.current;
    if (!ready || !map) return;
    void import("leaflet").then((L) => {
      if (!active || map !== mapRef.current) return;
      overlays.current?.remove();
      const layer = L.layerGroup().addTo(map);
      overlays.current = layer;
      if (targetLatitude !== undefined && targetLongitude !== undefined) {
        L.circleMarker([targetLatitude, targetLongitude], {
          radius: 9, color: "#292923", fillColor: "#ff914d", fillOpacity: 1,
        }).bindTooltip(`${targetLabel} ${isManual ? "(manual pin)" : "(saved pin)"}`).addTo(layer);
      }
      if (position) {
        L.circleMarker([position.latitude, position.longitude], {
          radius: 8, color: "#fff", weight: 3, fillColor: "#2673d9", fillOpacity: 1,
        }).bindTooltip("Your location").addTo(layer);
      }
      if (targetLatitude !== undefined && targetLongitude !== undefined && position) {
        L.polyline([[position.latitude, position.longitude], [targetLatitude, targetLongitude]], {
          color: "#2673d9", weight: 4, dashArray: "8 8",
        }).bindTooltip("Straight-line guide, not road directions").addTo(layer);
        map.fitBounds([[position.latitude, position.longitude], [targetLatitude, targetLongitude]], { padding: [40, 40], maxZoom: 14, animate: false });
      } else if (targetLatitude !== undefined && targetLongitude !== undefined) {
        map.setView([targetLatitude, targetLongitude], 14, { animate: false });
      } else if (position) {
        map.setView([position.latitude, position.longitude], 14, { animate: false });
      }
    }).catch(() => { if (active) setMessage({ text: "Map markers could not be displayed.", error: true }); });
    return () => { active = false; };
  }, [ready, targetLatitude, targetLongitude, position, targetLabel, isManual]);

  function locate() {
    if (!navigator.geolocation) { setMessage({ text: "Your browser does not support location.", error: true }); return; }
    setMessage({ text: "Finding your location…", error: false });
    navigator.geolocation.getCurrentPosition(
      (result) => {
        if (!mapRef.current) return;
        const point = { latitude: result.coords.latitude, longitude: result.coords.longitude };
        if (!inMapArea(point)) {
          setPosition(null);
          setMessage({ text: "Your location is outside the Peninsular Malaysia map area.", error: true });
          return;
        }
        setPosition(point);
        setMessage({ text: "Location found. The dashed line is a straight-line guide, not a road route.", error: false });
      },
      () => setMessage({ text: "Location unavailable or permission denied. You can move the map manually.", error: true }),
      { timeout: 10000, maximumAge: 60000 },
    );
  }

  function pinCentre() {
    const map = mapRef.current;
    if (!map) { setMessage({ text: "The map is not ready yet.", error: true }); return; }
    if (!destinationKey) { setMessage({ text: "Select a parcel before placing a destination pin.", error: true }); return; }
    const center = map.getCenter();
    const point = { latitude: center.lat, longitude: center.lng };
    if (!inMapArea(point)) { setMessage({ text: "Place the destination pin within the Peninsular Malaysia map area.", error: true }); return; }
    setManualPin({ key: destinationKey, point });
    setMessage({ text: "Manual pin placed at the map centre. Confirm it matches the parcel address.", error: false });
  }

  return <div className="relative min-h-0 flex-1 bg-[#e5e8e4] lg:h-full">
    <div ref={container} className="absolute inset-0 z-0 [&_.leaflet-control-zoom]:hidden lg:[&_.leaflet-control-zoom]:block" aria-label="Interactive map; click to place a manual destination pin" />
    {destinationKey && <p className="absolute left-4 top-24 z-[500] hidden max-w-[60%] rounded-xl bg-white p-3 text-xs shadow-lg lg:block">
      {targetDescription}
      {target && position && " Dashed line: straight-line guide, not road directions."}
    </p>}
    {destinationKey && <details className="absolute left-4 top-4 z-[500] lg:hidden">
      <summary aria-label="Map information" className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-xl bg-white shadow-lg [&::-webkit-details-marker]:hidden"><Info size={20} aria-hidden="true" /></summary>
      <p className={`${target && position ? "mt-10" : "mt-2"} max-w-56 rounded-xl bg-white p-3 text-xs shadow-lg`}>{targetDescription}</p>
    </details>}
    {target && position && <p className="absolute left-4 top-16 z-[500] rounded-lg bg-white px-2 py-1 text-xs shadow-lg lg:hidden">Straight line, not road directions</p>}
    <div className="absolute bottom-8 left-4 z-[500] flex flex-wrap gap-2">
      <button type="button" onClick={locate} aria-label="Use my location" title="Use my location" className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl bg-white p-3 text-sm font-semibold shadow-lg"><LocateFixed size={20} aria-hidden="true" /><span className="hidden lg:inline">Use my location</span></button>
      <button type="button" onClick={pinCentre} aria-label="Pin map centre" title="Pin map centre" className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl bg-white p-3 text-sm font-semibold shadow-lg"><MapPin size={20} aria-hidden="true" /><span className="hidden lg:inline">Pin map centre</span></button>
    </div>
    {message && <div role={message.error ? "alert" : "status"} className={message.error ? "absolute bottom-24 left-4 right-4 z-[500] flex max-w-md items-start gap-2 rounded-xl bg-white p-3 text-sm shadow-lg" : "sr-only lg:not-sr-only lg:absolute lg:bottom-24 lg:left-4 lg:right-4 lg:z-[500] lg:max-w-md lg:rounded-xl lg:bg-white lg:p-3 lg:text-sm lg:shadow-lg"}>
      <span className="flex-1">{message.text}</span>
      {message.error && <button type="button" onClick={() => setMessage(null)} aria-label="Dismiss map message" className="shrink-0 rounded p-1"><X size={16} aria-hidden="true" /></button>}
    </div>}
  </div>;
}
