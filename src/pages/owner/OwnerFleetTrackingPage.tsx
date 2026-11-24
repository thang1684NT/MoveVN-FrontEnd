import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle, Car, Clock3, ExternalLink, Gauge, Loader2, MapPin,
  Maximize2, Minimize2, Navigation, RefreshCw, Search, SearchX, Wifi,
} from "lucide-react";
import Button from "@/components/common/Button";
import Card from "@/components/ui/Card";
import FleetTrackingMap, { type FleetBasemap } from "@/features/tracking/components/FleetTrackingMap";
import TrackingInfoButton from "@/features/tracking/components/TrackingInfoButton";
import GpsFeatureDisabled from "@/features/tracking/components/GpsFeatureDisabled";
import { useGpsTrackingEnabled } from "@/features/systemConfig/configService";
import { useFleetTracking } from "@/features/tracking/useFleetTracking";
import { getApiErrorMessage } from "@/services/apiClient";
import { showToast } from "@/components/common/toastStore";
import { useTrackingStore } from "@/features/tracking/trackingStore";
import { getGpsAddress, requestGpsEnable } from "@/features/tracking/trackingService";
import type { GpsLiveState, GpsSharingState } from "@/features/tracking/types";

type FleetRow = {
  bookingId: number;
  bookingCode: string;
  vehicleId: number;
  licensePlate: string | null;
  state: GpsLiveState;
  sharingState: GpsSharingState;
  latitude: number | null;
  longitude: number | null;
  speedKmh?: number | null;
  lastUpdatedAt: string | null;
  isMock: boolean;
};

type AddressState = { status: "idle" | "loading" | "done" | "error"; text?: string };

const FLEET_BASEMAP_OPTIONS: Array<{ key: FleetBasemap; label: string }> = [
  { key: "voyager", label: "Voyager" },
  { key: "positron", label: "Positron" },
  { key: "dark", label: "Dark" },
];

const FILTER_CHIPS: Array<{ key: GpsLiveState | "all"; dot: string }> = [
  { key: "all", dot: "bg-slate-400" },
  { key: "live", dot: "bg-emerald-500" },
  { key: "stale", dot: "bg-amber-500" },
  { key: "none", dot: "bg-slate-400" },
];

/** Nhãn ưu tiên lý do khách chủ động dừng/từ chối hơn trạng thái mất tín hiệu. */
function statusLabelKey(row: FleetRow) {
  if (row.sharingState === "paused") return "fleet.sharing.paused";
  if (row.sharingState === "declined") return "fleet.sharing.declined";
  if (row.sharingState === "notShared") return "fleet.sharing.notShared";
  if (row.state === "stale") return "fleet.state.stale";
  if (row.state === "ended") return "fleet.state.ended";
  if (row.state === "live") return "fleet.state.live";
  return "fleet.state.none";
}

function badgeClass(row: FleetRow) {
  if (row.sharingState === "paused") return "border-amber-200 bg-amber-50 text-amber-800";
  if (row.state === "stale") return "border-amber-200 bg-amber-50 text-amber-800";
  if (row.sharingState === "declined" || row.sharingState === "notShared" || row.state === "none") {
    return "border-slate-200 bg-slate-100 text-slate-600";
  }
  if (row.state === "live") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  return "border-slate-200 bg-slate-100 text-slate-600";
}

function badgeDotClass(row: FleetRow) {
  if (row.sharingState === "paused" || row.state === "stale") return "bg-amber-500";
  if (row.sharingState === "declined" || row.sharingState === "notShared") return "bg-slate-400";
  if (row.state === "live") return "bg-emerald-500";
  return "bg-slate-400";
}

