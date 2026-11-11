import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { createPortal } from "react-dom";
import { MapContainer, Marker, Popup, TileLayer, useMap, ZoomControl } from "react-leaflet";
import { Expand, ExternalLink, X } from "lucide-react";
import {
  CARTO_BASEMAP_ATTRIBUTION,
  CARTO_BASEMAP_MAX_ZOOM,
  CARTO_BASEMAP_SUBDOMAINS,
  CARTO_VOYAGER_TILE_URL,
} from "@/features/locations/cartoBasemap";

export type LocationMapProps = {
  latitude: number;
  longitude: number;
  title?: string;
  address?: string;
  googleMapsUrl?: string;
  className?: string;
};

const vehicleMarkerIcon = L.divIcon({
  className: "",
  html: `
 <span style="
 position:relative;
 display:flex;
 width:38px;
 height:46px;
 align-items:center;
 justify-content:center;
 ">
 <span style="
 position:absolute;
 left:50%;
 bottom:2px;
 width:28px;
 height:10px;
 transform:translateX(-50%);
 border-radius:9999px;
 background:rgba(15,23,42,0.18);
 filter:blur(2px);
 "></span>
 <svg width="34" height="43" viewBox="0 0 42 52" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:relative;filter:drop-shadow(0 12px 18px rgba(15,23,42,0.24));">
 <path d="M21 50C21 50 38 31.9 38 18.8C38 9.3 30.4 2 21 2C11.6 2 4 9.3 4 18.8C4 31.9 21 50 21 50Z" fill="url(#pinGradient)" stroke="white" stroke-width="4"/>
 <circle cx="21" cy="19" r="7" fill="white"/>
 <defs>
 <linearGradient id="pinGradient" x1="7" y1="6" x2="37" y2="42" gradientUnits="userSpaceOnUse">
 <stop stop-color="#7c3aed"/>
 <stop offset="0.58" stop-color="#a855f7"/>
 <stop offset="1" stop-color="#ec4899"/>
 </linearGradient>
 </defs>
 </svg>
 </span>
 `,
  iconSize: [38, 46],
  iconAnchor: [19, 43],
  popupAnchor: [0, -40],
});

function MapResize({ tick }: { tick: number }) {
  const map = useMap();

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      map.invalidateSize();
    }, 80);

    return () => window.clearTimeout(timeoutId);
  }, [map, tick]);

  return null;
}

function LocationMapCanvas({
  position,
  title,
  address,
  className,
  zoom,
  resizeTick,
  zoomControl = true,
  scrollWheelZoom = false,
}: {
  position: [number, number];
  title: string;
  address?: string;
  className: string;
  zoom: number;
  resizeTick: number;
  zoomControl?: boolean;
  scrollWheelZoom?: boolean;
}) {
  return (
    <MapContainer
      center={position}
      zoom={zoom}
      scrollWheelZoom={scrollWheelZoom}
      zoomControl={false}
      zoomAnimation={false}
      fadeAnimation={false}
      markerZoomAnimation={false}
      className={`relative z-0 ${className}`}
    >
      <MapResize tick={resizeTick} />
      {zoomControl && <ZoomControl position="topleft" />}
      <TileLayer
        attribution={CARTO_BASEMAP_ATTRIBUTION}
        url={CARTO_VOYAGER_TILE_URL}
        subdomains={CARTO_BASEMAP_SUBDOMAINS}
        maxZoom={CARTO_BASEMAP_MAX_ZOOM}
      />
      <Marker position={position} icon={vehicleMarkerIcon}>
        <Popup>
          <div className="space-y-1">
            <p className="font-medium text-text-primary">{title}</p>
            {address && <p className="text-xs text-text-secondary">{address}</p>}
          </div>
        </Popup>
      </Marker>
    </MapContainer>
  );
}

export default function VehicleLocationMap({
  latitude,
  longitude,
  title,
  address,
  googleMapsUrl,
  className = "",
}: LocationMapProps) {
  const { t } = useTranslation("common");
  const mapTitle = title ?? t("locationMap.defaultTitle");
  const position = useMemo<[number, number]>(() => [latitude, longitude], [latitude, longitude]);
  const [isExpanded, setIsExpanded] = useState(false);
  const expandedMap = isExpanded && typeof document !== "undefined"
    ? createPortal(
        <div className="fixed inset-0 z-[9999] grid place-items-center bg-slate-950/55 p-4">
          <div className="flex h-[78vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-surface-card shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-ui-border px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-text-primary">{mapTitle}</p>
                {address && <p className="truncate text-xs text-text-muted">{address}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {googleMapsUrl && (
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-ui-border px-3 py-2 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-base hover:text-text-primary"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {t("locationMap.openGoogleMaps")}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-primary"
                  title={t("locationMap.close")}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="relative z-0 min-h-0 flex-1 overflow-hidden">
              <LocationMapCanvas
                position={position}
                title={mapTitle}
                address={address}
                className="h-full w-full"
                zoom={17}
                resizeTick={1}
                scrollWheelZoom
              />
            </div>
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <>
      <div className={["relative z-0 isolate overflow-hidden rounded-xl border border-violet-100 bg-surface-subtle shadow-sm", className].join(" ")}>
        {!isExpanded && (
          <LocationMapCanvas
            position={position}
            title={mapTitle}
            address={address}
            className="h-full w-full"
            zoom={16}
            resizeTick={0}
          />
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[900] h-20 bg-gradient-to-b from-violet-900/10 to-transparent" />
        <button
          type="button"
          onClick={() => setIsExpanded(true)}
          className="absolute right-3 top-3 z-[1100] inline-flex h-9 w-9 items-center justify-center rounded-lg border border-violet-200 bg-surface-card text-violet-700 shadow-md hover:bg-violet-50"
          title={t("locationMap.expand")}
        >
          <Expand className="h-4 w-4" />
        </button>
      </div>
      {expandedMap}
    </>
  );
}
