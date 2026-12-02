import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Fragment, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import ScooterLoading from "@/components/common/ScooterLoading";
import {
  CARTO_BASEMAP_ATTRIBUTION,
  CARTO_BASEMAP_MAX_ZOOM,
  CARTO_BASEMAP_SUBDOMAINS,
  CARTO_VOYAGER_TILE_URL,
} from "@/features/locations/cartoBasemap";
import { aiFilterMapPublicVehicles, getPublicMapVehicles } from "@/features/vehicles/services/publicVehicleService";
import type { PublicVehicleAiSearchFilters, VehicleListItemResponse } from "@/features/vehicles/types";

type LocatedVehicle = VehicleListItemResponse & { latitude: number; longitude: number };
type SearchParams = Record<string, string | number | boolean | undefined>;
type Center = { latitude: number; longitude: number } | null;
type MarkerRefs = MutableRefObject<Map<number, L.Marker>>;

const MAX_MAP_VEHICLES = 300;
const MAP_CACHE_TTL_MS = 2 * 60 * 1000;
const MAP_CACHE_LIMIT = 10;
const SPIDERFY_ZOOM = 16;
const CLUSTER_CELL_WIDTH = 132;
const CLUSTER_CELL_HEIGHT = 92;
type MapResult = { items: VehicleListItemResponse[]; totalCount: number };
type MapCacheEntry = { result?: MapResult; promise?: Promise<MapResult>; expiresAt: number };
const mapResultCache = new Map<string, MapCacheEntry>();

function readMapCache(key: string) {
  const entry = mapResultCache.get(key);
  if (entry && (entry.promise || entry.expiresAt > Date.now())) return entry;
  mapResultCache.delete(key);
  return undefined;
}

function saveMapCache(key: string, result: MapResult) {
  mapResultCache.delete(key);
  mapResultCache.set(key, { result, expiresAt: Date.now() + MAP_CACHE_TTL_MS });
  while (mapResultCache.size > MAP_CACHE_LIMIT) {
    mapResultCache.delete(mapResultCache.keys().next().value!);
  }
}

function fetchMapResult(key: string, params: SearchParams, aiQuery: string, aiFilters: PublicVehicleAiSearchFilters) {
  const cached = readMapCache(key);
  if (cached?.result) return Promise.resolve(cached.result);
  if (cached?.promise) return cached.promise;

  const promise = aiQuery
    ? aiFilterMapPublicVehicles({ query: aiQuery, currentFilters: aiFilters, sortBy: String(params.sortBy || ""), page: 1, pageSize: MAX_MAP_VEHICLES })
      .then((response) => {
        if (!response?.result) throw new Error("Missing AI map results");
        return response.result;
      })
    : getPublicMapVehicles(params);
  const pending = promise.then((result) => {
    if (mapResultCache.get(key)?.promise === pending) saveMapCache(key, result);
    return result;
  }).catch((error: unknown) => {
    if (mapResultCache.get(key)?.promise === pending) mapResultCache.delete(key);
    throw error;
  });
  mapResultCache.set(key, { promise: pending, expiresAt: 0 });
  return pending;
}

// Same Lucide Car/Bike shapes used by OwnerVehicleAddPage, kept as SVG markup for Leaflet's divIcon.
function lucideSvg(paths: string, size: number, strokeWidth = 2) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}
const carPaths = '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>';
const bikePaths = '<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>';
const pickupIcon = L.divIcon({
  className: "",
  html: '<span style="display:block;width:14px;height:14px;border:2px solid white;border-radius:50%;background:#0891b2;box-shadow:0 0 0 2px #0891b2"></span>',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
  popupAnchor: [0, -10],
});
const centerDotIcon = L.divIcon({
  className: "",
  html: '<span style="display:block;width:10px;height:10px;border:3px solid #7c3aed;border-radius:50%;background:#fff;box-shadow:0 0 0 3px #7c3aed2e"></span>',
  iconSize: [10, 10],
  iconAnchor: [5, 5],
});

function isLocated(vehicle: VehicleListItemResponse): vehicle is LocatedVehicle {
  return vehicle.latitude !== null && vehicle.longitude !== null
    && Number.isFinite(vehicle.latitude) && Number.isFinite(vehicle.longitude)
    && Math.abs(vehicle.latitude) <= 90 && Math.abs(vehicle.longitude) <= 180;
}

