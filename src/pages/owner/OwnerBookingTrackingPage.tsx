import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Loader2, MapPin, Navigation } from "lucide-react";
import Button from "@/components/common/Button";
import Card from "@/components/ui/Card";
import { showToast } from "@/components/common/toastStore";
import { getApiErrorMessage } from "@/services/apiClient";
import { getBookingById } from "@/features/booking/bookingService";
import { getGpsAddress, getGpsLivePosition, getGpsRoute, requestGpsEnable } from "@/features/tracking/trackingService";
import { useTrackingStore } from "@/features/tracking/trackingStore";
import { useTrackingConnection } from "@/features/tracking/useTrackingConnection";
import VehicleTrackingMap from "@/features/tracking/components/VehicleTrackingMap";
import type { GpsLiveState, GpsRoutePointResponse } from "@/features/tracking/types";

const STATE_BADGE: Record<GpsLiveState, { labelKey: string; className: string }> = {
  live: { labelKey: "badge.live", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  stale: { labelKey: "badge.stale", className: "border-red-200 bg-red-50 text-red-700" },
  ended: { labelKey: "badge.ended", className: "border-slate-200 bg-slate-100 text-slate-600" },
  none: { labelKey: "badge.none", className: "border-slate-200 bg-slate-100 text-slate-600" },
};

export default function OwnerBookingTrackingPage() {
  const { t } = useTranslation("tracking");
  const { id } = useParams();
  const bookingId = id ? Number(id) : NaN;

  const [bookingName, setBookingName] = useState<string>(`Booking #${bookingId}`);
  const [loading, setLoading] = useState(true);
  const [trackingActive, setTrackingActive] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [trail, setTrail] = useState<[number, number][]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);

  // Vị trí + trạng thái realtime qua SignalR; REST chỉ dùng cho lần đầu và fallback.
  const { position, status, connectionStatus } = useTrackingConnection(Number.isFinite(bookingId) ? bookingId : null);

  useEffect(() => {
    if (!Number.isFinite(bookingId)) return;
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
        setTrail(routePoints.map((point) => [point.latitude, point.longitude] as [number, number]));
        if (live) {
          setTrackingActive(live.trackingActive);
          const store = useTrackingStore.getState();
          // SignalR chưa đẩy điểm nào thì seed trạng thái/vị trí ban đầu từ REST.
          if (!store.positions[bookingId] && live.lastUpdatedAt) {
            store.setStatus(bookingId, live.state);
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
        if (active) {
          setLoading(false);
          setHistoryLoaded(true);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [bookingId, t]);

  // Nối điểm realtime vào vệt lịch sử; chờ history xong để điểm đến sớm không bị ghi đè.
  useEffect(() => {
    if (!historyLoaded || !position) return;
    setTrail((previous) => {
      const last = previous[previous.length - 1];
      if (last && Math.abs(last[0] - position.latitude) < 1e-6 && Math.abs(last[1] - position.longitude) < 1e-6) {
        return previous;
      }
      return [...previous, [position.latitude, position.longitude] as [number, number]];
    });
  }, [historyLoaded, position?.latitude, position?.longitude]); // eslint-disable-line react-hooks/exhaustive-deps

  const state: GpsLiveState = status ?? (position ? "live" : "none");
  const badge = STATE_BADGE[state];
  const lastUpdated = position?.lastUpdatedAt
    ? new Date(position.lastUpdatedAt).toLocaleTimeString("vi-VN")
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
      </div>

      <Card className="overflow-hidden p-0">
        <div className="relative h-[60vh] min-h-[380px] w-full">
          <VehicleTrackingMap
            position={position ? { latitude: position.latitude, longitude: position.longitude } : null}
            state={state}
            path={trail}
            className="h-full w-full"
          />
          {loading && (
            <div className="absolute left-1/2 top-4 z-[1000] flex -translate-x-1/2 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-md">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-600" />
              {t("live.loading")}
            </div>
          )}
        </div>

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

          {state === "stale" && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {t("live.staleMessage")}
            </p>
          )}
          {state === "none" && (
            <p className="text-sm text-slate-500">
              {t("live.noData")}
            </p>
          )}

          {state === "stale" && trackingActive && (
            <Button variant="primary" onClick={() => void handleRequestGps()} isLoading={requesting} className="font-bold">
              <Navigation className="mr-1.5 h-4 w-4" />
              {t("live.requestGps")}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
