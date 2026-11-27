import L from "leaflet";
import type { ReactNode } from "react";
import { useEffect, useMemo } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import {
  CARTO_BASEMAP_ATTRIBUTION,
  CARTO_BASEMAP_MAX_ZOOM,
  CARTO_BASEMAP_SUBDOMAINS,
  CARTO_VOYAGER_TILE_URL,
  CARTO_POSITRON_TILE_URL,
  CARTO_DARK_TILE_URL,
} from "@/features/locations/cartoBasemap";
import type { GpsLiveState } from "../types";

export type FleetBasemap = "voyager" | "positron" | "dark";
const FLEET_BASEMAP_URLS: Record<FleetBasemap, string> = {
  voyager: CARTO_VOYAGER_TILE_URL,
  positron: CARTO_POSITRON_TILE_URL,
  dark: CARTO_DARK_TILE_URL,
};
const FLEET_BASEMAP_ATTRIBUTIONS: Record<FleetBasemap, string> = {
  voyager: CARTO_BASEMAP_ATTRIBUTION,
  positron: CARTO_BASEMAP_ATTRIBUTION,
  dark: CARTO_BASEMAP_ATTRIBUTION,
};
const FLEET_BASEMAP_MAX_ZOOM: Record<FleetBasemap, number> = {
  voyager: CARTO_BASEMAP_MAX_ZOOM,
  positron: CARTO_BASEMAP_MAX_ZOOM,
  dark: CARTO_BASEMAP_MAX_ZOOM,
};

export type FleetMapVehicle = {
  bookingId: number;
  label: string;
  latitude: number;
  longitude: number;
  state: GpsLiveState;
  /** Tuỳ chọn cho popup/marker tròn — bỏ trống thì vẫn hiển thị đầy đủ cơ bản. */
  speedKmh?: number | null;
  lastUpdatedAt?: string | null;
  bookingCode?: string;
  selected?: boolean;
};

const STATE_COLORS: Record<GpsLiveState, string> = {
  live: "#10b981",
  stale: "#f59e0b",
  ended: "#64748b",
  none: "#64748b",
};

const PLATE_SVG_PATHS = '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>';

/** Marker tròn (chấm xe + biển số luôn hiển thị), tô màu theo trạng thái tín hiệu. */
function fleetMarkerIcon(vehicle: Pick<FleetMapVehicle, "state" | "label">, selected: boolean) {
  const color = selected ? "#7c3aed" : (STATE_COLORS[vehicle.state] ?? STATE_COLORS.none);
  const glow = selected
    ? "0 0 0 6px #ede9fe, 0 4px 12px rgba(15,23,42,.35)"
    : "0 4px 12px rgba(15,23,42,.35)";
  const escapePlate = vehicle.label
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return L.divIcon({
    className: "",
    html: `<span style="display:flex;align-items:center;gap:6px">
      <span style="display:grid;place-items:center;width:${selected ? 44 : 40}px;height:${selected ? 44 : 40}px;border:3px solid #fff;border-radius:9999px;background:${color};box-shadow:${glow}">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${PLATE_SVG_PATHS}</svg>
      </span>
      <span style="background:#fff;border:1px solid ${selected ? "#7c3aed" : "#e4e4e7"};border-radius:8px;padding:2px 8px;font-size:11px;font-weight:800;letter-spacing:.4px;font-family:ui-monospace,monospace;white-space:nowrap;box-shadow:0 1px 3px rgba(15,23,42,.22)">${escapePlate}</span>
    </span>`,
    iconSize: [150, 44],
    iconAnchor: [selected ? 22 : 21, 22],
    popupAnchor: [0, -22],
    tooltipAnchor: [0, -22],
  });
}

/** Ôm toàn bộ ghim trong khung hình mỗi khi danh sách/điểm thay đổi. */
function FitFleet({ points }: { points: [number, number][] }) {
  const map = useMap();
  const key = points.map((point) => `${point[0].toFixed(5)},${point[1].toFixed(5)}`).join("|");
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], Math.max(map.getZoom(), 15));
    } else {
      map.fitBounds(L.latLngBounds(points), { padding: [46, 46], maxZoom: 15 });
    }
  }, [map, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/**
 * Bản đồ nhiều xe đang cho thuê (chủ xe). Marker tròn tô màu theo trạng thái
 * tín hiệu (live/stale/ended/none), biển số luôn hiện, bấm mở popup nhỏ với
 * thông tin nhanh. Xe mất tín hiệu dùng màu vàng để người vận hành chú ý.
 */
export default function FleetTrackingMap({
  vehicles,
  onSelect,
  onOpenDetail,
  openDetailLabel,
  renderPopup,
  className = "",
  basemap = "voyager",
}: {
  vehicles: FleetMapVehicle[];
  onSelect?: (bookingId: number) => void;
  /** Bấm nút trong popup để mở trang theo dõi chi tiết của xe. */
  onOpenDetail?: (bookingId: number) => void;
  openDetailLabel?: string;
  /** Nội dung popup nhỏ — dùng được i18n từ phía page (page giữ state address/fetch). */
  renderPopup?: (vehicle: FleetMapVehicle) => ReactNode;
  className?: string;
  /** Kiểu nền bản đồ (CARTO): voyager · positron (sáng tối giản) · dark (tối). */
  basemap?: FleetBasemap;
}) {
  const points = useMemo<[number, number][]>(
    () => vehicles.map((vehicle) => [vehicle.latitude, vehicle.longitude]),
    [vehicles],
  );
  const center = useMemo<[number, number]>(() => points[0] ?? [16.05, 108.1], [points]);

  return (
    <MapContainer center={center} zoom={points.length > 0 ? 12 : 6} scrollWheelZoom zoomControl={false} className={`relative z-0 ${className}`}>
      <TileLayer
        attribution={FLEET_BASEMAP_ATTRIBUTIONS[basemap]}
        url={FLEET_BASEMAP_URLS[basemap]}
        subdomains={CARTO_BASEMAP_SUBDOMAINS}
        maxZoom={FLEET_BASEMAP_MAX_ZOOM[basemap]}
      />
      <FitFleet points={points} />
      {vehicles.map((vehicle) => (
        <Marker
          key={vehicle.bookingId}
          position={[vehicle.latitude, vehicle.longitude]}
          icon={fleetMarkerIcon(vehicle, Boolean(vehicle.selected))}
          eventHandlers={onSelect ? { click: () => onSelect(vehicle.bookingId) } : undefined}
          zIndexOffset={vehicle.selected ? 1000 : 0}
        >
          <Popup maxWidth={260} minWidth={230} autoPan className="fleet-popup">
            {renderPopup ? renderPopup(vehicle) : (
              <div className="space-y-1 text-xs">
                <p className="font-bold text-slate-900">{vehicle.label}</p>
                {onOpenDetail && openDetailLabel ? (
                  <button
                    type="button"
                    onClick={() => onOpenDetail(vehicle.bookingId)}
                    className="font-semibold text-violet-700 hover:underline"
                  >
                    {openDetailLabel}
                  </button>
                ) : null}
              </div>
            )}
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
