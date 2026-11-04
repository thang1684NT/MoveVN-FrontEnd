import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import LoadingSpinner from "@/components/common/LoadingSpinner";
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

const MAX_MAP_VEHICLES = 300;
const MAP_CACHE_TTL_MS = 2 * 60 * 1000;
const MAP_CACHE_LIMIT = 10;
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
const carSvg = lucideSvg('<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>', 30);
const bikeSvg = lucideSvg('<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>', 30);
const pickupIcon = L.divIcon({
  className: "",
  html: '<span style="display:block;width:14px;height:14px;border:2px solid white;border-radius:50%;background:#0891b2;box-shadow:0 0 0 1px #0891b2"></span>',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
  popupAnchor: [0, -10],
});

function isLocated(vehicle: VehicleListItemResponse): vehicle is LocatedVehicle {
  return vehicle.latitude !== null && vehicle.longitude !== null
    && Number.isFinite(vehicle.latitude) && Number.isFinite(vehicle.longitude)
    && Math.abs(vehicle.latitude) <= 90 && Math.abs(vehicle.longitude) <= 180;
}

function formatPrice(price: number, locale: string, symbol: string) {
  return `${new Intl.NumberFormat(locale).format(Math.round(price))}${symbol}`;
}

function markerIcon(vehicle: LocatedVehicle, selected: boolean, priceLabel: string) {
  const vehicleSvg = vehicle.vehicleType === "Motorbike" ? bikeSvg : carSvg;
  return L.divIcon({
    className: "",
    html: `<span style="display:flex;align-items:center;flex-direction:column;width:124px;filter:drop-shadow(0 4px 7px #1e1b4b55)"><span style="display:grid;place-items:center;width:50px;height:46px;border:2px solid ${selected ? "#f59e0b" : "#7c3aed"};border-radius:16px;background:white;color:${selected ? "#b45309" : "#7c3aed"}">${vehicleSvg}</span><span style="margin-top:3px;white-space:nowrap;border-radius:8px;background:${selected ? "#92400e" : "#5b21b6"};color:white;padding:4px 7px;font:700 11px sans-serif">${priceLabel}</span></span>`,
    iconSize: [124, 72],
    iconAnchor: [62, 23],
    popupAnchor: [0, -22],
  });
}

function clusterIcon(selected: boolean, countLabel: string) {
  return L.divIcon({
    className: "",
    html: `<span style="position:relative;display:grid;place-items:center;width:52px;height:48px;border:2px solid ${selected ? "#f59e0b" : "#7c3aed"};border-radius:16px;background:white;color:${selected ? "#b45309" : "#7c3aed"};box-shadow:0 4px 10px #1e1b4b55">${carSvg}<span style="position:absolute;right:-12px;top:-10px;border:1px solid #fff;border-radius:7px;background:#5b21b6;color:#fff;padding:2px 5px;font:700 10px sans-serif">${countLabel}</span></span>`,
    iconSize: [52, 48],
    iconAnchor: [26, 24],
  });
}

function FitResults({ vehicles, center, radiusKm }: { vehicles: LocatedVehicle[]; center: Center; radiusKm: number }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.fitBounds(L.latLng(center.latitude, center.longitude).toBounds(radiusKm * 2000), { padding: [24, 24], maxZoom: 14 });
    } else if (vehicles.length > 0) {
      map.fitBounds(L.latLngBounds(vehicles.map((vehicle) => [vehicle.latitude, vehicle.longitude])), { padding: [32, 32], maxZoom: 13 });
    }
  }, [map, vehicles, center, radiusKm]);
  return null;
}

function FocusVehicle({ vehicle, request }: { vehicle: LocatedVehicle | null; request: number }) {
  const map = useMap();
  useEffect(() => {
    if (vehicle && request > 0) map.setView([vehicle.latitude, vehicle.longitude], Math.max(map.getZoom(), 17));
  }, [map, vehicle, request]);
  return null;
}

