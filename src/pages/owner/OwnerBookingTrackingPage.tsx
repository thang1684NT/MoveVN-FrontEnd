import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, AlertTriangle, Crosshair, Loader2, MapPin, Navigation } from "lucide-react";
import Button from "@/components/common/Button";
import Card from "@/components/ui/Card";
import { showToast } from "@/components/common/toastStore";
import { getApiErrorMessage } from "@/services/apiClient";
import { getBookingById } from "@/features/booking/bookingService";
import { getGpsAddress, getGpsLivePosition, getGpsRoute, requestGpsEnable } from "@/features/tracking/trackingService";
import { useTrackingStore } from "@/features/tracking/trackingStore";
import { useTrackingConnection } from "@/features/tracking/useTrackingConnection";
import VehicleTrackingMap from "@/features/tracking/components/VehicleTrackingMap";
import TrackingInfoButton from "@/features/tracking/components/TrackingInfoButton";
import GpsCoordinateLog from "@/features/tracking/components/GpsCoordinateLog";
import GpsFeatureDisabled from "@/features/tracking/components/GpsFeatureDisabled";
import { useGpsTrackingEnabled } from "@/features/systemConfig/configService";
import { mergeLogPoints, rewindPath, splitPathAtGaps, type GpsLogPoint } from "@/features/tracking/gpsLogPoints";
import type { GpsLiveState, GpsRoutePointResponse } from "@/features/tracking/types";

