import L from "leaflet";
import { useEffect } from "react";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import {
  CARTO_BASEMAP_ATTRIBUTION,
  CARTO_BASEMAP_MAX_ZOOM,
  CARTO_BASEMAP_SUBDOMAINS,
  CARTO_DARK_TILE_URL,
  CARTO_POSITRON_TILE_URL,
  CARTO_VOYAGER_TILE_URL,
} from "@/features/locations/cartoBasemap";
import { PlaybackEngine, type PlaybackEngineHooks } from "./playbackEngine";
import "./playback.css";

export type PlaybackBasemap = "voyager" | "positron" | "dark";

const BASEMAP_URLS: Record<PlaybackBasemap, string> = {
  voyager: CARTO_VOYAGER_TILE_URL,
  positron: CARTO_POSITRON_TILE_URL,
  dark: CARTO_DARK_TILE_URL,
};

/**
 * Tạo PlaybackEngine 1 lần khi map sẵn sàng. ResizeObserver để map tự
 * invalidateSize khi layout đổi (bật/tắt chế độ mở to, thu gọn playbar...).
 * hooks/onReady phải ổn định (useCallback) — cố tình bỏ khỏi deps.
 */
function EngineBootstrap({ hooks, onReady }: { hooks: PlaybackEngineHooks; onReady: (engine: PlaybackEngine) => void }) {
  const map = useMap();
  useEffect(() => {
    const engine = new PlaybackEngine(map, hooks);
    const zoom = L.control.zoom({ position: "topleft" });
    zoom.addTo(map);
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    onReady(engine);
    return () => {
      observer.disconnect();
      zoom.remove();
      engine.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);
  return null;
}

/**
 * Bản đồ phát lại hành trình: TileLayer đổi basemap reactive,
 * engine chạy imperative bên dưới (marker/polyline/camera mỗi frame).
 */
export default function PlaybackMap({
  basemap,
  hooks,
  onReady,
}: {
  basemap: PlaybackBasemap;
  hooks: PlaybackEngineHooks;
  onReady: (engine: PlaybackEngine) => void;
}) {
  return (
    <MapContainer
      center={[16.05, 108.1]}
      zoom={6}
      zoomControl={false}
      scrollWheelZoom
      className="relative z-0 h-full w-full"
    >
      <TileLayer
        attribution={CARTO_BASEMAP_ATTRIBUTION}
        url={BASEMAP_URLS[basemap]}
        subdomains={CARTO_BASEMAP_SUBDOMAINS}
        maxZoom={CARTO_BASEMAP_MAX_ZOOM}
      />
      <EngineBootstrap hooks={hooks} onReady={onReady} />
    </MapContainer>
  );
}