function PriceMarkers({ vehicles, queryString, selectedVehicleId, onSelect }: {
  vehicles: LocatedVehicle[];
  queryString: string;
  selectedVehicleId: number | null;
  onSelect: (id: number) => void;
}) {
  const { t, i18n } = useTranslation("vehicleList");
  const locale = i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN";
  const currencySymbol = t("common:currencySymbol");
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  const perDay = (price: number) => t("map.perDay", { price: formatPrice(price ?? 0, locale, currencySymbol) });

  const groups = useMemo(() => {
    const cells = new Map<string, LocatedVehicle[]>();
    for (const vehicle of vehicles) {
      const point = map.project([vehicle.latitude, vehicle.longitude], zoom);
      const key = `${Math.floor(point.x / 90)}:${Math.floor(point.y / 58)}`;
      const cell = cells.get(key);
      if (cell) cell.push(vehicle);
      else cells.set(key, [vehicle]);
    }
    return [...cells.entries()];
  }, [map, vehicles, zoom]);

  return groups.map(([key, group]) => {
    const latitude = group.reduce((sum, vehicle) => sum + vehicle.latitude, 0) / group.length;
    const longitude = group.reduce((sum, vehicle) => sum + vehicle.longitude, 0) / group.length;
    if (group.length > 1) {
      return (
        <Marker key={key} position={[latitude, longitude]}
          icon={clusterIcon(group.some((vehicle) => vehicle.id === selectedVehicleId), String(group.length))}
          eventHandlers={{ click: () => {
            if (zoom < 18) map.setView([latitude, longitude], Math.min(zoom + 2, 18));
            else onSelect(group[0].id);
          } }}>
          {zoom >= 18 && <Popup minWidth={220}>
            <div className="max-h-64 space-y-2 overflow-y-auto">
              <p className="font-semibold">{t("map.vehiclesAtLocation", { total: group.length })}</p>
              {group.map((vehicle) => <Link key={vehicle.id}
                to={`/vehicle/${vehicle.id}${queryString ? `?${queryString}` : ""}`}
                className="block rounded-md border border-ui-border p-2 text-sm text-violet-700">
                {vehicle.brandName} {vehicle.modelName} · {perDay(vehicle.averageDailyPrice ?? vehicle.pricePerDay)}
              </Link>)}
            </div>
          </Popup>}
        </Marker>
      );
    }

    const vehicle = group[0];
    return (
      <Marker key={vehicle.id} position={[vehicle.latitude, vehicle.longitude]}
        icon={markerIcon(vehicle, vehicle.id === selectedVehicleId, perDay(vehicle.averageDailyPrice ?? vehicle.pricePerDay))}
        eventHandlers={{ click: () => onSelect(vehicle.id) }}>
        <Popup minWidth={230}>
          <div className="w-56 space-y-2">
            {vehicle.featuredImage && <img src={vehicle.featuredImage} alt="" className="h-28 w-full rounded-md object-cover" />}
            <p className="font-semibold text-text-primary">{vehicle.brandName} {vehicle.modelName}</p>
            <p className="text-sm font-semibold text-violet-700">{perDay(vehicle.averageDailyPrice ?? vehicle.pricePerDay)}</p>
            {vehicle.totalDynamicPrice != null && <p className="text-xs text-text-secondary">{t("map.totalRental", { amount: formatPrice(vehicle.totalDynamicPrice, locale, currencySymbol) })}</p>}
            {vehicle.distanceKm != null && <p className="text-xs text-text-secondary">{t("map.distanceFromPickup", { distance: vehicle.distanceKm.toFixed(1) })}</p>}
            <Link to={`/vehicle/${vehicle.id}${queryString ? `?${queryString}` : ""}`} className="inline-block rounded-md bg-violet-700 px-3 py-2 text-xs font-semibold !text-white">{t("common:viewVehicle")}</Link>
          </div>
        </Popup>
      </Marker>
    );
  });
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
  const [vehicles, setVehicles] = useState<LocatedVehicle[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(null);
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
    if (aiSearching) return;
    const completePreview = aiQuery && aiPreview && aiPreview.totalCount <= aiPreview.items.length
      ? aiPreview : null;
    if (completePreview) saveMapCache(cacheKey, completePreview);
    const cached = completePreview ?? readMapCache(cacheKey)?.result;
    const immediate = cached ?? (aiQuery ? aiPreview : null);
    setVehicles(immediate?.items.filter(isLocated) ?? []);
    setTotalCount(immediate?.totalCount ?? 0);
    setLoading(!cached && (!aiPreview || aiPreview.totalCount > aiPreview.items.length));
    setError(false);
    setSelectedVehicleId(null);
    setFocusTarget(null);
    if (cached) return;

    let active = true;
    const timer = window.setTimeout(() => {
      void fetchMapResult(cacheKey, params, aiQuery, aiFilters)
        .then((result) => {
          if (!active) return;
          setVehicles(result.items.filter(isLocated));
          setTotalCount(result.totalCount);
        })
        .catch(() => { if (active) setError(true); })
        .finally(() => { if (active) setLoading(false); });
    }, aiQuery ? 0 : 300);
    return () => { active = false; window.clearTimeout(timer); };
  }, [cacheKey, params, aiQuery, aiFilters, aiSearching, aiPreview]);

  function selectFromList(vehicle: LocatedVehicle) {
    setSelectedVehicleId(vehicle.id);
    setFocusTarget(vehicle);
    setFocusRequest((current) => current + 1);
  }

  return (
    <div className="relative isolate z-0 overflow-hidden rounded-xl border border-ui-border bg-surface-card dark:border-ui-border dark:bg-surface-elevated">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ui-border px-4 py-3 text-sm dark:border-ui-border">
        <span className="font-semibold">{t("map.mapTitle")} {loading && <LoadingSpinner className="ml-2 inline-block h-4 w-4" />}</span>
        <span className="text-text-muted dark:text-text-muted">{t("map.mapCount", { located: vehicles.length, total: totalCount })}</span>
      </div>
      {error && <p className="px-4 py-2 text-sm text-red-600">{t("map.loadError")}</p>}
      {!mapCenter && <p className="px-4 py-2 text-xs text-text-muted">{t("map.choosePickupForRadius")}</p>}
      <div className="grid lg:h-[72vh] lg:min-h-[560px] lg:max-h-[820px] lg:grid-cols-2">
        <div className="min-h-0 min-w-0">
          <MapContainer center={mapCenter ? [mapCenter.latitude, mapCenter.longitude] : [16.05, 108.1]} zoom={mapCenter ? 11 : 6}
            className="relative z-0 h-[46vh] min-h-[360px] w-full lg:h-full lg:min-h-0" scrollWheelZoom>
            <TileLayer attribution={CARTO_BASEMAP_ATTRIBUTION} url={CARTO_VOYAGER_TILE_URL}
              subdomains={CARTO_BASEMAP_SUBDOMAINS} maxZoom={CARTO_BASEMAP_MAX_ZOOM} />
            {mapCenter && <Circle center={[mapCenter.latitude, mapCenter.longitude]} radius={radiusKm * 1000}
              pathOptions={{ color: "#7c3aed", fillColor: "#a78bfa", fillOpacity: 0.07, weight: 2 }} />}
            {mapCenter && <Marker position={[mapCenter.latitude, mapCenter.longitude]} icon={pickupIcon} zIndexOffset={1000}>
              <Popup>
                <p className="font-semibold text-text-primary">{t("map.pickupPoint")}</p>
                {pickupAddress && <p className="text-xs text-text-secondary">{pickupAddress}</p>}
              </Popup>
            </Marker>}
            <FitResults vehicles={vehicles} center={mapCenter} radiusKm={radiusKm} />
            <FocusVehicle vehicle={focusTarget} request={focusRequest} />
            <PriceMarkers vehicles={vehicles} queryString={queryString}
              selectedVehicleId={selectedVehicleId} onSelect={setSelectedVehicleId} />
          </MapContainer>
        </div>
        <div className="flex min-h-0 flex-col border-t border-ui-border dark:border-ui-border lg:border-l lg:border-t-0">
          <div className="border-b border-ui-border px-4 py-3 dark:border-ui-border">
            <p className="font-semibold text-text-primary dark:text-white">{t("map.listTitle")}</p>
            <p className="text-xs text-text-muted dark:text-text-muted">{t("map.listHint")}</p>
          </div>
          <div className="max-h-[58vh] min-h-0 flex-1 space-y-2 overflow-y-auto p-3 lg:max-h-none">
            {vehicles.map((vehicle) => {
              const selected = vehicle.id === selectedVehicleId;
              return (
                <div key={vehicle.id} ref={selected ? selectedRowRef : undefined}
                  className={`rounded-xl border p-2 transition-colors ${selected
                    ? "border-violet-500 bg-violet-50 dark:bg-violet-500/15"
                    : "border-ui-border bg-surface-card hover:border-violet-200 dark:border-ui-border dark:bg-surface-elevated"}`}>
                  <button type="button" onClick={() => selectFromList(vehicle)}
                    className="flex w-full items-center gap-3 text-left"
                    aria-label={t("map.viewLocationAria", { title: `${vehicle.brandName} ${vehicle.modelName}` })}>
                    {vehicle.featuredImage
                      ? <img src={vehicle.featuredImage} alt="" loading="lazy" className="h-20 w-24 shrink-0 rounded-lg object-cover" />
                      : <span className="grid h-20 w-24 shrink-0 place-items-center rounded-lg bg-violet-100 text-violet-700">{vehicle.vehicleType === "Motorbike" ? t("common:motorbike") : t("common:car")}</span>}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-text-primary dark:text-white">{vehicle.brandName} {vehicle.modelName} {vehicle.year}</span>
                      <span className="mt-1 block text-sm font-bold text-violet-700 dark:text-violet-300">{t("map.perDay", { price: formatPrice(vehicle.averageDailyPrice ?? vehicle.pricePerDay, locale, currencySymbol) })}</span>
                      {vehicle.distanceKm != null && <span className="mt-1 block text-xs text-text-muted dark:text-text-muted">{t("map.distanceFromPickup", { distance: vehicle.distanceKm.toFixed(1) })}</span>}
                    </span>
                  </button>
                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-ui-border pt-2 text-xs dark:border-ui-border">
                    <span className="text-text-muted dark:text-text-muted">{t("map.totalRental", { amount: formatPrice(vehicle.totalDynamicPrice ?? vehicle.pricePerDay, locale, currencySymbol) })}</span>
                    <Link to={`/vehicle/${vehicle.id}${queryString ? `?${queryString}` : ""}`}
                      className="shrink-0 font-semibold text-violet-700 hover:underline dark:text-violet-300">{t("map.viewDetails")}</Link>
                  </div>
                </div>
              );
            })}
            {!loading && !error && vehicles.length === 0 && <p className="px-2 py-4 text-sm text-text-secondary">{t("map.empty")}</p>}
          </div>
        </div>
      </div>
      {totalCount > MAX_MAP_VEHICLES && <p className="px-4 py-2 text-xs text-text-muted">{t("map.limitNotice", { max: MAX_MAP_VEHICLES })}</p>}
    </div>
  );
}