function formatPrice(price: number, locale: string, symbol: string) {
  return `${new Intl.NumberFormat(locale).format(Math.round(price))}${symbol}`;
}

function formatCompactPrice(price: number, locale: string) {
  if (price >= 1_000_000) {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(price / 1_000_000)}tr`;
  }
  return `${Math.round(price / 1000)}K`;
}

function vehiclePinIcon(vehicle: LocatedVehicle, selected: boolean, priceLabel: string, dimmed: boolean) {
  const vehicleSvg = vehicle.vehicleType === "Motorbike" ? lucideSvg(bikePaths, 17) : lucideSvg(carPaths, 17);
  const accent = selected ? "#f59e0b" : "#7c3aed";
  const ink = selected ? "#b45309" : "#6d28d9";
  return L.divIcon({
    className: "",
    html: `<span style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 4px 7px #1e1b4b4d);opacity:${dimmed ? 0.35 : 1}">
      <span style="display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 10px;background:#fff;border:2px solid ${accent};border-radius:11px;color:${ink};font:700 12px system-ui,sans-serif;white-space:nowrap">${vehicleSvg}<span>${priceLabel}</span></span>
      <span style="width:10px;height:10px;margin-top:-5px;background:#fff;border-right:2px solid ${accent};border-bottom:2px solid ${accent};transform:rotate(45deg);border-radius:0 0 2px 0"></span>
    </span>`,
    iconSize: [140, 52],
    iconAnchor: [70, 46],
    popupAnchor: [0, -40],
  });
}

function clusterIcon(count: number, priceRange: string, selected: boolean, dimmed: boolean) {
  const accent = selected ? "#f59e0b" : "#7c3aed";
  const ink = selected ? "#b45309" : "#6d28d9";
  return L.divIcon({
    className: "",
    html: `<span style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 6px 10px #1e1b4b59);opacity:${dimmed ? 0.35 : 1}">
      <span style="position:relative;display:block;width:58px;height:46px">
        <span style="position:absolute;inset:0;border:2px solid #7c3aed;border-radius:12px;background:#fff;transform:rotate(-8deg) translate(-3px,2px);opacity:.9"></span>
        <span style="position:absolute;inset:0;border:2px solid #7c3aed;border-radius:12px;background:#fff;transform:rotate(6deg) translate(3px,1px);opacity:.95"></span>
        <span style="position:absolute;inset:0;display:grid;place-items:center;border:2px solid ${accent};border-radius:12px;background:#fff;color:${ink}">${lucideSvg(carPaths, 20)}</span>
        <span style="position:absolute;right:-8px;top:-8px;min-width:20px;height:20px;padding:0 4px;border:2px solid #fff;border-radius:999px;background:#5b21b6;color:#fff;font:700 10px system-ui,sans-serif;display:grid;place-items:center">${count}</span>
      </span>
      <span style="margin-top:3px;padding:2px 7px;border-radius:6px;background:${selected ? "#92400e" : "#5b21b6"};color:#fff;font:700 10px system-ui,sans-serif;white-space:nowrap">${priceRange}</span>
    </span>`,
    iconSize: [118, 78],
    iconAnchor: [59, 46],
  });
}

function FitResults({ vehicles, center, radiusKm }: { vehicles: LocatedVehicle[]; center: Center; radiusKm: number }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.fitBounds(L.latLng(center.latitude, center.longitude).toBounds(radiusKm * 2000), { padding: [24, 24], maxZoom: 14 });
    } else if (vehicles.length > 0) {
      map.fitBounds(L.latLngBounds(vehicles.map((vehicle) => [vehicle.latitude, vehicle.longitude])),
        { paddingTopLeft: [64, 100], paddingBottomRight: [64, 96], maxZoom: 13 });
    }
  }, [map, vehicles, center, radiusKm]);
  return null;
}

function FocusVehicle({ vehicle, request, markerRefs }: { vehicle: LocatedVehicle | null; request: number; markerRefs: MarkerRefs }) {
  const map = useMap();
  useEffect(() => {
    if (!vehicle || request <= 0) return;
    const marker = markerRefs.current.get(vehicle.id);
    const target = marker?.getLatLng() ?? L.latLng(vehicle.latitude, vehicle.longitude);
    map.setView(target, Math.max(map.getZoom(), 17));
    // Zooming regroups markers, so wait for the remounted marker before opening its popup.
    let attempts = 0;
    let timer = 0;
    const openWhenReady = () => {
      const current = markerRefs.current.get(vehicle.id);
      if (current?.getElement()) {
        current.openPopup();
        return;
      }
      if (attempts++ < 20) timer = window.setTimeout(openWhenReady, 100);
    };
    timer = window.setTimeout(openWhenReady, 160);
    return () => window.clearTimeout(timer);
  }, [map, vehicle, request, markerRefs]);
  return null;
}

function WheelZoomModifier() {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    const handleWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      map.setZoom(map.getZoom() + (event.deltaY < 0 ? 1 : -1));
    };
    container.addEventListener("wheel", handleWheel, { passive: false });
    return () => container.removeEventListener("wheel", handleWheel);
  }, [map]);
  return null;
}

function VehiclePopup({ vehicle, queryString }: { vehicle: LocatedVehicle; queryString: string }) {
  const { t, i18n } = useTranslation("vehicleList");
  const locale = i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN";
  const currencySymbol = t("common:currencySymbol");
  const typeLabel = vehicle.vehicleType === "Motorbike" ? t("common:motorbike") : t("common:car");
  const price = vehicle.averageDailyPrice ?? vehicle.pricePerDay;
  const detailTarget = `/vehicle/${vehicle.id}${queryString ? `?${queryString}` : ""}`;

  return (
    <div className="w-[268px]">
      {vehicle.featuredImage
        ? <img src={vehicle.featuredImage} alt="" className="h-[142px] w-full object-cover" />
        : <div className="grid h-[142px] w-full place-items-center bg-violet-100 text-sm font-semibold text-violet-700">{typeLabel}</div>}
      <div className="space-y-1 p-3">
        <p className="text-sm font-semibold text-text-primary">{vehicle.brandName} {vehicle.modelName} · {vehicle.year}</p>
        <p className="text-xs text-text-muted">{typeLabel}{vehicle.areaName ? ` · ${vehicle.areaName}` : ""}</p>
        <p className="pt-0.5 text-base font-bold text-violet-700">{t("map.perDay", { price: formatPrice(price, locale, currencySymbol) })}</p>
        {vehicle.totalDynamicPrice != null && (
          <p className="text-xs text-text-secondary">{t("map.totalRental", { amount: formatPrice(vehicle.totalDynamicPrice, locale, currencySymbol) })}</p>
        )}
        {vehicle.securityDepositAmount > 0 && (
          <p className="text-xs text-text-muted">{t("map.deposit", { percent: vehicle.depositPercent, amount: formatPrice(vehicle.securityDepositAmount, locale, currencySymbol) })}</p>
        )}
        {vehicle.distanceKm != null && (
          <p className="text-xs text-text-muted">{t("map.distanceFromPickup", { distance: vehicle.distanceKm.toFixed(1) })}</p>
        )}
        <Link to={detailTarget} className="mt-1 inline-flex h-9 items-center justify-center rounded-md bg-violet-700 px-3 text-xs font-semibold !text-white">
          {t("common:viewVehicle")}
        </Link>
      </div>
    </div>
  );
}

function VehicleMarker({ vehicle, position, selected, dimmed, priceLabel, queryString, onSelect, markerRefs }: {
  vehicle: LocatedVehicle;
  position: L.LatLngExpression;
  selected: boolean;
  dimmed: boolean;
  priceLabel: string;
  queryString: string;
  onSelect: (id: number) => void;
  markerRefs: MarkerRefs;
}) {
  return (
    <Marker
      position={position}
      icon={vehiclePinIcon(vehicle, selected, priceLabel, dimmed)}
      ref={(instance) => {
        if (instance) markerRefs.current.set(vehicle.id, instance);
        else markerRefs.current.delete(vehicle.id);
      }}
      eventHandlers={{ click: () => onSelect(vehicle.id) }}
    >
      <Popup minWidth={268} maxWidth={268}>
        <VehiclePopup vehicle={vehicle} queryString={queryString} />
      </Popup>
    </Marker>
  );
}

function PriceMarkers({ vehicles, queryString, selectedVehicleId, clusterIds, onSelect, onClusterSelect, markerRefs }: {
  vehicles: LocatedVehicle[];
  queryString: string;
  selectedVehicleId: number | null;
  clusterIds: number[] | null;
  onSelect: (id: number) => void;
  onClusterSelect: (ids: number[]) => void;
  markerRefs: MarkerRefs;
}) {
  const { t, i18n } = useTranslation("vehicleList");
  const locale = i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN";
  const currencySymbol = t("common:currencySymbol");
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  useEffect(() => {
    const sync = () => setZoom(map.getZoom());
    // Initial fitBounds can run before this component's zoomend listener is attached.
    const frame = window.requestAnimationFrame(sync);
    map.on("zoomend", sync);
    return () => { window.cancelAnimationFrame(frame); map.off("zoomend", sync); };
  }, [map]);

  const groups = useMemo(() => {
    const cells = new Map<string, LocatedVehicle[]>();
    for (const vehicle of vehicles) {
      const point = map.project([vehicle.latitude, vehicle.longitude], zoom);
      const key = `${Math.floor(point.x / CLUSTER_CELL_WIDTH)}:${Math.floor(point.y / CLUSTER_CELL_HEIGHT)}`;
      const cell = cells.get(key);
      if (cell) cell.push(vehicle);
      else cells.set(key, [vehicle]);
    }
    return [...cells.entries()];
  }, [map, vehicles, zoom]);

  return groups.map(([key, group]) => {
    const latitude = group.reduce((sum, vehicle) => sum + vehicle.latitude, 0) / group.length;
    const longitude = group.reduce((sum, vehicle) => sum + vehicle.longitude, 0) / group.length;
    const priceOf = (vehicle: LocatedVehicle) => vehicle.averageDailyPrice ?? vehicle.pricePerDay;

    if (group.length > 1 && zoom < SPIDERFY_ZOOM) {
      const prices = group.map(priceOf);
      const priceRange = `${formatCompactPrice(Math.min(...prices), locale)} – ${formatCompactPrice(Math.max(...prices), locale)}`;
      const active = clusterIds?.some((id) => group.some((vehicle) => vehicle.id === id)) ?? false;
      const dimmed = clusterIds != null && !group.some((vehicle) => clusterIds.includes(vehicle.id));
      // Anchor on the grid cell center so neighbouring cluster icons never collide.
      const [column, row] = key.split(":").map(Number);
      const cellPosition = map.unproject(L.point((column + 0.5) * CLUSTER_CELL_WIDTH, (row + 0.5) * CLUSTER_CELL_HEIGHT), zoom);
      return (
        <Marker key={key} position={cellPosition} icon={clusterIcon(group.length, priceRange, active, dimmed)}
          zIndexOffset={500}
          eventHandlers={{ click: () => {
            onClusterSelect(group.map((vehicle) => vehicle.id));
            const size = map.getSize();
            map.fitBounds(L.latLngBounds(group.map((vehicle) => [vehicle.latitude, vehicle.longitude] as [number, number])), {
              paddingTopLeft: [Math.min(120, Math.round(size.x * 0.15)), Math.min(170, Math.round(size.y * 0.3))],
              paddingBottomRight: [Math.min(120, Math.round(size.x * 0.15)), Math.min(120, Math.round(size.y * 0.2))],
              maxZoom: SPIDERFY_ZOOM,
            });
          } }} />
      );
    }

    if (group.length > 1) {
      const centerPoint = map.project([latitude, longitude], zoom);
      const radius = group.length === 2 ? 82 : 96;
      return (
        <Fragment key={key}>
          <Marker position={[latitude, longitude]} icon={centerDotIcon} interactive={false} />
          {group.map((vehicle, index) => {
            const angle = (Math.PI * 2 * index) / group.length - Math.PI / 2;
            const position = map.unproject(centerPoint.add([Math.cos(angle) * radius, Math.sin(angle) * radius]), zoom);
            return (
              <Fragment key={vehicle.id}>
                <Polyline positions={[[latitude, longitude], position]}
                  pathOptions={{ color: "#a855f7", weight: 2, dashArray: "4 4", opacity: 0.65 }} interactive={false} />
                <VehicleMarker vehicle={vehicle} position={position}
                  selected={vehicle.id === selectedVehicleId}
                  dimmed={clusterIds != null && !clusterIds.includes(vehicle.id)}
                  priceLabel={formatPrice(priceOf(vehicle), locale, currencySymbol)}
                  queryString={queryString} onSelect={onSelect} markerRefs={markerRefs} />
              </Fragment>
            );
          })}
        </Fragment>
      );
    }

    const vehicle = group[0];
    return (
      <VehicleMarker key={vehicle.id} vehicle={vehicle} position={[vehicle.latitude, vehicle.longitude]}
        selected={vehicle.id === selectedVehicleId}
        dimmed={clusterIds != null && !clusterIds.includes(vehicle.id)}
        priceLabel={formatPrice(priceOf(vehicle), locale, currencySymbol)}
        queryString={queryString} onSelect={onSelect} markerRefs={markerRefs} />
    );
  });
}

function MapControls({ mapRef, vehicles }: { mapRef: MutableRefObject<L.Map | null>; vehicles: LocatedVehicle[] }) {
  const { t } = useTranslation("vehicleList");
  const buttonClass = "grid h-9 w-9 place-items-center border-b border-ui-border text-text-secondary transition hover:bg-surface-subtle hover:text-violet-700 dark:border-ui-border dark:text-text-muted";
  const fitAll = () => {
    const map = mapRef.current;
    if (!map || vehicles.length === 0) return;
    map.fitBounds(L.latLngBounds(vehicles.map((vehicle) => [vehicle.latitude, vehicle.longitude] as [number, number])),
      { paddingTopLeft: [64, 100], paddingBottomRight: [64, 96], maxZoom: 15 });
  };
  return (
    <div className="absolute bottom-3 right-3 z-[800] flex flex-col overflow-hidden rounded-lg border border-ui-border bg-surface-card shadow-md dark:border-ui-border dark:bg-surface-elevated">
      <button type="button" className={buttonClass} onClick={() => mapRef.current?.zoomIn()} aria-label={t("map.zoomIn")} title={t("map.zoomIn")}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14" /></svg>
      </button>
      <button type="button" className={buttonClass} onClick={() => mapRef.current?.zoomOut()} aria-label={t("map.zoomOut")} title={t("map.zoomOut")}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14" /></svg>
      </button>
      <button type="button" className={buttonClass} onClick={fitAll} aria-label={t("map.fitAll")} title={t("map.fitAll")}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M3 16v3a2 2 0 0 0 2 2h3" /></svg>
      </button>
    </div>
  );
}

export default function VehicleSearchMap({ params, aiQuery, aiFilters, aiSearching, aiSearchVersion, aiPreview, center, pickupAddress, radiusKm, queryString }: {
  params: SearchParams;
  aiQuery: string;
  aiFilters: PublicVehicleAiSearchFilters;
  aiSearching: boolean;
  aiSearchVersion: number;
  aiPreview: MapResult | null;
  center: Center;
  pickupAddress: string;
  radiusKm: number;
  queryString: string;
}) {
  const { t, i18n } = useTranslation("vehicleList");
  const locale = i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN";
  const currencySymbol = t("common:currencySymbol");
  const mapCenter = center
    && Number.isFinite(center.latitude) && Number.isFinite(center.longitude)
    && Math.abs(center.latitude) <= 90 && Math.abs(center.longitude) <= 180
    ? center : null;
  const mapRef = useRef<L.Map | null>(null);
  const markerRefs = useRef(new Map<number, L.Marker>());
  const [vehicles, setVehicles] = useState<LocatedVehicle[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [retryVersion, setRetryVersion] = useState(0);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(null);
  const [clusterIds, setClusterIds] = useState<number[] | null>(null);
  const [focusTarget, setFocusTarget] = useState<LocatedVehicle | null>(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const selectedRowRef = useRef<HTMLDivElement | null>(null);
  const cacheKey = useMemo(() => aiQuery
    ? JSON.stringify(["ai", aiQuery, aiFilters, params.sortBy ?? "", aiSearchVersion])
    : JSON.stringify(["filter", params]), [aiQuery, aiFilters, params, aiSearchVersion]);

  useEffect(() => {
    selectedRowRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selectedVehicleId]);

  useEffect(() => {
    if (aiSearching) { setError(false); return; }
    const completePreview = aiQuery && aiPreview && aiPreview.totalCount <= aiPreview.items.length
      ? aiPreview : null;
    if (completePreview) saveMapCache(cacheKey, completePreview);
    const cached = completePreview ?? readMapCache(cacheKey)?.result;
    const immediate = cached ?? (aiQuery ? aiPreview : null);
    if (immediate) {
      setVehicles(immediate.items.filter(isLocated));
      setTotalCount(immediate.totalCount);
      setHasLoaded(true);
    }
    setLoading(!cached);
    setError(false);
    setSelectedVehicleId(null);
    setClusterIds(null);
    setFocusTarget(null);
    if (cached) return;

    let active = true;
    const timer = window.setTimeout(() => {
      void fetchMapResult(cacheKey, params, aiQuery, aiFilters)
        .then((result) => {
          if (!active) return;
          setVehicles(result.items.filter(isLocated));
          setTotalCount(result.totalCount);
          setHasLoaded(true);
        })
        .catch(() => { if (active) setError(true); })
        .finally(() => { if (active) setLoading(false); });
    }, aiQuery ? 0 : 300);
    return () => { active = false; window.clearTimeout(timer); };
  }, [cacheKey, params, aiQuery, aiFilters, aiSearching, aiPreview, retryVersion]);

  const isBusy = loading || aiSearching;
  const railVehicles = clusterIds ? vehicles.filter((vehicle) => clusterIds.includes(vehicle.id)) : vehicles;
  const typeLabel = (vehicle: LocatedVehicle) => vehicle.vehicleType === "Motorbike" ? t("common:motorbike") : t("common:car");

  function selectFromList(vehicle: LocatedVehicle) {
    setSelectedVehicleId(vehicle.id);
    setFocusTarget(vehicle);
    setFocusRequest((current) => current + 1);
  }

  return (
    <div className="relative isolate z-0 overflow-hidden rounded-xl border border-ui-border bg-surface-card dark:border-ui-border dark:bg-surface-elevated">
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border-b border-ui-border px-4 py-3 text-sm text-red-600 dark:border-ui-border"><p>{t("map.loadError")}</p><button type="button" onClick={() => setRetryVersion(version => version + 1)} className="rounded-md border border-ui-border px-3 py-2 font-semibold text-text-primary hover:bg-surface-subtle">{t("common:retry")}</button></div>}
      <div className="flex flex-col lg:h-[calc(100dvh-420px)] lg:min-h-[480px] lg:max-h-[900px] lg:flex-row">
        <aside aria-label={t("map.listTitle")} className="order-2 flex min-h-0 flex-col border-t border-ui-border dark:border-ui-border lg:order-1 lg:w-[400px] lg:shrink-0 lg:border-r lg:border-t-0">
          <div className="flex items-center justify-between gap-2 border-b border-ui-border px-4 py-3 dark:border-ui-border">
            <p className="text-sm font-semibold text-text-primary dark:text-white">{t("map.listTitle")}</p>
            <span className="inline-flex items-center gap-2 text-xs text-text-muted dark:text-text-muted">
              {isBusy && hasLoaded && <span role="status" aria-label={t("results.updating")}><LoadingSpinner variant="inline" className="h-4 w-4" /></span>}
              {hasLoaded && t("map.mapCount", { located: vehicles.length, total: totalCount })}
            </span>
          </div>

          {clusterIds && (
            <div className="mx-3 mt-3 flex items-start gap-2 rounded-lg border border-violet-200 bg-violet-50 p-2.5 dark:border-violet-500/30 dark:bg-violet-500/10">
              <svg className="mt-0.5 h-4 w-4 shrink-0 text-violet-700 dark:text-violet-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="5" y="5" width="9" height="9" rx="2" /><rect x="10" y="10" width="9" height="9" rx="2" />
              </svg>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-violet-900 dark:text-violet-200">{t("map.selectedCluster", { total: railVehicles.length })}</p>
                <p className="text-[11px] text-violet-700 dark:text-violet-300">{t("map.selectedClusterHint")}</p>
              </div>
              <button type="button" onClick={() => setClusterIds(null)}
                className="shrink-0 rounded-md border border-violet-200 bg-white px-2 py-1 text-[11px] font-semibold text-violet-700 transition hover:bg-violet-100 dark:border-violet-500/40 dark:bg-transparent dark:text-violet-200">
                {t("map.showAllVehicles")}
              </button>
            </div>
          )}

          <div aria-busy={isBusy} {...(isBusy && hasLoaded ? { inert: "" } : {})} className={`max-h-[58vh] min-h-0 flex-1 space-y-2 overflow-y-auto p-3 lg:max-h-none ${isBusy && hasLoaded ? "pointer-events-none opacity-60" : ""}`}>
            {isBusy && !hasLoaded && !error && <ScooterLoading size="md" className="min-h-[280px] lg:min-h-[360px]" />}
            {railVehicles.map((vehicle) => {
              const selected = vehicle.id === selectedVehicleId;
              return (
                <div key={vehicle.id} ref={selected ? selectedRowRef : undefined}
                  className={`rounded-xl border p-2 transition-colors ${selected
                    ? "border-violet-500 bg-violet-50 dark:border-violet-400 dark:bg-violet-500/15"
                    : "border-ui-border bg-surface-card hover:border-violet-200 dark:border-ui-border dark:bg-surface-elevated"}`}>
                  <button type="button" onClick={() => selectFromList(vehicle)}
                    className="flex w-full items-stretch gap-3 text-left"
                    aria-label={t("map.viewLocationAria", { title: `${vehicle.brandName} ${vehicle.modelName}` })}>
                    {vehicle.featuredImage
                      ? <img src={vehicle.featuredImage} alt="" loading="lazy" className="h-[84px] w-28 shrink-0 rounded-lg object-cover" />
                      : <span className="grid h-[84px] w-28 shrink-0 place-items-center rounded-lg bg-violet-100 text-xs font-semibold text-violet-700">{typeLabel(vehicle)}</span>}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-text-primary dark:text-white">{vehicle.brandName} {vehicle.modelName}</span>
                        <span className="shrink-0 rounded bg-violet-100 px-1 py-0.5 text-[10px] font-bold uppercase text-violet-700 dark:bg-violet-500/20 dark:text-violet-200">{typeLabel(vehicle)}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-text-muted dark:text-text-muted">{vehicle.year}{vehicle.areaName ? ` · ${vehicle.areaName}` : ""}</span>
                      <span className="mt-1 block text-sm font-bold text-violet-700 dark:text-violet-300">
                        {t("map.perDay", { price: formatPrice(vehicle.averageDailyPrice ?? vehicle.pricePerDay, locale, currencySymbol) })}
                      </span>
                      {vehicle.securityDepositAmount > 0 && (
                        <span className="mt-0.5 block text-[11px] text-text-muted dark:text-text-muted">
                          {t("map.deposit", { percent: vehicle.depositPercent, amount: formatPrice(vehicle.securityDepositAmount, locale, currencySymbol) })}
                        </span>
                      )}
                    </span>
                  </button>
                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-ui-border pt-2 text-xs dark:border-ui-border">
                    <span className="truncate text-text-muted dark:text-text-muted">
                      {vehicle.distanceKm != null
                        ? t("map.distanceFromPickup", { distance: vehicle.distanceKm.toFixed(1) })
                        : t("map.totalRental", { amount: formatPrice(vehicle.totalDynamicPrice ?? vehicle.pricePerDay, locale, currencySymbol) })}
                    </span>
                    <Link to={`/vehicle/${vehicle.id}${queryString ? `?${queryString}` : ""}`}
                      className="shrink-0 font-semibold text-violet-700 hover:underline dark:text-violet-300">{t("map.viewDetails")}</Link>
                  </div>
                </div>
              );
            })}
            {!isBusy && !error && railVehicles.length === 0 && <p className="px-2 py-4 text-sm text-text-secondary">{t("map.empty")}</p>}
          </div>
        </aside>

        <div className="relative order-1 min-h-0 lg:order-2 lg:flex-1">
          <MapContainer
            ref={mapRef}
            center={mapCenter ? [mapCenter.latitude, mapCenter.longitude] : [16.05, 108.1]}
            zoom={mapCenter ? 11 : 6}
            zoomControl={false}
            scrollWheelZoom={false}
            className="relative z-0 h-[46vh] min-h-[360px] w-full lg:h-full lg:min-h-0"
          >
            <TileLayer attribution={CARTO_BASEMAP_ATTRIBUTION} url={CARTO_VOYAGER_TILE_URL}
              subdomains={CARTO_BASEMAP_SUBDOMAINS} maxZoom={CARTO_BASEMAP_MAX_ZOOM} />
            <WheelZoomModifier />
            {mapCenter && <Circle center={[mapCenter.latitude, mapCenter.longitude]} radius={radiusKm * 1000}
              pathOptions={{ color: "#7c3aed", fillColor: "#a78bfa", fillOpacity: 0.07, weight: 2 }} />}
            {mapCenter && <Marker position={[mapCenter.latitude, mapCenter.longitude]} icon={pickupIcon} zIndexOffset={1000}>
              <Popup>
                <p className="font-semibold text-text-primary">{t("map.pickupPoint")}</p>
                {pickupAddress && <p className="text-xs text-text-secondary">{pickupAddress}</p>}
              </Popup>
            </Marker>}
            <FitResults vehicles={vehicles} center={mapCenter} radiusKm={radiusKm} />
            <FocusVehicle vehicle={focusTarget} request={focusRequest} markerRefs={markerRefs} />
            <PriceMarkers vehicles={vehicles} queryString={queryString}
              selectedVehicleId={selectedVehicleId} clusterIds={clusterIds}
              onSelect={setSelectedVehicleId} onClusterSelect={setClusterIds} markerRefs={markerRefs} />
          </MapContainer>
          <MapControls mapRef={mapRef} vehicles={vehicles} />

          {hasLoaded && <span className="pointer-events-none absolute left-3 top-3 z-[800] inline-flex items-center gap-2 rounded-full border border-ui-border bg-surface-card/95 px-3 py-1.5 text-xs font-semibold text-text-secondary shadow-sm dark:border-ui-border dark:bg-surface-elevated/95 dark:text-text-muted">
            {t("map.mapCount", { located: vehicles.length, total: totalCount })}
          </span>}

          {clusterIds && (
            <span className="absolute left-1/2 top-3 z-[800] hidden -translate-x-1/2 items-center gap-2 rounded-full bg-violet-900 px-3 py-1.5 text-xs font-semibold text-white shadow-lg sm:inline-flex">
              {t("map.selectedCluster", { total: railVehicles.length })}
              <button type="button" onClick={() => setClusterIds(null)}
                className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white transition hover:bg-white/25">
                {t("map.clearSelection")}
              </button>
            </span>
          )}

          <span className="absolute bottom-3 left-3 z-[800] hidden items-center gap-1.5 rounded-full border border-ui-border bg-surface-card/95 px-3 py-1.5 text-[11px] text-text-muted shadow-sm dark:border-ui-border dark:bg-surface-elevated/95 dark:text-text-muted sm:inline-flex">
            {t("map.wheelHintScroll")} · <kbd className="rounded border border-ui-border bg-surface-subtle px-1 text-[10px] font-semibold dark:border-ui-border dark:bg-surface-base">Ctrl</kbd> {t("map.wheelHintZoom")}
          </span>

          {!mapCenter && (
            <span className="absolute left-3 top-12 z-[800] rounded-md bg-surface-card/95 px-2 py-1 text-[11px] text-text-muted shadow-sm dark:bg-surface-elevated/95 dark:text-text-muted">
              {t("map.choosePickupForRadius")}
            </span>
          )}
        </div>
      </div>
      {totalCount > MAX_MAP_VEHICLES && <p className="border-t border-ui-border px-4 py-2 text-xs text-text-muted dark:border-ui-border">{t("map.limitNotice", { max: MAX_MAP_VEHICLES })}</p>}
    </div>
  );
}
