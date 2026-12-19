import { firstPickupSlot } from "@/features/vehicles/rentalAvailability";
import {
  AlertCircle,
  Car,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  List,
  Map,
  MapPin,
  RotateCcw,
  Search,
  Sparkles,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import ScooterLoading from "@/components/common/ScooterLoading";
import VehicleCard from "@/components/vehicles/VehicleCard";
import RentalPeriodPicker from "@/components/vehicles/RentalPeriodPicker";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import AddressAutocomplete, { type SelectedAddress } from "@/features/locations/components/AddressAutocomplete";
import { fuelTypeOptions, motorbikeTypeOptions } from "@/features/vehicleModelVariants/options";
import { getCatalogAreas, getCatalogBrands, getCatalogModels } from "@/features/vehicles/services/vehicleService";
import { aiFilterSearchPublicVehicles, getPublicVehicles } from "@/features/vehicles/services/publicVehicleService";
import {
  addFavoriteVehicle,
  getFavoriteVehicleIds,
  removeFavoriteVehicle,
} from "@/features/vehicles/services/favoriteVehicleService";
import type { CatalogArea, CatalogBrand, CatalogModel, VehicleListItemResponse } from "@/features/vehicles/types";
import { appendRentalPeriod, calculateRentalDays } from "@/features/vehicles/rentalPeriod";

import useClickOutside from "@/hooks/useClickOutside";

const PAGE_SIZE = 20;
const LIST_CACHE_TTL_MS = 2 * 60 * 1000;
const LIST_CACHE_LIMIT = 10;
type VehicleListResult = Awaited<ReturnType<typeof getPublicVehicles>>;
const listResultCache = new globalThis.Map<string, { result: VehicleListResult; expiresAt: number }>();

function getCachedListResult(key: string) {
  const entry = listResultCache.get(key);
  if (entry && entry.expiresAt > Date.now()) return entry.result;
  listResultCache.delete(key);
  return null;
}

function cacheListResult(key: string, result: VehicleListResult) {
  listResultCache.delete(key);
  listResultCache.set(key, { result, expiresAt: Date.now() + LIST_CACHE_TTL_MS });
  while (listResultCache.size > LIST_CACHE_LIMIT) {
    listResultCache.delete(listResultCache.keys().next().value!);
  }
}
const VehicleSearchMap = lazy(() => import("@/features/vehicles/components/VehicleSearchMap"));
const MIN_PRICE_LIMIT = 0;
const MAX_PRICE_LIMIT = 2_000_000;
const PRICE_STEP = 50_000;
const DEFAULT_RADIUS_KM = "10";
const MIN_RADIUS_KM = 1;
const MAX_RADIUS_KM = 200;
const RADIUS_STEP_KM = 1;
const SEARCH_PREFS_KEY = "movevn.search.prefs";

type CustomerLocation = {
  latitude: number;
  longitude: number;
};

type SearchPrefs = {
  province: string;
  district: string;
  areaId?: number;
};

function loadSearchPrefs(): SearchPrefs | null {
  try {
    const raw = window.localStorage.getItem(SEARCH_PREFS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SearchPrefs>;
    if (typeof parsed.province !== "string" || !parsed.province) return null;
    return {
      province: parsed.province,
      district: typeof parsed.district === "string" ? parsed.district : "",
      areaId: typeof parsed.areaId === "number" ? parsed.areaId : undefined,
    };
  } catch {
    return null;
  }
}

function saveSearchPrefs(prefs: SearchPrefs) {
  try {
    window.localStorage.setItem(SEARCH_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Local cache only. Ignore storage failures so search still works.
  }
}

function normalizeSearchText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function FilterDropdown({
  value,
  label,
  options,
  onChange,
  onOpen,
  closeSignal,
  className,
  isMinimal = false,
}: {
  value: string;
  label: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  onOpen?: () => void;
  closeSignal?: number;
  className?: string;
  isMinimal?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { t } = useTranslation("vehicleList");
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));
  useEffect(() => {
    if (closeSignal === undefined) return;
    setOpen(false);
    setQuery("");
  }, [closeSignal]);
  const current = options.find((o) => o.value === value);
  const searchable = isMinimal && options.length > 8;
  const normalizedQuery = normalizeSearchText(query);
  const visibleOptions = normalizedQuery
    ? options.filter((option) => normalizeSearchText(option.label).includes(normalizedQuery))
    : options;

  return (
    <div className={cx("relative", className)} ref={ref}>
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => {
            if (!prev) onOpen?.();
            return !prev;
          });
          setQuery("");
        }}
        className={
          isMinimal
            ? "flex w-full items-center gap-1 text-sm font-semibold text-text-muted hover:text-text-primary dark:text-text-secondary dark:hover:text-white"
            : cx(
                "inline-flex h-10 items-center gap-1.5 rounded-full border bg-surface-card px-4 text-sm text-text-secondary shadow-sm transition hover:bg-surface-base dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary dark:hover:bg-surface-elevated",
                value ? "border-brand-300 bg-brand-50/80 text-brand-800 dark:bg-brand-900/30 dark:text-brand-400" : "border-ui-border-strong"
              )
        }
      >
        {label && <span className="text-xs font-semibold text-[color:var(--color-primary-hover)] dark:text-brand-300">{label}:</span>}
        <span className={isMinimal ? "" : "font-semibold"}>{current?.label ?? t("dropdown.fallback")}</span>
        <ChevronDown className="h-4 w-4 text-text-muted dark:text-text-muted" />
      </button>
      {open && (
        <div className={cx(
          "absolute left-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-ui-border bg-surface-card shadow-lg ring-1 ring-slate-200/60 dark:border-ui-border dark:bg-surface-elevated dark:ring-white/10",
          searchable ? "w-[min(20rem,calc(100vw-2rem))]" : "w-60",
        )}>
          {searchable ? (
            <div className="border-b border-ui-border/80 p-2.5 dark:border-ui-border">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                <input
                  autoFocus
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t("dropdown.searchPlaceholder")}
                  className="h-10 w-full rounded-lg border border-ui-border bg-surface-card/80 pl-9 pr-3 text-sm font-normal text-text-primary outline-none transition placeholder:text-text-muted focus:border-brand-400 focus:ring-2 focus:ring-brand-500/15 dark:border-ui-border dark:bg-surface-card/[0.06] dark:text-white"
                />
              </div>
              <p className="mt-1.5 px-1 text-xs text-text-muted">{t("dropdown.searchHint")}</p>
            </div>
          ) : null}

          <div className="dropdown-scrollbar max-h-64 overflow-auto py-1.5">
            {visibleOptions.length > 0 ? visibleOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                  setQuery("");
                }}
                className={`flex w-full items-center px-3 py-2 text-left text-sm transition-colors ${
                  opt.value === value
                    ? "bg-brand-100/80 font-medium text-brand-700 dark:bg-brand-900/40 dark:text-brand-300"
                    : "text-text-secondary hover:bg-brand-50/80 hover:text-brand-700 dark:text-text-secondary dark:hover:bg-surface-card/[0.07] dark:hover:text-white"
                }`}
              >
                <span className="truncate">{opt.label}</span>
              </button>
            )) : (
              <div className="px-4 py-8 text-center">
                <MapPin className="mx-auto h-5 w-5 text-slate-300 dark:text-text-muted" />
                <p className="mt-2 text-sm text-text-muted dark:text-text-muted">{t("dropdown.empty")}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const carBodyTypes = [
  { value: "Sedan", labelKey: "options.bodyTypes.sedan" },
  { value: "SUV", labelKey: "options.bodyTypes.suv" },
  { value: "Hatchback", labelKey: "options.bodyTypes.hatchback" },
  { value: "Coupe", labelKey: "options.bodyTypes.coupe" },
  { value: "Convertible", labelKey: "options.bodyTypes.convertible" },
  { value: "Pickup", labelKey: "options.bodyTypes.pickup" },
  { value: "MPV/Minivan", labelKey: "options.bodyTypes.mpv" },
  { value: "Wagon", labelKey: "options.bodyTypes.wagon" },
];

const seatCounts = ["2", "4", "5", "7", "8", "9", "16", "29", "30"];

const transmissionOptions = [
  { value: "Automatic", labelKey: "options.transmission.automatic" },
  { value: "Manual", labelKey: "options.transmission.manual" },
  { value: "CVT", labelKey: "options.transmission.cvt" },
  { value: "DCT", labelKey: "options.transmission.dct" },
];

const sortOptions = [
  { value: "price_asc", labelKey: "options.sort.priceAsc" },
  { value: "price_desc", labelKey: "options.sort.priceDesc" },
  { value: "rating_desc", labelKey: "options.sort.ratingDesc" },
  { value: "distance_asc", labelKey: "options.sort.distanceAsc" },
];

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function normalizeVehicleType(value: string | null) {
  if (!value) return "";
  const normalized = value.trim().toLowerCase();
  if (normalized === "car" || normalized === "oto" || normalized === "ô tô") return "Car";
  if (normalized === "motorbike" || normalized === "bike" || normalized === "xe may" || normalized === "xe máy") return "Motorbike";
  return "";
}

function toDateTimeLocalValue(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

function createDefaultRentalPeriod(now = new Date()) {
  const start = firstPickupSlot(now.getTime());
  const vietnamTime = (timestamp: number) => new Date(timestamp + 7 * 3600000).toISOString().slice(0, 16);
  return { startDate: vietnamTime(start), endDate: vietnamTime(start + 86400000) };
}

function getInitialRentalPeriod(searchParams: URLSearchParams) {
  const startDateParam = searchParams.get("startDate");
  const endDateParam = searchParams.get("endDate");

  if (!startDateParam && !endDateParam) return createDefaultRentalPeriod();

  return {
    startDate: toDateTimeLocalValue(startDateParam),
    endDate: toDateTimeLocalValue(endDateParam),
  };
}

function getLocationFromSearchParams(searchParams: URLSearchParams): CustomerLocation | null {
  const latitude = Number(searchParams.get("customerLat"));
  const longitude = Number(searchParams.get("customerLng"));

  return searchParams.has("customerLat")
    && searchParams.has("customerLng")
    && Number.isFinite(latitude)
    && Number.isFinite(longitude)
    ? { latitude, longitude }
    : null;
}

function formatRentalPeriod(
  startDate: string,
  endDate: string,
  locale: string,
  formatDays: (days: number) => string,
) {
  const formatPart = (value: string) => value
    ? new Date(value).toLocaleString(locale, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "...";
  const rentalDays = calculateRentalDays(startDate, endDate);
  return `${formatPart(startDate)} → ${formatPart(endDate)}${rentalDays > 0 ? ` · ${formatDays(rentalDays)}` : ""}`;
}

function FieldLabel({ children }: { children: ReactNode }) {
  return <label className="text-xs font-semibold text-[color:var(--color-primary-hover)] dark:text-brand-300">{children}</label>;
}

function clampNumber(value: number, minimum: number, maximum: number) {
  return Math.min(Math.max(value, minimum), maximum);
}

function parseBoundedNumber(value: string, fallback: number, minimum: number, maximum: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && value !== ""
    ? clampNumber(parsed, minimum, maximum)
    : fallback;
}

function PriceRangeFilter({
  minimumValue,
  maximumValue,
  onMinimumChange,
  onMaximumChange,
}: {
  minimumValue: string;
  maximumValue: string;
  onMinimumChange: (value: string) => void;
  onMaximumChange: (value: string) => void;
}) {
  const { t, i18n } = useTranslation("vehicleList");
  const locale = i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN";
  const currencySymbol = t("common:currencySymbol");
  const selectedMinimum = Math.min(
    parseBoundedNumber(minimumValue, MIN_PRICE_LIMIT, MIN_PRICE_LIMIT, MAX_PRICE_LIMIT),
    parseBoundedNumber(maximumValue, MAX_PRICE_LIMIT, MIN_PRICE_LIMIT, MAX_PRICE_LIMIT),
  );
  const selectedMaximum = Math.max(
    parseBoundedNumber(maximumValue, MAX_PRICE_LIMIT, MIN_PRICE_LIMIT, MAX_PRICE_LIMIT),
    selectedMinimum,
  );
  const minimumPercent = ((selectedMinimum - MIN_PRICE_LIMIT) / (MAX_PRICE_LIMIT - MIN_PRICE_LIMIT)) * 100;
  const maximumPercent = ((selectedMaximum - MIN_PRICE_LIMIT) / (MAX_PRICE_LIMIT - MIN_PRICE_LIMIT)) * 100;

  const normalizeMinimum = () => {
    if (!minimumValue) return;
    const normalized = Math.min(
      parseBoundedNumber(minimumValue, MIN_PRICE_LIMIT, MIN_PRICE_LIMIT, MAX_PRICE_LIMIT),
      selectedMaximum,
    );
    onMinimumChange(normalized === MIN_PRICE_LIMIT ? "" : String(normalized));
  };

  const normalizeMaximum = () => {
    if (!maximumValue) return;
    const normalized = Math.max(
      parseBoundedNumber(maximumValue, MAX_PRICE_LIMIT, MIN_PRICE_LIMIT, MAX_PRICE_LIMIT),
      selectedMinimum,
    );
    onMaximumChange(normalized === MAX_PRICE_LIMIT ? "" : String(normalized));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <FieldLabel>{t("price.rangeLabel")}</FieldLabel>
        <span className="text-caption font-medium text-text-muted">
          {selectedMinimum.toLocaleString(locale)}{currencySymbol} – {selectedMaximum.toLocaleString(locale)}{currencySymbol}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="text-caption font-semibold text-[color:var(--color-primary-hover)] dark:text-brand-300">{t("price.from")}</span>
          <input
            type="number"
            min={MIN_PRICE_LIMIT}
            max={selectedMaximum}
            step={PRICE_STEP}
            value={minimumValue}
            onChange={(event) => onMinimumChange(event.target.value)}
            onBlur={normalizeMinimum}
            placeholder="0"
            className="h-10 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm font-medium outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 dark:border-ui-border dark:bg-surface-elevated dark:text-white"
          />
        </label>
        <label className="space-y-1">
          <span className="text-caption font-semibold text-[color:var(--color-primary-hover)] dark:text-brand-300">{t("price.to")}</span>
          <input
            type="number"
            min={selectedMinimum}
            max={MAX_PRICE_LIMIT}
            step={PRICE_STEP}
            value={maximumValue}
            onChange={(event) => onMaximumChange(event.target.value)}
            onBlur={normalizeMaximum}
            placeholder={String(MAX_PRICE_LIMIT)}
            className="h-10 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm font-medium outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 dark:border-ui-border dark:bg-surface-elevated dark:text-white"
          />
        </label>
      </div>

      <div className="px-1 pb-1">
        <div className="relative h-5">
          <div className="absolute inset-x-0 top-2 h-1.5 rounded-full bg-surface-subtle dark:bg-surface-elevated" />
          <div
            className="absolute top-2 h-1.5 rounded-full bg-brand-500"
            style={{ left: `${minimumPercent}%`, right: `${100 - maximumPercent}%` }}
          />
          <input
            type="range"
            min={MIN_PRICE_LIMIT}
            max={MAX_PRICE_LIMIT}
            step={PRICE_STEP}
            value={selectedMinimum}
            onChange={(event) => {
              const nextValue = Math.min(Number(event.target.value), selectedMaximum);
              onMinimumChange(nextValue === MIN_PRICE_LIMIT ? "" : String(nextValue));
            }}
            aria-label={t("price.minAria")}
            className={cx("filter-range-input", selectedMinimum >= MAX_PRICE_LIMIT - PRICE_STEP && "z-20")}
          />
          <input
            type="range"
            min={MIN_PRICE_LIMIT}
            max={MAX_PRICE_LIMIT}
            step={PRICE_STEP}
            value={selectedMaximum}
            onChange={(event) => {
              const nextValue = Math.max(Number(event.target.value), selectedMinimum);
              onMaximumChange(nextValue === MAX_PRICE_LIMIT ? "" : String(nextValue));
            }}
            aria-label={t("price.maxAria")}
            className="filter-range-input z-10"
          />
        </div>
        <div className="flex justify-between text-caption font-medium text-text-muted">
          <span>0{currencySymbol}</span>
          <span>{MAX_PRICE_LIMIT.toLocaleString(locale)}{currencySymbol}</span>
        </div>
      </div>
    </div>
  );
}

function RadiusFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useTranslation("vehicleList");
  const numericValue = parseBoundedNumber(
    value,
    Number(DEFAULT_RADIUS_KM),
    MIN_RADIUS_KM,
    MAX_RADIUS_KM,
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <FieldLabel>{t("radius.label")}</FieldLabel>
        <label className="relative block w-28">
          <input
            type="number"
            min={MIN_RADIUS_KM}
            max={MAX_RADIUS_KM}
            step={RADIUS_STEP_KM}
            value={value}
            onChange={(event) => {
              if (event.target.value === "") return;
              onChange(String(clampNumber(Number(event.target.value), MIN_RADIUS_KM, MAX_RADIUS_KM)));
            }}
            className="h-9 w-full rounded-md border border-ui-border bg-surface-card pl-3 pr-9 text-sm font-semibold outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 dark:border-ui-border dark:bg-surface-elevated dark:text-white"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-text-muted">km</span>
        </label>
      </div>
      <input
        type="range"
        min={MIN_RADIUS_KM}
        max={MAX_RADIUS_KM}
        step={RADIUS_STEP_KM}
        value={numericValue}
        onChange={(event) => onChange(event.target.value)}
        aria-label={t("radius.aria")}
        className="single-range-input"
      />
      <div className="flex justify-between text-caption font-medium text-text-muted">
        <span>{MIN_RADIUS_KM} km</span>
        <span>{MAX_RADIUS_KM} km</span>
      </div>
    </div>
  );
}

function PanelSelect({
  label,
  value,
  options,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const { t } = useTranslation("vehicleList");
  return (
    <div className="space-y-1.5">
      <FieldLabel>{label}</FieldLabel>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cx(
          "h-10 w-full rounded-md border bg-surface-card px-3 text-sm font-medium text-text-primary outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 dark:border-ui-border dark:bg-surface-elevated dark:text-white",
          value ? "border-brand-300 bg-brand-50/70 dark:bg-brand-900/30 dark:border-brand-700" : "border-ui-border",
        )}
      >
        <option value="">{placeholder ?? t("options.all")}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function VehicleListPage() {
  const { t, i18n } = useTranslation("vehicleList");
  const locale = i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN";
  const currencySymbol = t("common:currencySymbol");
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const initialRentalPeriodRef = useRef(getInitialRentalPeriod(searchParams));
  const initialSearchPrefsRef = useRef(loadSearchPrefs());
  const hasHydratedFromUrlRef = useRef(false);
  const lastHydratedUrlRef = useRef<string | null>(null);
  const pendingWrittenUrlRef = useRef<string | null>(null);
  const shouldSyncUrlRef = useRef(false);
  const [urlSyncVersion, setUrlSyncVersion] = useState(0);
  const requestUrlSync = useCallback(() => {
    shouldSyncUrlRef.current = true;
    setUrlSyncVersion((version) => version + 1);
  }, []);

  const [items, setItems] = useState<VehicleListItemResponse[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [viewMode, setViewMode] = useState<"list" | "map">(() => searchParams.get("view") === "map" ? "map" : "list");
  const [isLoading, setIsLoading] = useState(true);
  const [hasListResult, setHasListResult] = useState(false);
  const [listError, setListError] = useState<"standard" | "ai" | null>(null);
  const failedAiSearchRef = useRef<{ page: number; query: string } | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<number>>(new Set());
  const [favoriteLoadingId, setFavoriteLoadingId] = useState<number | null>(null);

  const [brands, setBrands] = useState<CatalogBrand[]>([]);
  const [models, setModels] = useState<CatalogModel[]>([]);
  const [areas, setAreas] = useState<CatalogArea[]>([]);
  const [areasLoaded, setAreasLoaded] = useState(false);

  const [keyword, setKeyword] = useState(() => searchParams.get("keyword")?.trim() ?? "");
  const [sortBy, setSortBy] = useState(() => searchParams.get("sortBy") ?? "");
  const [typeFilter, setTypeFilter] = useState(() => normalizeVehicleType(searchParams.get("type")));
  const [brandFilter, setBrandFilter] = useState(() => searchParams.get("brandId") ?? "");
  const [modelFilter, setModelFilter] = useState(() => searchParams.get("modelId") ?? "");
  const [provinceFilter, setProvinceFilter] = useState(() => searchParams.get("province") ?? initialSearchPrefsRef.current?.province ?? "");
  const [districtFilter, setDistrictFilter] = useState(() => searchParams.get("district") ?? initialSearchPrefsRef.current?.district ?? "");
  const [minPrice, setMinPrice] = useState(() => searchParams.get("minPrice") ?? "");
  const [maxPrice, setMaxPrice] = useState(() => searchParams.get("maxPrice") ?? "");
  const [pickupDate, setPickupDate] = useState(() => initialRentalPeriodRef.current.startDate);
  const [returnDate, setReturnDate] = useState(() => initialRentalPeriodRef.current.endDate);
  const [fuelTypeFilter, setFuelTypeFilter] = useState(() => {
    const fuelType = searchParams.get("fuelType") ?? "";
    return normalizeVehicleType(searchParams.get("type")) === "Motorbike" && (fuelType === "Diesel" || fuelType === "Plug-in Hybrid") ? "" : fuelType;
  });
  const [seatCountFilter, setSeatCountFilter] = useState(() => normalizeVehicleType(searchParams.get("type")) === "Motorbike" ? "" : searchParams.get("seatCount") ?? "");
  const [transmissionFilter, setTransmissionFilter] = useState(() => normalizeVehicleType(searchParams.get("type")) === "Motorbike" ? "" : searchParams.get("transmission") ?? "");
  const [bodyTypeFilter, setBodyTypeFilter] = useState(() => normalizeVehicleType(searchParams.get("type")) === "Motorbike" ? "" : searchParams.get("bodyType") ?? "");
  const [bikeTypeFilter, setBikeTypeFilter] = useState(() => normalizeVehicleType(searchParams.get("type")) === "Car" ? "" : searchParams.get("bikeType") ?? "");
  const [engineCapacityFilter, setEngineCapacityFilter] = useState(() => normalizeVehicleType(searchParams.get("type")) === "Car" ? "" : searchParams.get("engineCapacity") ?? "");
  const [pickupAddress, setPickupAddress] = useState(() => searchParams.get("pickupAddress") ?? "");
  const [customerLocation, setCustomerLocation] = useState<CustomerLocation | null>(() => getLocationFromSearchParams(searchParams));
  const [radiusKm, setRadiusKm] = useState(() => searchParams.get("radiusKm") ?? DEFAULT_RADIUS_KM);
  const [locationError, setLocationError] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [quickFilterCloseSignal, setQuickFilterCloseSignal] = useState(0);
  const [aiQuery, setAiQuery] = useState("");
  const [aiActiveQuery, setAiActiveQuery] = useState("");
  const [aiSemanticQuery, setAiSemanticQuery] = useState("");
  const [aiMatched, setAiMatched] = useState<boolean | null>(null);
  const [aiSearching, setAiSearching] = useState(false);
  const [aiResultSignature, setAiResultSignature] = useState("");
  const [aiSearchVersion, setAiSearchVersion] = useState(() => Date.now());
  const aiSearchingWasRef = useRef(false);
  const aiSearchHasResultRef = useRef(false);
  const lastAiResultAtRef = useRef(0);
  const [aiElapsed, setAiElapsed] = useState(0);
  const requestAbortRef = useRef<AbortController | null>(null);
  const searchTimerRef = useRef<number | null>(null);
  const aiTimerRef = useRef<number | null>(null);
  const aiSearchingRef = useRef(false);
  const inFlightFilterRef = useRef<{ key: string; controller: AbortController } | null>(null);

  useEffect(() => {
    getCatalogBrands().then(setBrands).catch(() => setBrands([]));
  }, []);

  useEffect(() => {
    let active = true;
    getCatalogAreas()
      .then((result) => {
        if (active) setAreas(result);
      })
      .catch(() => {
        if (active) setAreas([]);
      })
      .finally(() => {
        if (active) setAreasLoaded(true);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const currentUrl = searchParams.toString();
    if (lastHydratedUrlRef.current === currentUrl) return;
    lastHydratedUrlRef.current = currentUrl;
    if (pendingWrittenUrlRef.current === currentUrl) {
      pendingWrittenUrlRef.current = null;
      return;
    }

    const startDateParam = searchParams.get("startDate");
    const endDateParam = searchParams.get("endDate");
    const useInitialDates = !hasHydratedFromUrlRef.current && !startDateParam && !endDateParam;
    const useInitialLocation = !hasHydratedFromUrlRef.current
      && !searchParams.has("province")
      && !searchParams.has("district")
      && !searchParams.has("areaId");

    setKeyword(searchParams.get("keyword")?.trim() ?? "");
    setSortBy(searchParams.get("sortBy") ?? "");
    const vehicleType = normalizeVehicleType(searchParams.get("type"));
    const fuelType = searchParams.get("fuelType") ?? "";
    setTypeFilter(vehicleType);
    setBrandFilter(searchParams.get("brandId") ?? "");
    setModelFilter(searchParams.get("modelId") ?? "");
    setProvinceFilter(useInitialLocation ? initialSearchPrefsRef.current?.province ?? "" : searchParams.get("province") ?? "");
    setDistrictFilter(useInitialLocation ? initialSearchPrefsRef.current?.district ?? "" : searchParams.get("district") ?? "");
    setMinPrice(searchParams.get("minPrice") ?? "");
    setMaxPrice(searchParams.get("maxPrice") ?? "");
    setPickupDate(useInitialDates ? initialRentalPeriodRef.current.startDate : toDateTimeLocalValue(startDateParam));
    setReturnDate(useInitialDates ? initialRentalPeriodRef.current.endDate : toDateTimeLocalValue(endDateParam));
    setFuelTypeFilter(vehicleType === "Motorbike" && (fuelType === "Diesel" || fuelType === "Plug-in Hybrid") ? "" : fuelType);
    setSeatCountFilter(vehicleType === "Motorbike" ? "" : searchParams.get("seatCount") ?? "");
    setTransmissionFilter(vehicleType === "Motorbike" ? "" : searchParams.get("transmission") ?? "");
    setBodyTypeFilter(vehicleType === "Motorbike" ? "" : searchParams.get("bodyType") ?? "");
    setBikeTypeFilter(vehicleType === "Car" ? "" : searchParams.get("bikeType") ?? "");
    setEngineCapacityFilter(vehicleType === "Car" ? "" : searchParams.get("engineCapacity") ?? "");
    setPickupAddress(searchParams.get("pickupAddress") ?? "");
    setCustomerLocation(getLocationFromSearchParams(searchParams));
    setRadiusKm(searchParams.get("radiusKm") ?? DEFAULT_RADIUS_KM);
    setViewMode(searchParams.get("view") === "map" ? "map" : "list");

    const pageParam = Number(searchParams.get("page"));
    setPage(Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1);
    hasHydratedFromUrlRef.current = true;
  }, [searchParams]);

  useEffect(() => {
    if (!brandFilter) {
      setModels([]);
      setModelFilter("");
      return;
    }

    let cancelled = false;
    getCatalogModels(Number(brandFilter))
      .then((result) => {
        if (!cancelled) setModels(result);
      })
      .catch(() => {
        if (!cancelled) setModels([]);
      });

    return () => {
      cancelled = true;
    };
  }, [brandFilter]);

  const visibleBrands = useMemo(
    () => brands.filter((brand) => !typeFilter || brand.vehicleType === typeFilter),
    [brands, typeFilter],
  );

  const localizedFuelOptions = useMemo(
    () => fuelTypeOptions.map((option) => ({
      value: option.value,
      label: t(`common:fuel.${option.value}`, { defaultValue: option.value }),
    })),
    [t],
  );

  const localizedMotorbikeOptions = useMemo(
    () => motorbikeTypeOptions.map((option) => ({
      value: option.value,
      label: t(`common:bikeType.${option.value}`, { defaultValue: option.value }),
    })),
    [t],
  );

  const localizedCarBodyTypes = useMemo(
    () => carBodyTypes.map((option) => ({ value: option.value, label: t(option.labelKey) })),
    [t],
  );

  const localizedTransmissionOptions = useMemo(
    () => transmissionOptions.map((option) => ({ value: option.value, label: t(option.labelKey) })),
    [t],
  );

  const provinceOptions = useMemo(() => {
    const seen = new Set<string>();
    return areas
      .filter((area) => (seen.has(area.province) ? false : (seen.add(area.province), true)))
      .map((area) => ({ value: area.province, label: area.province }))
      .sort((a, b) => a.label.localeCompare(b.label, "vi"));
  }, [areas]);

  const wardOptions = useMemo(
    () =>
      (provinceFilter ? areas.filter((area) => area.province === provinceFilter) : areas)
        .map((area) => ({ value: area.district, label: area.district }))
        .filter((option, index, self) => self.findIndex((o) => o.value === option.value) === index)
        .sort((a, b) => a.label.localeCompare(b.label, "vi")),
    [areas, provinceFilter],
  );

  const selectedAreaId = useMemo(
    () => provinceFilter && districtFilter
      ? areas.find((area) => area.province === provinceFilter && area.district === districtFilter)?.id
      : undefined,
    [areas, districtFilter, provinceFilter],
  );

  useEffect(() => {
    const areaIdParam = searchParams.get("areaId");
    if (areaIdParam && !searchParams.get("province") && areas.length > 0) {
      const area = areas.find((item) => String(item.id) === areaIdParam);
      if (area) {
        setProvinceFilter(area.province);
        setDistrictFilter(area.district);
      }
    }
  }, [areas, searchParams]);

  useEffect(() => {
    if (!areasLoaded) return;
    if (!provinceFilter) {
      setDistrictFilter("");
      return;
    }
    if (districtFilter && !wardOptions.some((option) => option.value === districtFilter)) {
      setDistrictFilter("");
    }
  }, [areasLoaded, provinceFilter, districtFilter, wardOptions]);

  useEffect(() => {
    if (!provinceFilter) return;
    saveSearchPrefs({
      province: provinceFilter,
      district: districtFilter,
      areaId: selectedAreaId,
    });
  }, [districtFilter, provinceFilter, selectedAreaId]);

  const selectedAreaLabel = useMemo(() => {
    if (provinceFilter && districtFilter) return `${provinceFilter} - ${districtFilter}`;
    if (provinceFilter) return provinceFilter;
    return t("results.allCountry");
  }, [provinceFilter, districtFilter, t]);

  const selectedRentalDays = useMemo(
    () => calculateRentalDays(pickupDate, returnDate),
    [pickupDate, returnDate],
  );
  const hasValidRentalPeriod = Boolean(
    pickupDate
      && returnDate
      && new Date(returnDate) > new Date(pickupDate),
  );
  const isSearchReady = Boolean(
    provinceFilter
      && hasValidRentalPeriod,
  );

  const vehicleSearchQuery = useMemo(() => {
    const params = new URLSearchParams();
    const unresolvedAreaId = !provinceFilter && areas.length === 0
      ? searchParams.get("areaId")
      : null;

    if (keyword.trim()) params.set("keyword", keyword.trim());
    if (sortBy && (sortBy !== "distance_asc" || customerLocation)) params.set("sortBy", sortBy);
    if (typeFilter) params.set("type", typeFilter);
    if (brandFilter) params.set("brandId", brandFilter);
    if (modelFilter) params.set("modelId", modelFilter);
    if (selectedAreaId !== undefined) params.set("areaId", String(selectedAreaId));
    else if (unresolvedAreaId) params.set("areaId", unresolvedAreaId);
    if (provinceFilter) params.set("province", provinceFilter);
    if (districtFilter) params.set("district", districtFilter);
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (pickupDate) params.set("startDate", pickupDate);
    if (returnDate) params.set("endDate", returnDate);
    if (fuelTypeFilter) params.set("fuelType", fuelTypeFilter);
    if (seatCountFilter) params.set("seatCount", seatCountFilter);
    if (transmissionFilter) params.set("transmission", transmissionFilter);
    if (bodyTypeFilter) params.set("bodyType", bodyTypeFilter);
    if (bikeTypeFilter) params.set("bikeType", bikeTypeFilter);
    if (engineCapacityFilter.trim()) params.set("engineCapacity", engineCapacityFilter.trim());
    if (pickupAddress.trim()) params.set("pickupAddress", pickupAddress.trim());
    if (customerLocation) {
      params.set("customerLat", String(customerLocation.latitude));
      params.set("customerLng", String(customerLocation.longitude));
      params.set("radiusKm", radiusKm);
    }
    if (page > 1) params.set("page", String(page));
    if (viewMode === "map") params.set("view", "map");

    return params.toString();
  }, [
    areas.length,
    bikeTypeFilter,
    bodyTypeFilter,
    brandFilter,
    customerLocation,
    districtFilter,
    engineCapacityFilter,
    fuelTypeFilter,
    keyword,
    maxPrice,
    minPrice,
    modelFilter,
    page,
    pickupAddress,
    pickupDate,
    provinceFilter,
    radiusKm,
    returnDate,
    searchParams,
    seatCountFilter,
    selectedAreaId,
    sortBy,
    transmissionFilter,
    typeFilter,
    viewMode,
  ]);

  useEffect(() => {
    if (!shouldSyncUrlRef.current) return;
    if (searchParams.toString() === vehicleSearchQuery) {
      shouldSyncUrlRef.current = false;
      return;
    }

    shouldSyncUrlRef.current = false;
    pendingWrittenUrlRef.current = vehicleSearchQuery;
    setSearchParams(vehicleSearchQuery, { replace: true });
  }, [searchParams, setSearchParams, urlSyncVersion, vehicleSearchQuery]);

  const hasResettableFilters = Boolean(
    keyword ||
      sortBy ||
      typeFilter ||
      brandFilter ||
      modelFilter ||
      minPrice ||
      maxPrice ||
      fuelTypeFilter ||
      seatCountFilter ||
      transmissionFilter ||
      bodyTypeFilter ||
      bikeTypeFilter ||
      engineCapacityFilter ||
      pickupAddress ||
      customerLocation ||
      radiusKm !== DEFAULT_RADIUS_KM,
  );

  const activeFilterCount = [
    keyword,
    sortBy,
    typeFilter,
    brandFilter,
    modelFilter,
    provinceFilter,
    districtFilter,
    minPrice,
    maxPrice,
    pickupDate || returnDate,
    fuelTypeFilter,
    seatCountFilter,
    transmissionFilter,
    bodyTypeFilter,
    bikeTypeFilter,
    engineCapacityFilter,
    customerLocation ? radiusKm : "",
  ].filter(Boolean).length;

  const formatPrice = (value: string) => `${Number(value || 0).toLocaleString(locale)}${currencySymbol}`;

  const getOptionLabel = (options: { value: string; label: string }[], value: string) =>
    options.find((option) => option.value === value)?.label ?? value;

  const activeChips = [
    keyword ? { key: "keyword", label: keyword, clear: () => setKeyword("") } : null,
    provinceFilter
      ? {
          key: "province",
          label: provinceFilter,
          clear: () => {
            setProvinceFilter("");
            setDistrictFilter("");
          },
        }
      : null,
    districtFilter
      ? {
          key: "district",
          label: districtFilter,
          clear: () => setDistrictFilter(""),
        }
      : null,
    typeFilter ? { key: "type", label: t(typeFilter === "Car" ? "options.car" : "options.motorbike"), clear: () => changeVehicleType("") } : null,
    brandFilter
      ? {
          key: "brand",
          label: getOptionLabel(visibleBrands.map((brand) => ({ value: String(brand.id), label: brand.name })), brandFilter),
          clear: () => setBrandFilter(""),
        }
      : null,
    modelFilter
      ? {
          key: "model",
          label: getOptionLabel(models.map((model) => ({ value: String(model.id), label: model.name })), modelFilter),
          clear: () => setModelFilter(""),
        }
      : null,
    engineCapacityFilter
      ? {
          key: "engineCapacity",
          label: t("filters.chipEngine", { value: engineCapacityFilter }),
          clear: () => setEngineCapacityFilter(""),
        }
      : null,
    minPrice || maxPrice
      ? {
          key: "price",
          label: `${formatPrice(minPrice)} - ${formatPrice(maxPrice || String(MAX_PRICE_LIMIT))}`,
          clear: () => {
            setMinPrice("");
            setMaxPrice("");
          },
        }
      : null,
    pickupDate || returnDate
      ? {
          key: "date",
          label: formatRentalPeriod(pickupDate, returnDate, locale, (days) => t("rentalPeriod.days", { days })),
          clear: () => {
            setPickupDate("");
            setReturnDate("");
          },
        }
      : null,
    customerLocation
      ? {
          key: "nearby",
          label: `${pickupAddress || t("filters.chipPickupAddress")} - ${radiusKm} km`,
          clear: () => {
            setPickupAddress("");
            setCustomerLocation(null);
            setLocationError("");
            if (sortBy === "distance_asc") setSortBy("");
          },
        }
      : null,
  ].filter((chip): chip is { key: string; label: string; clear: () => void } => Boolean(chip));

  const buildParams = useCallback(
    (targetPage: number) => {
      const params: Record<string, string | number | boolean | undefined> = {
        page: targetPage,
        pageSize: PAGE_SIZE,
      };

      if (keyword.trim()) params.keyword = keyword.trim();
      if (sortBy && (sortBy !== "distance_asc" || customerLocation)) params.sortBy = sortBy;
      if (typeFilter) params.type = typeFilter;
      if (brandFilter) params.brandId = Number(brandFilter);
      if (modelFilter) params.modelId = Number(modelFilter);
      if (selectedAreaId !== undefined) {
        params.areaId = selectedAreaId;
      } else {
        if (provinceFilter) params.province = provinceFilter;
        if (districtFilter) params.district = districtFilter;
      }
      if (minPrice) params.minPrice = Number(minPrice);
      if (maxPrice) params.maxPrice = Number(maxPrice);
      if (pickupDate && returnDate && new Date(returnDate) > new Date(pickupDate)) {
        params.startDate = pickupDate;
        params.endDate = returnDate;
      }
      if (fuelTypeFilter) params.fuelType = fuelTypeFilter;
      if (seatCountFilter) params.seatCount = seatCountFilter;
      if (transmissionFilter) params.transmission = transmissionFilter;
      if (bodyTypeFilter) params.bodyType = bodyTypeFilter;
      if (bikeTypeFilter) params.bikeType = bikeTypeFilter;
      if (engineCapacityFilter.trim()) params.engineCapacity = engineCapacityFilter.trim();
      if (customerLocation) {
        params.customerLat = customerLocation.latitude;
        params.customerLng = customerLocation.longitude;
        params.radiusKm = Number(radiusKm);
      }

      return params;
    },
    [
      customerLocation,
      districtFilter,
      provinceFilter,
      bikeTypeFilter,
      bodyTypeFilter,
      brandFilter,
      engineCapacityFilter,
      fuelTypeFilter,
      keyword,
      maxPrice,
      minPrice,
      modelFilter,
      pickupDate,
      returnDate,
      radiusKm,
      seatCountFilter,
      selectedAreaId,
      sortBy,
      transmissionFilter,
      typeFilter,
    ],
  );

  const buildAiCurrentFilters = useCallback(
    () => ({
      type: (typeFilter || null) as "" | "Car" | "Motorbike" | null,
      brandId: brandFilter ? Number(brandFilter) : null,
      modelId: modelFilter ? Number(modelFilter) : null,
      fuelType: fuelTypeFilter || null,
      seatCount: seatCountFilter || null,
      transmission: transmissionFilter || null,
      bodyType: bodyTypeFilter || null,
      bikeType: bikeTypeFilter || null,
      engineCapacity: engineCapacityFilter.trim() || null,
      priceFrom: minPrice ? Number(minPrice) : null,
      priceTo: maxPrice ? Number(maxPrice) : null,
      startDate: pickupDate || null,
      endDate: returnDate || null,
      areaId: selectedAreaId ?? null,
      province: provinceFilter || null,
      district: districtFilter || null,
      customerLat: customerLocation?.latitude ?? null,
      customerLng: customerLocation?.longitude ?? null,
      radiusKm: customerLocation ? Number(radiusKm) : null,
    }),
    [
      bikeTypeFilter,
      bodyTypeFilter,
      brandFilter,
      customerLocation,
      districtFilter,
      engineCapacityFilter,
      fuelTypeFilter,
      maxPrice,
      minPrice,
      modelFilter,
      pickupDate,
      provinceFilter,
      radiusKm,
      returnDate,
      seatCountFilter,
      selectedAreaId,
      transmissionFilter,
      typeFilter,
    ],
  );

  const mapParams = useMemo(() => buildParams(1), [buildParams]);
  const mapAiFilters = useMemo(() => buildAiCurrentFilters(), [buildAiCurrentFilters]);
  const currentAiMapSignature = useMemo(
    () => JSON.stringify(["ai", aiActiveQuery, mapAiFilters, mapParams.sortBy ?? "", aiSearchVersion]),
    [aiActiveQuery, mapAiFilters, mapParams.sortBy, aiSearchVersion],
  );
  const aiMapPreview = useMemo(() => aiActiveQuery && aiResultSignature === currentAiMapSignature && page === 1
    ? { items, totalCount } : null,
  [aiActiveQuery, aiResultSignature, currentAiMapSignature, items, page, totalCount]);

  useEffect(() => {
    if (aiSearching) {
      aiSearchingWasRef.current = true;
      return;
    }
    if (aiSearchingWasRef.current && aiSearchHasResultRef.current && aiActiveQuery) {
      setAiResultSignature(currentAiMapSignature);
    }
    aiSearchingWasRef.current = false;
  }, [aiSearching, aiActiveQuery, currentAiMapSignature]);

  function startAiTimer() {
    if (aiTimerRef.current !== null) window.clearInterval(aiTimerRef.current);
    const startedAt = Date.now();
    setAiElapsed(0);
    aiTimerRef.current = window.setInterval(() => {
      setAiElapsed(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);
  }

  function stopAiTimer() {
    if (aiTimerRef.current !== null) {
      window.clearInterval(aiTimerRef.current);
      aiTimerRef.current = null;
    }
  }

  function clearAiSearchState() {
    setAiActiveQuery("");
    setAiSemanticQuery("");
    setAiMatched(null);
    setAiResultSignature("");
    setListError(null);
    failedAiSearchRef.current = null;
  }

  function clearAiQuery() {
    setAiQuery("");
    clearAiSearchState();
    if (listError === "ai") void load(page);
  }

  const runAiSearch = useCallback(
    async (targetPage = 1, queryOverride?: string) => {
      const query = (queryOverride ?? aiQuery).trim();
      if (!query || aiSearchingRef.current || !hasValidRentalPeriod) return;
      if (query === aiActiveQuery && targetPage === page
        && aiResultSignature === currentAiMapSignature
        && Date.now() - lastAiResultAtRef.current < LIST_CACHE_TTL_MS) return;

      requestAbortRef.current?.abort();
      aiSearchHasResultRef.current = false;
      setAiResultSignature("");
      if (targetPage === 1) startAiTimer();
      const controller = new AbortController();
      requestAbortRef.current = controller;
      aiSearchingRef.current = true;
      setAiSearching(true);
      setIsLoading(true);
      setListError(null);
      failedAiSearchRef.current = null;
      setLocationError("");

      try {
        const response = await aiFilterSearchPublicVehicles(
          {
            query,
            sortBy: sortBy || undefined,
            page: targetPage,
            pageSize: PAGE_SIZE,
            currentFilters: buildAiCurrentFilters(),
          },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (!response) throw new Error("Missing AI search response");

        const applied = response.appliedFilters;
        requestUrlSync();
        setTypeFilter((applied.type ?? "") as "" | "Car" | "Motorbike");
        setBrandFilter(applied.brandId != null ? String(applied.brandId) : brandFilter);
        setModelFilter(applied.modelId != null ? String(applied.modelId) : modelFilter);
        setFuelTypeFilter(applied.fuelType ?? fuelTypeFilter);
        setSeatCountFilter(applied.seatCount ?? seatCountFilter);
        setTransmissionFilter(applied.transmission ?? transmissionFilter);
        setBodyTypeFilter(applied.bodyType ?? bodyTypeFilter);
        setBikeTypeFilter(applied.bikeType ?? bikeTypeFilter);
        setEngineCapacityFilter(applied.engineCapacity ?? engineCapacityFilter);
        setMinPrice(applied.priceFrom != null ? String(applied.priceFrom) : minPrice);
        setMaxPrice(applied.priceTo != null ? String(applied.priceTo) : maxPrice);
        if (applied.province != null) setProvinceFilter(applied.province || "");
        if (applied.district != null) setDistrictFilter(applied.district || "");
        if (applied.startDate) setPickupDate(toDateTimeLocalValue(applied.startDate));
        if (applied.endDate) setReturnDate(toDateTimeLocalValue(applied.endDate));
        if (applied.customerLat != null && applied.customerLng != null) {
          setCustomerLocation({ latitude: applied.customerLat, longitude: applied.customerLng });
          setRadiusKm(String(applied.radiusKm ?? radiusKm));
        }

        const result = response.result;
        setItems(result.items);
        setHasListResult(true);
        setTotalCount(result.totalCount);
        setTotalPages(result.totalPages);
        setPage(result.page);
        setAiActiveQuery(query);
        setAiSemanticQuery(response.semanticQuery);
        setAiMatched(response.aiMatched);
        if (queryOverride === undefined) setAiSearchVersion((version) => version + 1);
        aiSearchHasResultRef.current = true;
        lastAiResultAtRef.current = Date.now();
      } catch {
        if (!controller.signal.aborted) {
          setAiResultSignature("failed");
          setItems([]);
          setTotalCount(0);
          setTotalPages(0);
          failedAiSearchRef.current = { page: targetPage, query };
          setListError("ai");
        }
      } finally {
        if (requestAbortRef.current === controller) {
          if (controller.signal.aborted && !aiSearchHasResultRef.current) setAiResultSignature("aborted");
          aiSearchingRef.current = false;
          setIsLoading(false);
          setAiSearching(false);
          stopAiTimer();
        }
      }
    },
    [
      aiActiveQuery,
      aiQuery,
      aiResultSignature,
      bikeTypeFilter,
      bodyTypeFilter,
      brandFilter,
      buildAiCurrentFilters,
      currentAiMapSignature,
      engineCapacityFilter,
      fuelTypeFilter,
      hasValidRentalPeriod,
      maxPrice,
      minPrice,
      modelFilter,
      page,
      radiusKm,
      requestUrlSync,
      seatCountFilter,
      sortBy,
      t,
      transmissionFilter,
    ],
  );

  const load = useCallback(
    async (targetPage: number) => {
      const params = buildParams(targetPage);
      const requestKey = JSON.stringify(params);
      if (inFlightFilterRef.current?.key === requestKey
        && !inFlightFilterRef.current.controller.signal.aborted) return;
      requestAbortRef.current?.abort();
      setListError(null);
      if (!isSearchReady) {
        setItems([]);
        setHasListResult(false);
        setTotalCount(0);
        setTotalPages(0);
        setPage(1);
        setIsLoading(false);
        return;
      }

      const cached = getCachedListResult(requestKey);
      if (cached) {
        setItems(cached.items);
        setHasListResult(true);
        setTotalCount(cached.totalCount);
        setTotalPages(cached.totalPages);
        setPage(cached.page);
        setIsLoading(false);
        return;
      }

      const controller = new AbortController();
      requestAbortRef.current = controller;
      inFlightFilterRef.current = { key: requestKey, controller };
      setIsLoading(true);
      try {
        const result = await getPublicVehicles(params, controller.signal);
        if (controller.signal.aborted) return;
        cacheListResult(requestKey, result);
        setItems(result.items);
        setHasListResult(true);
        setTotalCount(result.totalCount);
        setTotalPages(result.totalPages);
        setPage(result.page);
      } catch {
        if (controller.signal.aborted) return;
        setItems([]);
        setTotalCount(0);
        setTotalPages(0);
        setListError("standard");
      } finally {
        if (inFlightFilterRef.current?.controller === controller) inFlightFilterRef.current = null;
        if (!controller.signal.aborted) setIsLoading(false);
      }
    },
    [buildParams, isSearchReady],
  );

  useEffect(() => {
    if (aiActiveQuery || !areasLoaded) return;
    requestAbortRef.current?.abort();
    if (isSearchReady) setIsLoading(true);
    setListError(null);
    if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current);
    searchTimerRef.current = window.setTimeout(() => {
      void load(page);
    }, 180);
    return () => {
      if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current);
    };
  }, [aiActiveQuery, areasLoaded, isSearchReady, load, page]);

  useEffect(() => () => {
    requestAbortRef.current?.abort();
    stopAiTimer();
  }, []);

  useEffect(() => {
    if (!token || !user?.roles.includes("Customer")) {
      setFavoriteIds(new Set());
      return;
    }
    void getFavoriteVehicleIds()
      .then((ids) => setFavoriteIds(new Set(ids)))
      .catch(() => setFavoriteIds(new Set()));
  }, [token, user]);

  async function toggleFavorite(vehicleId: number) {
    if (!token || !user?.roles.includes("Customer")) {
      navigate("/login");
      return;
    }

    const wasFavorite = favoriteIds.has(vehicleId);
    setFavoriteLoadingId(vehicleId);
    setFavoriteIds((current) => {
      const next = new Set(current);
      if (wasFavorite) next.delete(vehicleId);
      else next.add(vehicleId);
      return next;
    });

    try {
      if (wasFavorite) await removeFavoriteVehicle(vehicleId);
      else await addFavoriteVehicle(vehicleId);
    } catch {
      setFavoriteIds((current) => {
        const next = new Set(current);
        if (wasFavorite) next.add(vehicleId);
        else next.delete(vehicleId);
        return next;
      });
    } finally {
      setFavoriteLoadingId(null);
    }
  }

  function updateFilter(setter: (value: string) => void, value: string) {
    requestUrlSync();
    clearAiSearchState();
    setter(value);
    setPage(1);
  }

  function changeVehicleType(value: string) {
    updateFilter(setTypeFilter, value);
    setBrandFilter("");
    setModelFilter("");
    setFuelTypeFilter("");
    setSeatCountFilter("");
    setTransmissionFilter("");
    setBodyTypeFilter("");
    setBikeTypeFilter("");
    setEngineCapacityFilter("");
  }

  function handleSearch() {
    requestUrlSync();
    clearAiSearchState();
    if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current);
    if (page !== 1) {
      setPage(1);
      return;
    }
    setPage(1);
    void load(1);
  }

  function clearAllFilters() {
    requestUrlSync();
    clearAiSearchState();
    setAiQuery("");
    setKeyword("");
    setSortBy("");
    setTypeFilter("");
    setBrandFilter("");
    setModelFilter("");
    setMinPrice("");
    setMaxPrice("");
    setFuelTypeFilter("");
    setSeatCountFilter("");
    setTransmissionFilter("");
    setBodyTypeFilter("");
    setBikeTypeFilter("");
    setEngineCapacityFilter("");
    setPickupAddress("");
    setCustomerLocation(null);
    setRadiusKm(DEFAULT_RADIUS_KM);
    setLocationError("");
    setPage(1);
  }

  function handlePickupAddressSelect(address: SelectedAddress) {
    requestUrlSync();
    setLocationError("");
    setPickupAddress(address.address);

    if (address.latitude == null || address.longitude == null) {
      setCustomerLocation(null);
      setLocationError(t("location.coordinatesError"));
      return;
    }

    setCustomerLocation({
      latitude: address.latitude,
      longitude: address.longitude,
    });
    setSortBy("distance_asc");
    setPage(1);
  }

  function handlePickupAddressManualChange() {
    requestUrlSync();
    setCustomerLocation(null);
    setLocationError("");
    if (sortBy === "distance_asc") setSortBy("");
  }

  function goToPage(targetPage: number) {
    if (targetPage < 1 || targetPage > totalPages) return;
    requestUrlSync();
    if (aiActiveQuery) {
      void runAiSearch(targetPage, aiActiveQuery);
      return;
    }
    setPage(targetPage);
  }

  const pageNumbers = useMemo(() => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push("...");
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
      if (page < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [page, totalPages]);

  return (
    <div className="min-h-screen bg-surface-base/80 pb-16 text-text-primary dark:bg-surface-base dark:text-text-primary">
      <section className="relative z-30 border-b border-brand-100/80 bg-[radial-gradient(circle_at_18%_10%,rgba(196,181,253,0.28),transparent_34%),linear-gradient(110deg,rgba(250,245,255,0.98),rgba(245,243,255,0.92),rgba(253,244,255,0.82))] px-4 pb-4 pt-3 shadow-[0_8px_28px_rgba(109,40,217,0.06)] dark:border-ui-border dark:bg-[radial-gradient(circle_at_18%_10%,rgba(124,58,237,0.16),transparent_34%),linear-gradient(110deg,#111116,#15121d,#111116)] sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1280px]">
          <div className="mx-auto flex max-w-[1120px] items-center rounded-xl border border-brand-100 bg-surface-card shadow-sm ring-1 ring-brand-100/60 dark:border-ui-border dark:bg-surface-elevated dark:ring-brand-500/15">
            <div className="flex min-w-0 flex-[1.4] items-center gap-3 border-r border-brand-100/80 px-4 py-2.5 transition-colors hover:bg-white/45 dark:border-ui-border dark:hover:bg-surface-card/[0.035] md:min-w-[230px]">
              <MapPin className="h-5 w-5 shrink-0 text-[color:var(--color-action)] dark:text-brand-300" />
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
                <span className="block whitespace-nowrap text-xs font-semibold text-[color:var(--color-action)] dark:text-brand-300">
                  {t("searchBar.locationLabel")}
                </span>
                <FilterDropdown
                  label=""
                  value={provinceFilter}
                  onChange={(value) => {
                    updateFilter(setProvinceFilter, value);
                    setDistrictFilter("");
                  }}
                  className="!border-0 !p-0 !bg-transparent !shadow-none"
                  isMinimal
                  options={[{ value: "", label: t("options.all") }, ...provinceOptions]}
                />
                <FilterDropdown
                  label=""
                  value={districtFilter}
                  onChange={(value) => updateFilter(setDistrictFilter, value)}
                  className="!border-0 !p-0 !bg-transparent !shadow-none"
                  isMinimal
                  options={[{ value: "", label: t("options.allWards") }, ...(provinceFilter ? wardOptions : [])]}
                />
              </span>
            </div>

            <RentalPeriodPicker
              className="hidden min-w-[390px] flex-1 md:block"
              startDate={pickupDate}
              endDate={returnDate}
              onStartDateChange={(value) => updateFilter(setPickupDate, value)}
              onEndDateChange={(value) => updateFilter(setReturnDate, value)}
            />

            <button
              type="button"
              onClick={handleSearch}
              className="m-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition active:scale-[0.98] ui-primary"
              aria-label={t("searchBar.searchAria")}
            >
              <Search className="h-5 w-5" />
            </button>
          </div>

          <div className="hidden">
            <form
              className="flex flex-col gap-2 sm:flex-row sm:items-center"
              onSubmit={(event) => {
                event.preventDefault();
                void runAiSearch(1);
              }}
            >
              <div className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border border-ui-border bg-surface-base/80 px-3 dark:border-ui-border dark:bg-surface-card/[0.06]">
                <Sparkles className="h-4.5 w-4.5 shrink-0 text-brand-500 dark:text-brand-300" />
                <input
                  type="search"
                  value={aiQuery}
                  onChange={(event) => setAiQuery(event.target.value)}
                  placeholder={t("ai.placeholderLong")}
                  className="h-10 min-w-0 flex-1 bg-transparent text-sm font-semibold text-text-primary outline-none placeholder:text-text-muted dark:text-white"
                />
                {aiQuery ? (
                  <button
                    type="button"
                    onClick={clearAiQuery}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-muted transition hover:bg-surface-card hover:text-text-secondary dark:hover:bg-surface-elevated dark:hover:text-white"
                    aria-label={t("ai.clearAria")}
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
              <button
                type="submit"
                disabled={!aiQuery.trim() || aiSearching || !hasValidRentalPeriod}
                className="ui-primary inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-45"
              >
                {aiSearching ? <LoadingSpinner variant="inline" className="h-4 w-4" /> : <Search className="h-4 w-4" />}
                AI Search
              </button>
            </form>
            {aiSearching && isLoading ? (
              <p className="mt-2 flex items-center gap-2 px-1 text-xs font-semibold text-text-muted dark:text-text-muted">
                <LoadingSpinner variant="inline" className="h-3.5 w-3.5" />
                {t("ai.searching", { seconds: aiElapsed })}
              </p>
            ) : aiActiveQuery ? (
              <p className={cx(
                "mt-2 px-1 text-xs font-semibold",
                aiMatched === false ? "text-rose-600 dark:text-rose-300" : "text-text-muted dark:text-text-muted",
              )}>
                {aiMatched === false
                  ? t("ai.noMatch")
                  : `AI: ${aiSemanticQuery || aiActiveQuery}`}
              </p>
            ) : !hasValidRentalPeriod ? (
              <p className="mt-2 px-1 text-xs font-medium text-text-muted">
                {t("ai.needsPeriod")}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section className="relative z-20 border-b border-ui-border bg-surface-card px-4 py-3 shadow-sm dark:border-ui-border dark:bg-surface-base sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 overflow-visible rounded-xl border border-ui-border bg-surface-card p-1.5 shadow-sm dark:border-ui-border dark:bg-surface-elevated">
            <button
              type="button"
              onClick={clearAllFilters}
              disabled={!hasResettableFilters}
              title={t("filters.resetAria")}
              className="inline-flex h-10 w-11 shrink-0 items-center justify-center rounded-lg border border-ui-border bg-surface-card text-text-secondary shadow-sm transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary dark:hover:bg-surface-elevated"
              aria-label={t("filters.resetAria")}
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <form
              className="flex h-10 min-w-[15rem] flex-1 items-center gap-1.5 rounded-lg border border-brand-100 bg-brand-50/60 px-2 shadow-sm dark:border-brand-500/20 dark:bg-brand-900/15 sm:max-w-[23rem]"
              onSubmit={(event) => {
                event.preventDefault();
                void runAiSearch(1);
              }}
            >
              <Sparkles className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" />
              <input
                type="search"
                value={aiQuery}
                onChange={(event) => setAiQuery(event.target.value)}
                placeholder={t("ai.placeholderShort")}
                className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-text-primary outline-none placeholder:text-text-muted dark:text-white"
              />
              {aiQuery ? (
                <button
                  type="button"
                  onClick={clearAiQuery}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-text-muted transition hover:bg-surface-card hover:text-text-secondary dark:hover:bg-surface-elevated dark:hover:text-white"
                  aria-label={t("ai.clearAria")}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
              <button
                type="submit"
                disabled={!aiQuery.trim() || aiSearching || !hasValidRentalPeriod}
                className="ui-primary inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition disabled:cursor-not-allowed disabled:opacity-45"
                aria-label={t("ai.submitAria")}
              >
                {aiSearching ? <LoadingSpinner variant="inline" className="h-3.5 w-3.5" /> : <Search className="h-3.5 w-3.5" />}
              </button>
            </form>

            <FilterDropdown
              label={t("filters.type")}
              onOpen={() => setAdvancedOpen(false)}
              closeSignal={quickFilterCloseSignal}
              value={typeFilter}
              onChange={changeVehicleType}
              options={[
                { value: "", label: t("options.all") },
                { value: "Car", label: t("options.car") },
                { value: "Motorbike", label: t("options.motorbike") },
              ]}
            />
            <FilterDropdown
              label={t("filters.brand")}
              onOpen={() => setAdvancedOpen(false)}
              closeSignal={quickFilterCloseSignal}
              value={brandFilter}
              onChange={(value) => {
                updateFilter(setBrandFilter, value);
                setModelFilter("");
              }}
              options={[{ value: "", label: t("options.all") }, ...visibleBrands.map((brand) => ({ value: String(brand.id), label: brand.name }))]}
            />
            <FilterDropdown
              label={t("filters.fuel")}
              onOpen={() => setAdvancedOpen(false)}
              closeSignal={quickFilterCloseSignal}
              value={fuelTypeFilter}
              onChange={(value) => updateFilter(setFuelTypeFilter, value)}
              options={[{ value: "", label: t("options.all") }, ...localizedFuelOptions.filter((option) => typeFilter !== "Motorbike" || (option.value !== "Diesel" && option.value !== "Plug-in Hybrid"))]}
            />
            {typeFilter === "Motorbike" && (
              <FilterDropdown
                label={t("filters.bikeType")}
                onOpen={() => setAdvancedOpen(false)}
                closeSignal={quickFilterCloseSignal}
                value={bikeTypeFilter}
                onChange={(value) => updateFilter(setBikeTypeFilter, value)}
                options={[{ value: "", label: t("options.all") }, ...localizedMotorbikeOptions]}
              />
            )}
            {typeFilter === "Car" && (
              <FilterDropdown
                label={t("filters.bodyType")}
                onOpen={() => setAdvancedOpen(false)}
                closeSignal={quickFilterCloseSignal}
                value={bodyTypeFilter}
                onChange={(value) => updateFilter(setBodyTypeFilter, value)}
                options={[{ value: "", label: t("options.all") }, ...localizedCarBodyTypes]}
              />
            )}
            {typeFilter === "Car" && (
              <>
                <FilterDropdown
                  label={t("filters.transmission")}
                  onOpen={() => setAdvancedOpen(false)}
                  closeSignal={quickFilterCloseSignal}
                  value={transmissionFilter}
                  onChange={(value) => updateFilter(setTransmissionFilter, value)}
                  options={[{ value: "", label: t("options.all") }, ...localizedTransmissionOptions]}
                />
                <FilterDropdown
                  label={t("filters.seats")}
                  onOpen={() => setAdvancedOpen(false)}
                  closeSignal={quickFilterCloseSignal}
                  value={seatCountFilter}
                  onChange={(value) => updateFilter(setSeatCountFilter, value)}
                  options={[{ value: "", label: t("options.all") }, ...seatCounts.map((count) => ({ value: count, label: t("options.seats", { seats: count }) }))]}
                />
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setQuickFilterCloseSignal((value) => value + 1);
                setAdvancedOpen((value) => !value);
              }}
              className={cx(
                "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium shadow-sm transition",
                advancedOpen || activeFilterCount > 0
                  ? "border-brand-300 bg-brand-50 text-brand-800 dark:bg-brand-900/30 dark:text-brand-400"
                  : "border-ui-border-strong bg-surface-card text-text-secondary hover:bg-surface-base dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary dark:hover:bg-surface-elevated",
              )}
            >
              <SlidersHorizontal className="h-4 w-4" />
              {t("filters.toggle")}
              {activeFilterCount > 0 ? <span className="text-xs">({activeFilterCount})</span> : null}
              <ChevronDown className={cx("h-4 w-4 transition", advancedOpen && "rotate-180")} />
            </button>


          </div>

          {locationError ? (
            <p className="px-1 text-xs font-medium text-rose-600 dark:text-rose-300">{locationError}</p>
          ) : null}

          {aiSearching && isLoading ? (
            <p className="flex items-center gap-1.5 px-1 text-xs font-semibold text-text-muted dark:text-text-muted">
              <LoadingSpinner variant="inline" className="h-3.5 w-3.5" />
              {t("ai.searching", { seconds: aiElapsed })}
            </p>
          ) : aiActiveQuery ? (
            <p className={cx(
              "px-1 text-xs font-semibold",
              aiMatched === false ? "text-rose-600 dark:text-rose-300" : "text-text-muted dark:text-text-muted",
            )}>
              {aiMatched === false
                ? t("ai.noMatch")
                : `AI: ${aiSemanticQuery || aiActiveQuery}`}
            </p>
          ) : null}

          {activeChips.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => {
                    requestUrlSync();
                    chip.clear();
                  }}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
                >
                  <span className="truncate">{chip.label}</span>
                  <X className="h-3 w-3 shrink-0" />
                </button>
              ))}
            </div>
          ) : null}

          {advancedOpen ? (
            <div className="rounded-2xl border border-ui-border bg-surface-card shadow-sm dark:bg-surface-elevated">
              <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-3">
              <section aria-labelledby="vehicle-filter-search" className="min-w-0 space-y-5 rounded-xl border border-ui-border bg-surface-base/40 p-4 dark:bg-surface-base/20">
                <h3 id="vehicle-filter-search" className="flex items-center gap-2 border-b border-brand-100 pb-3 text-sm font-semibold text-brand-700 dark:border-ui-border dark:text-brand-300"><Search className="h-4 w-4" />{t("filters.searchHeading")}</h3>
              <div className="space-y-1.5">
                <FieldLabel>{t("filters.keyword")}</FieldLabel>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted dark:text-text-muted" />
                  <input
                    type="text"
                    value={keyword}
                    onChange={(event) => updateFilter(setKeyword, event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") handleSearch();
                    }}
                    placeholder={t("filters.keywordPlaceholder")}
                    className="h-10 w-full rounded-md border border-ui-border bg-surface-card pl-9 pr-3 text-sm font-medium outline-none transition placeholder:text-text-muted focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 dark:border-ui-border dark:bg-surface-elevated dark:text-white"
                  />
                </div>
              </div>

              {!typeFilter && (
                <p className="rounded-lg bg-brand-50/60 px-3 py-2 text-xs leading-6 text-text-secondary dark:bg-brand-950/30 dark:text-text-secondary">
                  {t("filters.typeHint")}
                </p>
              )}
              <PanelSelect
                label={t("filters.model")}
                value={modelFilter}
                onChange={(value) => updateFilter(setModelFilter, value)}
                placeholder={!brandFilter ? t("filters.chooseBrandFirst") : t("filters.allModels")}
                options={models.map((model) => ({ value: String(model.id), label: model.name }))}
              />
              {typeFilter === "Car" && (
                <PanelSelect
                  label={t("filters.bodyType")}
                  value={bodyTypeFilter}
                  onChange={(value) => updateFilter(setBodyTypeFilter, value)}
                  options={localizedCarBodyTypes}
                />
              )}

              {typeFilter === "Motorbike" && (
                <>
                  <PanelSelect
                    label={t("filters.bikeType")}
                    value={bikeTypeFilter}
                    onChange={(value) => updateFilter(setBikeTypeFilter, value)}
                    options={localizedMotorbikeOptions}
                  />
                  <div className="space-y-1.5">
                    <FieldLabel>{t("filters.engineCapacity")}</FieldLabel>
                    <input
                      type="text"
                      aria-label={t("filters.engineCapacity")}
                      value={engineCapacityFilter}
                      onChange={(event) => updateFilter(setEngineCapacityFilter, event.target.value)}
                      placeholder={t("filters.engineCapacityPlaceholder")}
                      className="h-10 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm font-medium outline-none transition placeholder:text-text-muted focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 dark:border-ui-border dark:bg-surface-elevated dark:text-white"
                    />
                  </div>
                </>
              )}
              </section>
              <section aria-labelledby="vehicle-filter-budget" className="min-w-0 space-y-5 rounded-xl border border-ui-border bg-surface-base/40 p-4 dark:bg-surface-base/20">
                <h3 id="vehicle-filter-budget" className="flex items-center gap-2 border-b border-brand-100 pb-3 text-sm font-semibold text-brand-700 dark:border-ui-border dark:text-brand-300"><SlidersHorizontal className="h-4 w-4" />{t("filters.budget")}</h3>
              <PriceRangeFilter
                minimumValue={minPrice}
                maximumValue={maxPrice}
                onMinimumChange={(value) => updateFilter(setMinPrice, value)}
                onMaximumChange={(value) => updateFilter(setMaxPrice, value)}
              />
              </section>
              <section aria-labelledby="vehicle-filter-location" className="min-w-0 space-y-5 rounded-xl border border-ui-border bg-surface-base/40 p-4 dark:bg-surface-base/20">
                <h3 id="vehicle-filter-location" className="flex items-center gap-2 border-b border-brand-100 pb-3 text-sm font-semibold text-brand-700 dark:border-ui-border dark:text-brand-300"><MapPin className="h-4 w-4" />{t("filters.location")}</h3>
              <div className="space-y-1.5 [&_label]:!font-semibold [&_label]:!text-[color:var(--color-primary-hover)] dark:[&_label]:!text-brand-300">
                <AddressAutocomplete
                  value={pickupAddress}
                  onChange={(value) => {
                    requestUrlSync();
                    setPickupAddress(value);
                  }}
                  onSelect={handlePickupAddressSelect}
                  onManualChange={handlePickupAddressManualChange}
                  label={t("filters.pickupAddress")}
                  placeholder={t("filters.pickupAddressPlaceholder")}
                />
              </div>

              <RadiusFilter
                value={radiusKm}
                onChange={(value) => updateFilter(setRadiusKm, value)}
              />
              </section>
              </div>
              <div className="flex flex-col gap-2 rounded-b-2xl border-t border-ui-border bg-surface-base/60 px-5 py-4 sm:flex-row sm:justify-end dark:bg-surface-base/30">
                <button
                  type="button"
                  onClick={clearAllFilters}
                  disabled={!hasResettableFilters}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-ui-border px-3 text-xs font-semibold text-text-secondary transition hover:bg-surface-base disabled:cursor-not-allowed disabled:opacity-40 dark:border-ui-border dark:text-text-muted dark:hover:bg-surface-elevated"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t("filters.reset")}
                </button>
                <button
                  type="button"
                  onClick={handleSearch}
                  className="ui-primary inline-flex min-h-11 min-w-[9rem] sm:flex-none items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 text-sm font-semibold transition"
                >
                  <Search className="h-4 w-4" />
                  {t("filters.apply")}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-3 px-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-400">
              {viewMode === "map" ? t("results.eyebrowMap") : t("results.eyebrowList")}
            </p>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-text-primary dark:text-white">
              {t("results.title", { area: selectedAreaLabel })}
            </h1>
            {isSearchReady && !isLoading && !listError ? (
              <p className="mt-1 text-sm font-medium text-text-muted dark:text-text-muted">
                {selectedRentalDays > 0
                  ? t("results.countFoundDays", { total: totalCount, days: selectedRentalDays })
                  : t("results.countFound", { total: totalCount })}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {isSearchReady && isLoading && (hasListResult || viewMode === "map") ? <span role="status" aria-label={t("results.updating")}><LoadingSpinner variant="inline" className="h-5 w-5" /></span> : null}
            <div className="inline-flex rounded-lg border border-ui-border bg-surface-card p-1 dark:border-ui-border dark:bg-surface-elevated" aria-label={t("results.viewModeAria")}>
              <button type="button" onClick={() => { setViewMode("list"); requestUrlSync(); }}
                aria-pressed={viewMode === "list"}
                className={cx("inline-flex min-h-9 items-center gap-1.5 !rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors", viewMode === "list" ? "ui-primary" : "text-text-secondary hover:bg-surface-subtle")}>
                <List className="h-4 w-4" /> {t("results.list")}
              </button>
              <button type="button" onClick={() => { setViewMode("map"); requestUrlSync(); }}
                aria-pressed={viewMode === "map"}
                className={cx("inline-flex min-h-9 items-center gap-1.5 !rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors", viewMode === "map" ? "ui-primary" : "text-text-secondary hover:bg-surface-subtle")}>
                <Map className="h-4 w-4" /> {t("results.map")}
              </button>
            </div>
            <label className="flex w-full items-center gap-2 text-sm font-medium text-text-muted dark:text-text-muted sm:w-auto">
              <span className="hidden sm:inline">{t("results.sort")}</span>
              <select
                value={sortBy}
                onChange={(event) => updateFilter(setSortBy, event.target.value)}
                className="h-10 min-w-0 flex-1 rounded-lg border border-ui-border bg-surface-card px-3 text-sm font-semibold text-text-secondary outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary sm:flex-none"
              >
                <option value="">{t("results.newest")}</option>
                {sortOptions.map((option) => (
                  <option key={option.value} value={option.value} disabled={option.value === "distance_asc" && !customerLocation}>{t(option.labelKey)}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {!isSearchReady ? (
          <div className="flex min-h-[360px] flex-col items-center justify-center rounded-md border border-ui-border bg-surface-card p-12 text-center shadow-sm dark:border-ui-border dark:bg-surface-elevated">
            <MapPin className="h-16 w-16 text-brand-300 dark:text-brand-700" />
            <p className="mt-4 text-base font-semibold text-text-secondary dark:text-text-secondary">
              {t("results.missingPeriod")}
            </p>
          </div>
        ) : viewMode === "map" ? (
          <Suspense fallback={<div className="flex h-[420px] items-center justify-center"><LoadingSpinner className="h-6 w-6 text-brand-600" /></div>}>
            <VehicleSearchMap params={mapParams} aiQuery={aiActiveQuery} aiFilters={mapAiFilters}
              aiSearching={aiSearching || Boolean(aiActiveQuery && !aiResultSignature)}
              aiSearchVersion={aiSearchVersion} aiPreview={aiMapPreview}
              center={customerLocation} pickupAddress={pickupAddress}
              radiusKm={parseBoundedNumber(radiusKm, 10, MIN_RADIUS_KM, MAX_RADIUS_KM)} queryString={vehicleSearchQuery} />
          </Suspense>
        ) : listError ? (
          <div role="alert" className="flex min-h-[360px] flex-col items-center justify-center rounded-md border border-ui-border bg-surface-card p-8 text-center">
            <AlertCircle className="h-10 w-10 text-text-muted" aria-hidden="true" />
            <p className="mt-4 text-base font-semibold text-text-primary">{t("results.loadErrorTitle")}</p>
            <p className="mt-2 max-w-md text-sm text-text-secondary">{listError === "ai" ? t("ai.error") : t("results.loadErrorDescription")}</p>
            <button type="button" onClick={() => {
              const failedSearch = failedAiSearchRef.current;
              if (listError === "ai" && failedSearch) void runAiSearch(failedSearch.page, failedSearch.query);
              else void load(page);
            }} className="ui-primary mt-6 inline-flex min-h-11 items-center justify-center rounded-md px-5 text-sm font-semibold">{t("common:retry")}</button>
          </div>
        ) : isLoading && !hasListResult ? (
          <ScooterLoading className="min-h-[360px]" />
        ) : isLoading && items.length === 0 ? (
          <div role="status" className="flex min-h-[360px] items-center justify-center text-sm text-text-secondary">{t("results.updating")}</div>
        ) : items.length === 0 ? (
          <div className="flex min-h-[360px] flex-col items-center justify-center rounded-md border border-ui-border bg-surface-card p-12 text-center shadow-sm dark:border-ui-border dark:bg-surface-elevated">
            <Car className="h-16 w-16 text-slate-300 dark:text-text-muted" />
            <p className="mt-4 text-sm font-semibold text-text-secondary">{t("results.emptyTitle")}</p>
            <p className="mt-2 text-xs text-text-muted">{t("results.emptyDescription")}</p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="ui-primary mt-6 inline-flex h-10 items-center justify-center rounded-md px-5 text-xs font-semibold transition"
            >
              {t("results.emptyAction")}
            </button>
          </div>
        ) : (
          <div aria-busy={isLoading} {...(isLoading ? { inert: "" } : {})} className={cx("grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4", isLoading && "pointer-events-none opacity-60")}>
            {items.map((vehicle) => {
              const detailTarget = `/vehicle/${vehicle.id}${vehicleSearchQuery ? `?${vehicleSearchQuery}` : ""}`;
              const bookingTarget = token && user
                ? appendRentalPeriod(`/booking/new?vehicleId=${vehicle.id}`, pickupDate, returnDate)
                : detailTarget;

              return (
                <VehicleCard
                  key={vehicle.id}
                  vehicle={vehicle}
                  onOpen={() => navigate(detailTarget)}
                  onBook={() => navigate(bookingTarget)}
                  bookLabel={token && user ? t("vehicleCard.bookNow") : t("vehicleCard.rentNow")}
                  isFavorite={favoriteIds.has(vehicle.id)}
                  favoriteLoading={favoriteLoadingId === vehicle.id}
                  onToggleFavorite={() => void toggleFavorite(vehicle.id)}
                />
              );
            })}
          </div>
        )}

        {viewMode === "list" && !isLoading && totalPages > 1 ? (
          <div className="mt-10 flex items-center justify-between border-t border-ui-border px-1 pt-6 dark:border-ui-border">
            <div className="text-xs font-medium text-text-muted dark:text-text-muted">
              {t("results.page", { page, total: totalPages })}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => goToPage(page - 1)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-ui-border text-text-muted transition hover:bg-surface-base disabled:opacity-30 dark:border-ui-border dark:text-text-muted dark:hover:bg-surface-elevated"
              >
                <ChevronLeft className="h-4.5 w-4.5" />
              </button>
              {pageNumbers.map((item, index) =>
                item === "..." ? (
                  <span key={`ellipsis-${index}`} className="inline-flex h-9 w-9 items-center justify-center text-xs text-text-muted">
                    ...
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => goToPage(item)}
                    className={cx(
                      "inline-flex h-9 w-9 items-center justify-center rounded-md text-xs font-medium transition",
                      item === page
                        ? "ui-primary"
                        : "border border-ui-border text-text-secondary hover:bg-surface-base dark:border-ui-border dark:text-text-muted dark:hover:bg-surface-elevated",
                    )}
                  >
                    {item}
                  </button>
                ),
              )}
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => goToPage(page + 1)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-ui-border text-text-muted transition hover:bg-surface-base disabled:opacity-30 dark:border-ui-border dark:text-text-muted dark:hover:bg-surface-elevated"
              >
                <ChevronRight className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