export default function OwnerFleetTrackingPage() {
  const { t } = useTranslation("tracking");
  const navigate = useNavigate();
  const gpsEnabled = useGpsTrackingEnabled();
  const { items, loading, failed, updatedAt, refresh } = useFleetTracking();
  const positions = useTrackingStore((state) => state.positions);
  const statuses = useTrackingStore((state) => state.statuses);
  const sharingStates = useTrackingStore((state) => state.sharingStates);

  const [selectedBookingId, setSelectedBookingId] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<GpsLiveState | "all">("all");
  const [query, setQuery] = useState("");
  const [basemap, setBasemap] = useState<FleetBasemap>("voyager");
  const [addresses, setAddresses] = useState<Record<number, AddressState>>({});
  const [requestingIds, setRequestingIds] = useState<Record<number, boolean>>({});

  // Phím Escape thoát chế độ phóng to bản đồ.
  useEffect(() => {
    if (!expanded) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  const rows = useMemo<FleetRow[]>(() => items.map((item) => {
    const position = positions[item.bookingId];
    return {
      bookingId: item.bookingId,
      bookingCode: item.bookingCode,
      vehicleId: item.vehicleId,
      licensePlate: item.licensePlate ?? null,
      state: statuses[item.bookingId] ?? item.state,
      sharingState: sharingStates[item.bookingId] ?? item.sharingState,
      latitude: position?.latitude ?? item.latitude,
      longitude: position?.longitude ?? item.longitude,
      speedKmh: position?.speedKmh ?? item.speedKmh ?? null,
      lastUpdatedAt: position?.lastUpdatedAt ?? item.lastUpdatedAt,
      isMock: position?.isMock ?? item.isMock ?? false,
    };
  }), [items, positions, statuses, sharingStates]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter !== "all" && row.state !== filter) return false;
      if (!q) return true;
      const plate = (row.licensePlate ?? "").toLowerCase();
      return plate.includes(q) || row.bookingCode.toLowerCase().includes(q);
    });
  }, [rows, filter, query]);

  const stateCounts = useMemo(() => {
    let live = 0, stale = 0, none = 0;
    for (const row of rows) {
      if (row.state === "live") live += 1;
      else if (row.state === "stale") stale += 1;
      else none += 1;
    }
    return { live, stale, none, total: rows.length };
  }, [rows]);

  const mapVehicles = useMemo(
    () => filteredRows
      .filter((row) => row.latitude != null && row.longitude != null)
      .map((row) => ({
        bookingId: row.bookingId,
        label: row.licensePlate || t("fleet.vehicleFallback", { id: row.vehicleId }),
        latitude: row.latitude!,
        longitude: row.longitude!,
        state: row.state,
        speedKmh: row.speedKmh,
        lastUpdatedAt: row.lastUpdatedAt,
        bookingCode: row.bookingCode,
        selected: row.bookingId === selectedBookingId,
      })),
    [filteredRows, selectedBookingId, t],
  );

  // Chỉ gọi Goong reverse geocode khi người dùng thực sự cần — không gọi hàng loạt.
  const loadAddress = useCallback((bookingId: number, latitude: number, longitude: number) => {
    setAddresses((current) => {
      const existing = current[bookingId];
      if (existing?.status === "loading") return current;
      return { ...current, [bookingId]: { status: "loading" } };
    });
    void getGpsAddress(bookingId, latitude, longitude)
      .then((text) => {
        setAddresses((current) => ({ ...current, [bookingId]: { status: "done", text: text ?? undefined } }));
      })
      .catch(() => {
        setAddresses((current) => ({ ...current, [bookingId]: { status: "error" } }));
      });
  }, []);

  // Chủ xe yêu cầu khách bật/bật lại GPS — chỉ gửi thông báo, không bật hộ được.
  const handleRequestGps = useCallback(async (bookingId: number) => {
    setRequestingIds((current) => ({ ...current, [bookingId]: true }));
    try {
      await requestGpsEnable(bookingId);
      showToast({ type: "success", title: t("live.toastRequestedTitle"), message: t("live.toastRequestedMessage") });
    } catch (error) {
      showToast({ type: "error", title: t("live.toastRequestErrorTitle"), message: getApiErrorMessage(error, t("live.toastRequestErrorMessage")) });
    } finally {
      setRequestingIds((current) => ({ ...current, [bookingId]: false }));
    }
  }, [t]);

  const renderFleetPopup = useCallback((vehicle: { bookingId: number; label: string; state: GpsLiveState; speedKmh?: number | null; lastUpdatedAt?: string | null; bookingCode?: string }) => {
    const time = vehicle.lastUpdatedAt ? new Date(vehicle.lastUpdatedAt).toLocaleTimeString("vi-VN") : null;
    const addressState = addresses[vehicle.bookingId];
    const target = items.find((item) => item.bookingId === vehicle.bookingId);
    const latitude = target?.latitude;
    const longitude = target?.longitude;
    return (
      <div className="space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <p className="font-extrabold tracking-wide text-slate-900">{vehicle.label}</p>
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
            vehicle.state === "live" ? "border-emerald-200 bg-emerald-50 text-emerald-700"
            : vehicle.state === "stale" ? "border-amber-200 bg-amber-50 text-amber-800"
            : "border-slate-200 bg-slate-100 text-slate-600"
          }`}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {t(`fleet.state.${vehicle.state}`)}
          </span>
        </div>
        {vehicle.bookingCode && <p className="text-[11px] text-slate-500">{t("fleet.bookingCode", { code: vehicle.bookingCode })}</p>}
        <div className="flex items-center gap-3 text-[11px] text-slate-600">
          {time && <span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3" />{time}</span>}
          {typeof vehicle.speedKmh === "number" && <span className="inline-flex items-center gap-1"><Gauge className="h-3 w-3" />{t("fleet.speedKmh", { speed: Math.round(vehicle.speedKmh) })}</span>}
        </div>
        {latitude != null && longitude != null && (
          <p className="font-mono text-[10px] text-slate-500">{t("fleet.coordinates", { lat: latitude.toFixed(5), lng: longitude.toFixed(5) })}</p>
        )}
        <div className="text-[11px] text-slate-600">
          {addressState?.status === "loading" ? (
            <span className="inline-flex items-center gap-1 text-slate-500"><Loader2 className="h-3 w-3 animate-spin" />{t("fleet.fetchingAddress")}</span>
          ) : addressState?.status === "done" && addressState.text ? (
            <button type="button" className="inline-flex items-start gap-1 text-left font-semibold text-violet-700 hover:underline" onClick={() => latitude != null && longitude != null && loadAddress(vehicle.bookingId, latitude, longitude)}>
              <MapPin className="mt-0.5 h-3 w-3 shrink-0" />{addressState.text}
            </button>
          ) : addressState?.status === "error" ? (
            <button type="button" className="inline-flex items-center gap-1 font-semibold text-violet-700 hover:underline" onClick={() => latitude != null && longitude != null && loadAddress(vehicle.bookingId, latitude, longitude)}>
              <MapPin className="h-3 w-3" />{t("fleet.fetchAddress")}
            </button>
          ) : (
            <button type="button" className="inline-flex items-center gap-1 font-semibold text-violet-700 hover:underline" onClick={() => latitude != null && longitude != null && loadAddress(vehicle.bookingId, latitude, longitude)}>
              <MapPin className="h-3 w-3" />{t("fleet.fetchAddress")}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => navigate(`/owner/bookings/${vehicle.bookingId}/tracking`)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-2 py-1.5 text-[11px] font-bold text-white transition hover:bg-violet-700"
        >
          <Navigation className="h-3.5 w-3.5" />{t("fleet.viewTracking")}
        </button>
      </div>
    );
  }, [addresses, items, t, navigate, loadAddress]);

  const lastUpdated = updatedAt ? new Date(updatedAt).toLocaleTimeString("vi-VN") : null;

  const renderBasemapSwitcher = () => (
    <div className="flex overflow-hidden rounded-xl border border-ui-border bg-surface-card/95 shadow-sm backdrop-blur">
      {FLEET_BASEMAP_OPTIONS.map((option) => (
        <button
          key={option.key}
          type="button"
          onClick={() => setBasemap(option.key)}
          aria-pressed={basemap === option.key}
          className={`px-3 py-2 text-[11px] font-semibold transition-colors ${
            basemap === option.key
              ? "bg-brand-600 text-white"
              : "text-text-secondary hover:bg-surface-hover hover:text-text-primary"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );

  const renderRefreshButton = (isLoadingExtra = false) => (
    <Button variant="secondary" size="sm" onClick={() => void refresh()} isLoading={(loading && rows.length > 0) || isLoadingExtra} className="font-semibold">
      <RefreshCw className="h-4 w-4" />
      {t("fleet.refresh")}
    </Button>
  );

  const emptyState = rows.length === 0 && !loading && !failed;
  const hasMatches = filteredRows.length > 0;

  const renderMap = (heightClass: string) => (
    <FleetTrackingMap
      vehicles={mapVehicles}
      onSelect={(bookingId) => setSelectedBookingId(bookingId)}
      renderPopup={renderFleetPopup}
      className={heightClass}
      basemap={basemap}
    />
  );

  if (!gpsEnabled) {
    if (gpsEnabled === null) {
      return (
        <div className="flex items-center justify-center p-12 text-sm text-text-secondary">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-brand-600" />
          {t("fleet.loading")}
        </div>
      );
    }
    return <GpsFeatureDisabled backTo="/owner/bookings" backLabel={t("disabled.backToBookings")} />;
  }

  return (
    <div className={`mx-auto w-full ${expanded ? "max-w-none p-0" : "max-w-6xl p-4 md:p-4"}`}>
      {expanded ? (
        /* ═══════════ Chế độ phóng to bản đồ (Escape để thoát) ═══════════ */
        <div className="fixed inset-0 z-[1000] flex flex-col bg-surface-base" role="dialog" aria-modal="true" aria-label={t("fleet.expandMap")}>
          <div className="flex shrink-0 items-center gap-3 border-b border-ui-border bg-surface-card px-4 py-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-600 to-violet-800 text-white">
              <Navigation className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-text-primary">{t("fleet.title")}</p>
              <p className="truncate text-[11px] text-text-muted">{t("fleet.subtitle", { count: stateCounts.total })}</p>
            </div>
            {renderBasemapSwitcher()}
            <Button variant="secondary" size="sm" onClick={() => void refresh()} isLoading={loading && rows.length > 0}>
              <RefreshCw className="h-4 w-4" />
            </Button>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              title={t("fleet.collapseMap")}
              aria-label={t("fleet.collapseMap")}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-ui-border bg-surface-card text-text-secondary transition hover:bg-surface-hover hover:text-text-primary"
            >
              <Minimize2 className="h-4 w-4" />
            </button>
          </div>
          <div className="relative min-h-0 flex-1">
            {renderMap("h-full w-full")}
          </div>
        </div>
      ) : (
        /* ═══════════ Chế độ thường ═══════════ */
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-text-primary">{t("fleet.title")}</h1>
              <p className="text-sm text-text-secondary">{t("fleet.subtitle", { count: rows.length })}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-text-muted">
                {lastUpdated && (
                  <span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" /> {t("fleet.updatedAt", { time: lastUpdated })}</span>
                )}
                <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" />Live {stateCounts.live}</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-500" />Stale {stateCounts.stale}</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-slate-400" />{t("fleet.state.none")} {stateCounts.none}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <TrackingInfoButton />
              {renderRefreshButton()}
            </div>
          </div>

          {loading && rows.length === 0 ? (
            <Card className="mt-3 flex items-center justify-center gap-2 p-12 text-sm text-text-secondary">
              <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
              {t("fleet.loading")}
            </Card>
          ) : failed && rows.length === 0 ? (
            <Card className="mt-3 space-y-3 p-8 text-center">
              <p className="text-sm text-red-600">{t("fleet.error")}</p>
              <Button variant="primary" size="sm" onClick={() => void refresh()}>{t("fleet.retry")}</Button>
            </Card>
          ) : emptyState ? (
            <Card className="mt-3 flex flex-col items-center gap-2 p-12 text-center">
              <MapPin className="h-8 w-8 text-slate-300" />
              <p className="text-sm text-text-secondary">{t("fleet.empty")}</p>
            </Card>
          ) : (
            <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
              {/* ─── Bản đồ ─── */}
              <Card className="relative overflow-hidden p-0">
                <div className="relative h-[72vh] min-h-[440px] w-full">
                  {renderMap("h-full w-full")}
                  <div className="absolute right-3 top-3 z-[1000] flex items-center gap-2">
                    {renderBasemapSwitcher()}
                    <button
                      type="button"
                      onClick={() => setExpanded(true)}
                      title={t("fleet.expandMap")}
                      aria-label={t("fleet.expandMap")}
                      className="grid h-9 w-9 place-items-center rounded-xl border border-ui-border bg-surface-card/95 text-text-secondary shadow-sm backdrop-blur transition hover:bg-surface-hover hover:text-text-primary"
                    >
                      <Maximize2 className="h-4 w-4" />
                    </button>
                  </div>
                  {mapVehicles.length === 0 && (
                    <div className="absolute inset-0 z-[1000] flex items-center justify-center bg-white/70">
                      <p className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600 shadow-sm">
                        {t("fleet.state.none")}
                      </p>
                    </div>
                  )}
                </div>
              </Card>

              {/* ─── Danh sách + lọc ─── */}
              <aside className="space-y-2">
                <Card className="p-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                    <input
                      type="text"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder={t("fleet.searchPlaceholder")}
                      className="w-full rounded-xl border border-ui-border bg-surface-base py-2 pl-9 pr-3 text-sm text-text-primary outline-none transition placeholder:text-text-muted focus:border-brand-400 focus:ring-2 focus:ring-violet-100"
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {FILTER_CHIPS.map(({ key, dot }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setFilter(key)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                          filter === key
                            ? "border-brand-600 bg-brand-600 text-white"
                            : "border-ui-border bg-surface-base text-text-secondary hover:border-brand-300 hover:text-brand-700"
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${filter === key ? "bg-white/80" : dot}`} />
                        {key === "all" ? t("fleet.filter.all") : t(`fleet.filter.${key}`)}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-[10px] text-text-muted">{t("fleet.rowsShown", { shown: filteredRows.length, total: rows.length })}</p>
                </Card>

                <div className="max-h-[62vh] space-y-2 overflow-y-auto pr-0.5">
                  {!hasMatches ? (
                    <Card className="flex flex-col items-center gap-2 p-8 text-center">
                      <SearchX className="h-7 w-7 text-slate-300" />
                      <p className="text-sm text-text-secondary">{t("fleet.noMatch")}</p>
                    </Card>
                  ) : null}
                  {filteredRows.map((row) => {
                    const updated = row.lastUpdatedAt ? new Date(row.lastUpdatedAt).toLocaleTimeString("vi-VN") : null;
                    const outOfSignal = row.state === "stale" || row.sharingState === "paused";
                    const addressState = addresses[row.bookingId];
                    return (
                      <Card
                        key={row.bookingId}
                        className={`p-3 transition-colors ${row.bookingId === selectedBookingId ? "border-brand-300 ring-1 ring-brand-200" : ""} ${outOfSignal ? "border-amber-200 bg-amber-50/40" : ""}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-violet-100 bg-violet-50 text-violet-700">
                              <Car className="h-5 w-5" />
                            </span>
                            <div className="min-w-0">
                              <p className="font-mono text-base font-extrabold tracking-wide text-text-primary">
                                {row.licensePlate || t("fleet.licensePlateUnknown")}
                              </p>
                              <p className="truncate text-[11px] text-text-muted">{t("fleet.bookingCode", { code: row.bookingCode })}</p>
                            </div>
                          </div>
                          <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${badgeClass(row)}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${badgeDotClass(row)}`} />
                            {t(statusLabelKey(row))}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-text-muted">
                          {updated && (
                            <span className="flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" /> {t("fleet.updatedAt", { time: updated })}</span>
                          )}
                          {typeof row.speedKmh === "number" && (
                            <span className="flex items-center gap-1"><Gauge className="h-3.5 w-3.5" /> {t("fleet.speedKmh", { speed: Math.round(row.speedKmh) })}</span>
                          )}
                          {row.isMock && (
                            <span className="flex items-center gap-1 font-semibold text-amber-700"><AlertTriangle className="h-3.5 w-3.5" /> {t("live.mockWarning")}</span>
                          )}
                        </div>

                        <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                          {addressState?.status === "loading" ? (
                            <span className="inline-flex items-center gap-1 text-text-muted"><Loader2 className="h-3 w-3 animate-spin" />{t("fleet.fetchingAddress")}</span>
                          ) : addressState?.status === "done" && addressState.text ? (
                            <button type="button" onClick={() => row.latitude != null && row.longitude != null && loadAddress(row.bookingId, row.latitude, row.longitude)} className="text-left font-semibold text-violet-700 hover:underline">
                              {addressState.text}
                            </button>
                          ) : (
                            <button type="button" onClick={() => row.latitude != null && row.longitude != null && loadAddress(row.bookingId, row.latitude, row.longitude)} className="font-semibold text-violet-700 hover:underline">
                              {t("fleet.fetchAddress")}
                            </button>
                          )}
                        </div>

                        <div className="mt-2 flex items-center gap-2 border-t border-ui-border/60 pt-2">
                          <button
                            type="button"
                            onClick={() => setSelectedBookingId(row.bookingId)}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1.5 text-[11px] font-bold text-brand-700 transition hover:bg-brand-100"
                          >
                            <MapPin className="h-3.5 w-3.5" /> {t("fleet.viewTracking")}
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/owner/bookings/${row.bookingId}/tracking`)}
                            title={t("fleet.openDetail")}
                            aria-label={t("fleet.openDetail")}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-ui-border text-text-secondary transition hover:bg-surface-hover hover:text-text-primary"
                          >
                            <Navigation className="h-4 w-4" />
                          </button>
                          {/* Xe không có tín hiệu chia sẻ GPS/đang stale → đổi nút "mở trang chi tiết" thành "yêu cầu khách bật GPS" */}
                          {(row.state === "none" || row.state === "stale" || row.sharingState === "notShared" || row.sharingState === "declined" || row.sharingState === "paused") ? (
                            <button
                              type="button"
                              onClick={() => void handleRequestGps(row.bookingId)}
                              disabled={requestingIds[row.bookingId]}
                              title={t("live.requestGps")}
                              aria-label={t("live.requestGps")}
                              className="grid h-8 w-8 place-items-center rounded-lg border border-amber-300 bg-amber-50 text-amber-700 transition hover:bg-amber-100 hover:text-amber-800 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {requestingIds[row.bookingId]
                                ? <Loader2 className="h-4 w-4 animate-spin" />
                                : <Wifi className="h-4 w-4" />}
                            </button>
                          ) : (
                            <Link
                              to={`/owner/bookings/${row.bookingId}`}
                              title={`#${row.bookingId}`}
                              aria-label={`#${row.bookingId}`}
                              className="grid h-8 w-8 place-items-center rounded-lg border border-ui-border text-text-secondary transition hover:bg-surface-hover hover:text-text-primary"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Link>
                          )}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </aside>
            </div>
          )}
        </>
      )}
    </div>
  );
}
