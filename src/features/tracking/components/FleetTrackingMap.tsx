import L from "leaflet";
import { useEffect, useMemo } from "react";
import { MapContainer, Marker, Popup, TileLayer, Tooltip, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import {
  CARTO_BASEMAP_ATTRIBUTION,
  CARTO_BASEMAP_MAX_ZOOM,
  CARTO_BASEMAP_SUBDOMAINS,
  CARTO_VOYAGER_TILE_URL,
} from "@/features/locations/cartoBasemap";
import { vehicleIcon } from "./VehicleTrackingMap";
import type { GpsLiveState } from "../types";

export type FleetMapVehicle = {
  bookingId: number;
  label: string;
  latitude: number;
  longitude: number;
  state: GpsLiveState;
  selected?: boolean;
};

/** Ôm toàn bộ ghim trong khung hình mỗi khi danh sách/điểm thay đổi. */
function FitFleet({ points }: { points: [number, number][] }) {
  const map = useMap();
  const key = points.map((point) => `${point[0].toFixed(5)},${point[1].toFixed(5)}`).join("|");
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], Math.max(map.getZoom(), 15));
    } else {
      map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 15 });
    }
  }, [map, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/**
 * Bản đồ nhiều xe đang cho thuê (chủ xe): mỗi ghim mở chi tiết khi bấm.
 * Xe mất tín hiệu/không chia sẻ dùng màu đỏ/xám để nổi bật.
 */
export default function FleetTrackingMap({
  vehicles,
  onSelect,
  onOpenDetail,
  openDetailLabel,
  className = "",
}: {
  vehicles: FleetMapVehicle[];
  onSelect?: (bookingId: number) => void;
  /** Bấm nút trong popup để mở trang theo dõi của xe. */
  onOpenDetail?: (bookingId: number) => void;
  openDetailLabel?: string;
  className?: string;
}) {
  const points = useMemo<[number, number][]>(
    () => vehicles.map((vehicle) => [vehicle.latitude, vehicle.longitude]),
    [vehicles],
  );
  const center = useMemo<[number, number]>(() => points[0] ?? [16.05, 108.1], [points]);

  return (
    <MapContainer center={center} zoom={points.length > 0 ? 12 : 6} scrollWheelZoom zoomControl={false} className={`relative z-0 ${className}`}>
      <TileLayer
        attribution={CARTO_BASEMAP_ATTRIBUTION}
        url={CARTO_VOYAGER_TILE_URL}
        subdomains={CARTO_BASEMAP_SUBDOMAINS}
        maxZoom={CARTO_BASEMAP_MAX_ZOOM}
      />
      <FitFleet points={points} />
      {vehicles.map((vehicle) => (
        <Marker
          key={vehicle.bookingId}
          position={[vehicle.latitude, vehicle.longitude]}
          icon={vehicleIcon(vehicle.state)}
          eventHandlers={onSelect ? { click: () => onSelect(vehicle.bookingId) } : undefined}
          zIndexOffset={vehicle.selected ? 1000 : 0}
        >
          <Tooltip direction="top" offset={[0, -20]}>
            {vehicle.label}
          </Tooltip>
          {onOpenDetail && openDetailLabel ? (
            <Popup>
              <div className="space-y-1 text-xs">
                <p className="font-bold text-text-primary">{vehicle.label}</p>
                <button
                  type="button"
                  onClick={() => onOpenDetail(vehicle.bookingId)}
                  className="font-semibold text-brand-700 hover:underline"
                >
                  {openDetailLabel}
                </button>
              </div>
            </Popup>
          ) : null}
        </Marker>
      ))}
    </MapContainer>
  );
}
