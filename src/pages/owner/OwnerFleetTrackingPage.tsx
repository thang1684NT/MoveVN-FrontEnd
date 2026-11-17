import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AlertTriangle, Clock3, ExternalLink, Loader2, MapPin, Navigation, RefreshCw } from "lucide-react";
import Button from "@/components/common/Button";
import Card from "@/components/ui/Card";
import FleetTrackingMap from "@/features/tracking/components/FleetTrackingMap";
import TrackingInfoButton from "@/features/tracking/components/TrackingInfoButton";
import { useFleetTracking } from "@/features/tracking/useFleetTracking";
import { useTrackingStore } from "@/features/tracking/trackingStore";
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
  lastUpdatedAt: string | null;
  isMock: boolean;
};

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
  if (row.sharingState === "paused") return "border-amber-200 bg-amber-50 text-amber-700";
  if (row.state === "stale") return "border-red-200 bg-red-50 text-red-700";
  if (row.sharingState === "declined" || row.sharingState === "notShared" || row.state === "none") {
    return "border-slate-200 bg-slate-100 text-slate-600";
  }
  if (row.state === "live") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  return "border-slate-200 bg-slate-100 text-slate-600";
}

export default function OwnerFleetTrackingPage() {
  const { t } = useTranslation("tracking");
  const navigate = useNavigate();
  const { items, loading, failed, updatedAt, refresh } = useFleetTracking();
  const positions = useTrackingStore((state) => state.positions);
  const statuses = useTrackingStore((state) => state.statuses);
  const sharingStates = useTrackingStore((state) => state.sharingStates);
  const [selectedBookingId, setSelectedBookingId] = useState<number | null>(null);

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
      lastUpdatedAt: position?.lastUpdatedAt ?? item.lastUpdatedAt,
      isMock: position?.isMock ?? item.isMock ?? false,
    };
  }), [items, positions, statuses, sharingStates]);

  const mapVehicles = useMemo(
    () => rows
      .filter((row) => row.latitude != null && row.longitude != null)
      .map((row) => ({
        bookingId: row.bookingId,
        label: row.licensePlate || t("fleet.vehicleFallback", { id: row.vehicleId }),
        latitude: row.latitude!,
        longitude: row.longitude!,
        state: row.state,
        selected: row.bookingId === selectedBookingId,
      })),
    [rows, selectedBookingId, t],
  );

  const lastUpdated = updatedAt ? new Date(updatedAt).toLocaleTimeString("vi-VN") : null;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text-primary">{t("fleet.title")}</h1>
          <p className="text-sm text-text-secondary">{t("fleet.subtitle", { count: rows.length })}</p>
          {lastUpdated && (
            <p className="mt-1 flex items-center gap-1 text-xs text-text-muted">
              <Clock3 className="h-3.5 w-3.5" /> {t("fleet.updatedAt", { time: lastUpdated })}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <TrackingInfoButton />
          <Button variant="secondary" size="sm" onClick={() => void refresh()} isLoading={loading && rows.length > 0} className="font-semibold">
            <RefreshCw className="h-4 w-4" />
            {t("fleet.refresh")}
          </Button>
        </div>
      </div>

      {loading && rows.length === 0 ? (
        <Card className="flex items-center justify-center gap-2 p-12 text-sm text-text-secondary">
          <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
          {t("fleet.loading")}
        </Card>
      ) : failed && rows.length === 0 ? (
        <Card className="space-y-3 p-8 text-center">
          <p className="text-sm text-red-600">{t("fleet.error")}</p>
          <Button variant="primary" size="sm" onClick={() => void refresh()}>{t("fleet.retry")}</Button>
        </Card>
      ) : rows.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 p-12 text-center">
          <MapPin className="h-8 w-8 text-slate-300" />
          <p className="text-sm text-text-secondary">{t("fleet.empty")}</p>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Card className="overflow-hidden p-0">
            <div className="relative h-[58vh] min-h-[360px] w-full">
              <FleetTrackingMap
                vehicles={mapVehicles}
                onSelect={(bookingId) => setSelectedBookingId(bookingId)}
                onOpenDetail={(bookingId) => navigate(`/owner/bookings/${bookingId}/tracking`)}
                openDetailLabel={t("fleet.viewTracking")}
                className="h-full w-full"
              />
              {mapVehicles.length === 0 && (
                <div className="absolute inset-0 z-[1000] flex items-center justify-center bg-white/70">
                  <p className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600 shadow-sm">
                    {t("fleet.state.none")}
                  </p>
                </div>
              )}
            </div>
          </Card>

          <div className="space-y-2">
            {rows.map((row) => {
              const updated = row.lastUpdatedAt ? new Date(row.lastUpdatedAt).toLocaleTimeString("vi-VN") : null;
              const outOfSignal = row.state === "stale" || row.sharingState === "paused";
              return (
                <Card
                  key={row.bookingId}
                  className={`p-3 transition-colors ${row.bookingId === selectedBookingId ? "border-brand-300 ring-1 ring-brand-200" : ""} ${outOfSignal ? "border-red-200 bg-red-50/40" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-text-primary">
                        {row.licensePlate || t("fleet.licensePlateUnknown")}
                      </p>
                      <p className="truncate text-xs text-text-muted">{t("fleet.bookingCode", { code: row.bookingCode })}</p>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeClass(row)}`}>
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      {t(statusLabelKey(row))}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center gap-3 text-xs text-text-muted">
                    {updated && (
                      <span className="flex items-center gap-1">
                        <Clock3 className="h-3.5 w-3.5" /> {t("fleet.updatedAt", { time: updated })}
                      </span>
                    )}
                    {row.isMock && (
                      <span className="flex items-center gap-1 text-amber-700">
                        <AlertTriangle className="h-3.5 w-3.5" /> {t("live.mockWarning")}
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setSelectedBookingId(row.bookingId)}
                      className="inline-flex items-center gap-1 text-brand-700 hover:underline"
                    >
                      <MapPin className="h-3.5 w-3.5" /> {t("fleet.viewTracking")}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/owner/bookings/${row.bookingId}/tracking`)}
                      className="inline-flex items-center gap-1 text-text-secondary hover:text-text-primary"
                    >
                      <Navigation className="h-3.5 w-3.5" /> {t("fleet.openDetail")}
                    </button>
                    <Link
                      to={`/owner/bookings/${row.bookingId}`}
                      className="inline-flex items-center gap-1 text-text-secondary hover:text-text-primary"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> #{row.bookingId}
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