const STATE_BADGE: Record<GpsLiveState, { labelKey: string; className: string }> = {
  live: { labelKey: "badge.live", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  stale: { labelKey: "badge.stale", className: "border-red-200 bg-red-50 text-red-700" },
  ended: { labelKey: "badge.ended", className: "border-slate-200 bg-slate-100 text-slate-600" },
  none: { labelKey: "badge.none", className: "border-slate-200 bg-slate-100 text-slate-600" },
};

const SHARING_BADGE: Partial<Record<string, { labelKey: string; className: string }>> = {
  paused: { labelKey: "badge.sharingPaused", className: "border-amber-200 bg-amber-50 text-amber-700" },
  declined: { labelKey: "badge.sharingDeclined", className: "border-slate-200 bg-slate-100 text-slate-600" },
  notShared: { labelKey: "badge.notShared", className: "border-slate-200 bg-slate-100 text-slate-600" },
  ended: { labelKey: "badge.ended", className: "border-slate-200 bg-slate-100 text-slate-600" },
};

export default function OwnerBookingTrackingPage() {
  const { t } = useTranslation("tracking");
  const { id } = useParams();
  const bookingId = id ? Number(id) : NaN;
  const gpsEnabled = useGpsTrackingEnabled();

  const [bookingName, setBookingName] = useState<string>(`Booking #${bookingId}`);
  const [loading, setLoading] = useState(true);
  const [trackingActive, setTrackingActive] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [logPoints, setLogPoints] = useState<GpsLogPoint[]>([]);
  // Mốc đang xem lại (null = đang theo dõi trực tiếp).
  const [inspectedPoint, setInspectedPoint] = useState<GpsLogPoint | null>(null);

  // Vị trí + trạng thái realtime qua SignalR; REST chỉ dùng cho lần đầu và fallback.
  // Cờ tắt thì không mở kết nối realtime làm gì.
  const { position, status, sharingState, connectionStatus } = useTrackingConnection(
    Number.isFinite(bookingId) && gpsEnabled === true ? bookingId : null,
  );

  // Đổi booking thì bỏ chế độ xem lại để không giữ mốc của chuyến trước.
  useEffect(() => {
    setInspectedPoint(null);
  }, [bookingId]);

  useEffect(() => {
    if (!Number.isFinite(bookingId)) return;
    if (gpsEnabled !== true) {
      if (gpsEnabled === false) setLoading(false);
      return;
    }
    let active = true;
    void (async () => {
      try {
        const [booking, live, routePoints] = await Promise.all([
          getBookingById(bookingId),
          getGpsLivePosition(bookingId).catch(() => null),
          getGpsRoute(bookingId).catch(() => [] as GpsRoutePointResponse[]),
        ]);
        if (!active) return;
        setBookingName(booking.vehicleName || t("live.vehicleFallback", { id: booking.vehicleId }));
        // Nhật ký toạ độ: gộp với điểm realtime đã về trước khi REST trả lời (dedupe theo mốc thời gian).
        setLogPoints((current) => mergeLogPoints(
          routePoints.map((point) => ({
            timestamp: point.timestamp,
            latitude: point.latitude,
            longitude: point.longitude,
            speedKmh: point.speedKmh ?? null,
          })),
          current,
        ));
        if (live) {
          setTrackingActive(live.trackingActive);
          const store = useTrackingStore.getState();
          // Trạng thái chia sẻ luôn có (kể cả chưa từng có toạ độ).
          store.setSharingState(bookingId, live.sharingState);
          store.setStatus(bookingId, live.state);
          // SignalR chưa đẩy điểm nào thì seed vị trí ban đầu từ REST.
          if (!store.positions[bookingId] && live.lastUpdatedAt) {
            if (live.latitude != null && live.longitude != null) {
              store.setPosition(bookingId, {
                latitude: live.latitude,
                longitude: live.longitude,
                speedKmh: live.speedKmh,
                heading: live.heading,
                isMock: live.isMock,
                status: live.status,
                lastUpdatedAt: live.lastUpdatedAt,
              });
            }
          }
        }
      } catch {
        // Booking load lỗi: vẫn để map hiển thị trạng thái none.
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [bookingId, gpsEnabled, t]);

  // Nhật ký toạ độ: thêm điểm mới ngay khi SignalR/REST cập nhật (bỏ qua trùng lặp).
  useEffect(() => {
    if (!position?.lastUpdatedAt) return;
    const next: GpsLogPoint = {
      timestamp: position.lastUpdatedAt,
      latitude: position.latitude,
      longitude: position.longitude,
      speedKmh: position.speedKmh ?? null,
      isMock: position.isMock,
    };
    setLogPoints((previous) => {
      const first = previous[0];
      if (first
        && Math.abs(Date.parse(first.timestamp) - Date.parse(next.timestamp)) < 1_000
        && Math.abs(first.latitude - next.latitude) < 1e-5
        && Math.abs(first.longitude - next.longitude) < 1e-5) {
        return previous;
      }
      return mergeLogPoints([next], previous);
    });
  }, [position?.lastUpdatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const state: GpsLiveState = status ?? (position ? "live" : "none");
  const badge = (sharingState ? SHARING_BADGE[sharingState] : undefined) ?? STATE_BADGE[state];
  // Ưu tiên lý do do khách chủ động (dừng/từ chối) hơn "mất tín hiệu" chung chung.
  const sharingMessage = sharingState === "paused"
    ? t("live.sharingPaused")
    : sharingState === "declined"
      ? t("live.sharingDeclined")
      : sharingState === "notShared" && state === "none"
        ? t("live.sharingNotShared")
        : null;
  const lastUpdated = position?.lastUpdatedAt
    ? new Date(position.lastUpdatedAt).toLocaleTimeString("vi-VN")
    : null;

  // "Tua ngược": khi chọn một dòng log, bản đồ dừng ở mốc đó và vệt đường bị cắt tại thời điểm ấy.
  const mapPosition = inspectedPoint
    ? { latitude: inspectedPoint.latitude, longitude: inspectedPoint.longitude }
    : position
      ? { latitude: position.latitude, longitude: position.longitude }
      : null;
  // Live tracking: chỉ ghim vị trí hiện tại, không vẽ vệt đường. Khi "tua ngược"
  // mới hiện lại vệt đã đi (tách đoạn tại chỗ mất tín hiệu để không nối đường giả).
  const mapPaths = useMemo(
    () => (inspectedPoint ? splitPathAtGaps(rewindPath(logPoints, inspectedPoint.timestamp)) : undefined),
    [inspectedPoint, logPoints],
  );
  const handleSelectPoint = useCallback((point: GpsLogPoint) => {
    // Bấm lại đúng dòng đang chọn để quay về trực tiếp.
    setInspectedPoint((current) => (current?.timestamp === point.timestamp ? null : point));
  }, []);
  const inspectedTime = inspectedPoint
    ? new Date(inspectedPoint.timestamp).toLocaleTimeString("vi-VN")
    : null;

  // Địa chỉ chi tiết: chỉ gọi lại Goong khi xe di chuyển >~55m hoặc sau 60s (cache phía server).
  const [address, setAddress] = useState<string | null>(null);
  const addressFetchRef = useRef<{ lat: number; lng: number; at: number } | null>(null);
  useEffect(() => {
    if (!position) return;
    const last = addressFetchRef.current;
    const movedFar = !last || Math.abs(position.latitude - last.lat) + Math.abs(position.longitude - last.lng) > 0.0005;
    const timedOut = !last || Date.now() - last.at > 60_000;
    if (!movedFar && !timedOut) return;
    addressFetchRef.current = { lat: position.latitude, lng: position.longitude, at: Date.now() };
    void getGpsAddress(bookingId, position.latitude, position.longitude)
      .then((value) => { if (value) setAddress(value); })
      .catch(() => undefined);
  }, [bookingId, position?.latitude, position?.longitude]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRequestGps = useCallback(async () => {
    setRequesting(true);
    try {
      await requestGpsEnable(bookingId);
      showToast({ type: "success", title: t("live.toastRequestedTitle"), message: t("live.toastRequestedMessage") });
    } catch (error) {
      showToast({ type: "error", title: t("live.toastRequestErrorTitle"), message: getApiErrorMessage(error, t("live.toastRequestErrorMessage")) });
    } finally {
      setRequesting(false);
    }
  }, [bookingId, t]);

  if (!Number.isFinite(bookingId)) {
    return <div className="p-8 text-center text-slate-500">{t("live.invalidBooking")}</div>;
  }

  if (gpsEnabled !== true) {
    if (gpsEnabled === null) {
      return (
        <div className="flex items-center justify-center p-12 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-brand-600" />
          {t("live.loading")}
        </div>
      );
    }
    return <GpsFeatureDisabled backTo={`/owner/bookings/${bookingId}`} backLabel={t("disabled.backToBookings")} />;
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <Link
          to={`/owner/bookings/${bookingId}`}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
          title={t("live.backTitle")}
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold text-slate-900">{t("live.title", { name: bookingName })}</h1>
          <p className="text-xs text-slate-500">
            {t("live.connectionLabel", { status: connectionStatus === "connected" ? t("live.connection.connected") : connectionStatus === "connecting" ? t("live.connection.connecting") : t("live.connection.disconnected") })}
          </p>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${badge.className}`}>
          <span className="h-2 w-2 rounded-full bg-current" />
          {t(badge.labelKey)}
        </span>
        <TrackingInfoButton />
      </div>

      <Card className="overflow-hidden p-0">
        <div className="relative h-[60vh] min-h-[380px] w-full">
          <VehicleTrackingMap
            position={mapPosition}
            state={state}
            historical={inspectedPoint != null}
            paths={mapPaths}
            className="h-full w-full"
          />
          {loading && (
            <div className="absolute left-1/2 top-4 z-[1000] flex -translate-x-1/2 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-md">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-600" />
              {t("live.loading")}
            </div>
          )}
        </div>

        {inspectedPoint && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold">{t("log.viewing", { time: inspectedTime })}</span>
              <span className="truncate font-mono text-xs">
                {inspectedPoint.latitude.toFixed(5)}, {inspectedPoint.longitude.toFixed(5)}
              </span>
              {inspectedPoint.speedKmh != null && (
                <span className="text-xs">{t("log.speed", { speed: Math.round(inspectedPoint.speedKmh) })}</span>
              )}
            </span>
            <button
              type="button"
              onClick={() => setInspectedPoint(null)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-900 ring-1 ring-inset ring-amber-300 transition-colors hover:bg-amber-100"
            >
              <Crosshair className="h-3.5 w-3.5" />
              {t("log.backToLive")}
            </button>
          </div>
        )}

        <div className="space-y-3 border-t border-slate-200 p-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className={`font-bold ${state === "live" ? "text-emerald-700" : state === "stale" ? "text-red-700" : "text-slate-600"}`}>
              {t(badge.labelKey)}
            </span>
            {lastUpdated && <span className="text-slate-500">{t("live.updatedAt", { time: lastUpdated })}</span>}
            {position?.speedKmh != null && (
              <span className="text-slate-700">{t("live.speed", { speed: Math.round(position.speedKmh) })}</span>
            )}
          </div>

          {state !== "none" && (address || (position?.latitude != null && position?.longitude != null)) && (
            <div className="flex items-start gap-1.5 text-sm text-slate-600">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <span>{address ?? t("live.coordinates", { lat: position?.latitude.toFixed(5), lng: position?.longitude.toFixed(5) })}</span>
            </div>
          )}

          {sharingMessage && (
            <p className={`rounded-lg px-3 py-2 text-sm ${sharingState === "paused" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-700"}`}>
              {sharingMessage}
            </p>
          )}
          {!sharingMessage && state === "stale" && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {t("live.staleMessage")}
            </p>
          )}
          {!sharingMessage && state === "none" && (
            <p className="text-sm text-slate-500">
              {t("live.noData")}
            </p>
          )}

          {position?.isMock && (
            <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {t("live.mockWarning")}
            </p>
          )}

          {trackingActive && state !== "live" && state !== "ended" && (
            <Button variant="primary" onClick={() => void handleRequestGps()} isLoading={requesting} className="font-bold">
              <Navigation className="mr-1.5 h-4 w-4" />
              {t("live.requestGps")}
            </Button>
          )}
        </div>
      </Card>

      <GpsCoordinateLog
        points={logPoints}
        selectedTimestamp={inspectedPoint?.timestamp ?? null}
        onSelectPoint={handleSelectPoint}
      />
    </div>
  );
}
