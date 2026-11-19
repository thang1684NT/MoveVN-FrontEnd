import L from "leaflet";
import { useEffect, useMemo } from "react";
import { MapContainer, Marker, Polyline, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import {
  CARTO_BASEMAP_ATTRIBUTION,
  CARTO_BASEMAP_MAX_ZOOM,
  CARTO_BASEMAP_SUBDOMAINS,
  CARTO_VOYAGER_TILE_URL,
} from "@/features/locations/cartoBasemap";
import type { GpsLiveState } from "../types";

const STATE_COLORS: Record<GpsLiveState, string> = {
  live: "#7c3aed",
  stale: "#dc2626",
  ended: "#64748b",
  none: "#64748b",
};

export function vehicleIcon(state: GpsLiveState, historical = false) {
  const color = historical ? "#f59e0b" : STATE_COLORS[state] ?? STATE_COLORS.none;
  return L.divIcon({
    className: "",
    html: `
      <span style="
        display:flex;
        align-items:center;
        justify-content:center;
        width:42px;
        height:42px;
        border:3px solid white;
        border-radius:9999px;
        background:${color};
        box-shadow:0 4px 12px rgba(15,23,42,0.35);
      ">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>
        </svg>
      </span>
    `,
    iconSize: [42, 42],
    iconAnchor: [21, 21],
  });
}

/** Đưa bản đồ về vị trí xe mới mỗi khi có điểm SignalR. */
function FollowVehicle({ position, state }: { position: [number, number] | null; state: GpsLiveState }) {
  const map = useMap();
  useEffect(() => {
    if (!position) return;
    map.flyTo(position, Math.max(map.getZoom(), 15), { duration: 0.6 });
  }, [map, position?.[0], position?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const timeoutId = window.setTimeout(() => map.invalidateSize(), 120);
    return () => window.clearTimeout(timeoutId);
  }, [map, state]);
  return null;
}

/** Vẽ các đoạn polyline lộ trình (đã tách gap) và fitBounds lần đầu. */
function RouteLines({ paths }: { paths: [number, number][][] }) {
  const map = useMap();
  useEffect(() => {
    const points = paths.flat();
    if (points.length < 2) return;
    map.fitBounds(L.latLngBounds(points), { padding: [32, 32] });
  }, [map, paths.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {paths
        .filter((path) => path.length >= 2)
        .map((path, index) => (
          <Polyline
            key={index}
            positions={path}
            pathOptions={{ color: "#7c3aed", weight: 4, opacity: 0.85 }}
          />
        ))}
    </>
  );
}

export default function VehicleTrackingMap({
  position,
  state,
  paths,
  historical = false,
  className = "",
}: {
  position: { latitude: number; longitude: number } | null;
  state: GpsLiveState;
  /** Các đoạn lộ trình (tùy chọn) — dùng khi xem lại; gap không nối thẳng. */
  paths?: [number, number][][];
  /** Đang xem lại một mốc trong quá khứ: ghim màu hổ phách thay vì màu trạng thái. */
  historical?: boolean;
  className?: string;
}) {
  const center = useMemo<[number, number]>(
    () => (position ? [position.latitude, position.longitude] : [16.05, 108.1]),
    [position?.latitude, position?.longitude], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const markerPosition = useMemo<[number, number] | null>(
    () => (position ? [position.latitude, position.longitude] : null),
    [position?.latitude, position?.longitude], // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <MapContainer
      center={center}
      zoom={position ? 16 : 6}
      scrollWheelZoom
      zoomControl={false}
      className={`relative z-0 ${className}`}
    >
      <TileLayer
        attribution={CARTO_BASEMAP_ATTRIBUTION}
        url={CARTO_VOYAGER_TILE_URL}
        subdomains={CARTO_BASEMAP_SUBDOMAINS}
        maxZoom={CARTO_BASEMAP_MAX_ZOOM}
      />
      <FollowVehicle position={markerPosition} state={state} />
      {paths && paths.length > 0 && <RouteLines paths={paths} />}
      {markerPosition && <Marker position={markerPosition} icon={vehicleIcon(state, historical)} />}
    </MapContainer>
  );
}
