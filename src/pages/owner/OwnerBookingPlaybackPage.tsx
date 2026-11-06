import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getFormatLocale } from "@/i18n/formatLocale";
import { ArrowLeft, Loader2, Pause, Play, RotateCcw } from "lucide-react";
import Button from "@/components/common/Button";
import Card from "@/components/ui/Card";
import { showToast } from "@/components/common/toastStore";
import { getApiErrorMessage } from "@/services/apiClient";
import { getBookingById } from "@/features/booking/bookingService";
import { getGpsRoadPath, getGpsSummary } from "@/features/tracking/trackingService";
import VehicleTrackingMap from "@/features/tracking/components/VehicleTrackingMap";
import type { GpsRoadPathResponse, GpsTripSummaryResponse } from "@/features/tracking/types";

const SPEED_STEPS = [1, 2, 4, 8] as const;

function formatKm(value: number) {
  return `${value.toLocaleString(getFormatLocale(), { maximumFractionDigits: 1 })} km`;
}

function formatSpeed(value: number) {
  return `${Math.round(value).toLocaleString(getFormatLocale())} km/h`;
}

/**
 * Phát lại hành trình chuyến đi: polyline map matching theo đường phố (OSRM),
 * slider + Play chạy marker dọc tuyến, kèm thẻ tổng hợp (quãng đường, tốc độ,
 * số lần mất tín hiệu). Dùng cho chủ xe sau khi chuyến kết thúc.
 */
export default function OwnerBookingPlaybackPage() {
  const { t } = useTranslation("tracking");
  const { id } = useParams();
  const bookingId = id ? Number(id) : NaN;

  const [bookingName, setBookingName] = useState<string>(`Booking #${bookingId}`);
  const [loading, setLoading] = useState(true);
  const [road, setRoad] = useState<GpsRoadPathResponse | null>(null);
  const [summary, setSummary] = useState<GpsTripSummaryResponse | null>(null);

  const [playing, setPlaying] = useState(false);
  const [speedStep, setSpeedStep] = useState<(typeof SPEED_STEPS)[number]>(1);
  const [index, setIndex] = useState(0);
  const timerRef = useRef<number | null>(null);

  const path = useMemo<[number, number][]>(
    () => (road?.path ?? []).map((point) => [point.latitude, point.longitude]),
    [road],
  );
  const lastIndex = Math.max(0, path.length - 1);
  const current = path[Math.min(index, lastIndex)] ?? null;
  const position = current ? { latitude: current[0], longitude: current[1] } : null;

  // Tiến trình phát: mỗi 120ms tiến speedStep bước điểm (tuyến đã decimate ~95 đỉnh).
  useEffect(() => {
    if (!playing || lastIndex < 1) return;
    timerRef.current = window.setInterval(() => {
      setIndex((value) => {
        const next = value + speedStep;
        if (next >= lastIndex) {
          setPlaying(false);
          return lastIndex;
        }
        return next;
      });
    }, 120);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      timerRef.current = null;
    };
  }, [playing, speedStep, lastIndex]);

  // Thời gian ước lượng theo tỷ lệ vị trí trong chuyến (session window).
  const elapsedLabel = useMemo(() => {
    const start = summary?.startedAt ? Date.parse(summary.startedAt) : null;
    const end = summary?.endedAt ? Date.parse(summary.endedAt) : null;
    if (start == null || end == null || end <= start || lastIndex < 1) return null;
    const at = start + (end - start) * (Math.min(index, lastIndex) / lastIndex);
    return new Date(at).toLocaleString(getFormatLocale());
  }, [summary, index, lastIndex]);

  useEffect(() => {
    if (!Number.isFinite(bookingId)) return;
    let active = true;
    void (async () => {
      try {
        const [booking, roadPath, tripSummary] = await Promise.all([
          getBookingById(bookingId),
          getGpsRoadPath(bookingId).catch(() => null),
          getGpsSummary(bookingId).catch(() => null),
        ]);
        if (!active) return;
        setBookingName(booking.vehicleName || t("playback.vehicleFallback", { id: booking.vehicleId }));
        setRoad(roadPath);
        setSummary(tripSummary);
        if (roadPath && roadPath.path.length < 2) {
          showToast({ type: "info", title: t("playback.toastEmptyTitle"), message: t("playback.toastEmptyMessage") });
        }
      } catch (error) {
        showToast({ type: "error", title: t("playback.toastErrorTitle"), message: getApiErrorMessage(error, t("playback.toastErrorMessage")) });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [bookingId, t]);

  const handleReplay = useCallback(() => {
    setIndex(0);
    setPlaying(true);
  }, []);

  if (!Number.isFinite(bookingId)) {
    return <div className="p-8 text-center text-slate-500">{t("playback.invalidBooking")}</div>;
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <Link
          to={`/owner/bookings/${bookingId}`}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
          title={t("playback.backTitle")}
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold text-slate-900">{t("playback.title", { name: bookingName })}</h1>
          <p className="text-xs text-slate-500">
            {road?.matched
              ? t("playback.routeMatched")
              : t("playback.routeUnmatched")}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <Card className="overflow-hidden p-0">
          <div className="relative h-[56vh] min-h-[360px] w-full">
            <VehicleTrackingMap
              position={position}
              state={index >= lastIndex ? "ended" : "live"}
              path={path}
              className="h-full w-full"
            />
            {loading && (
              <div className="absolute left-1/2 top-4 z-[1000] flex -translate-x-1/2 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-md">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-600" />
                {t("playback.loading")}
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-slate-200 p-4">
            <div className="flex items-center gap-3">
              <Button
                variant="primary"
                size="sm"
                onClick={() => (index >= lastIndex ? handleReplay() : setPlaying((value) => !value))}
                disabled={lastIndex < 1}
                className="font-bold"
              >
                {playing ? <Pause className="mr-1 h-4 w-4" /> : index >= lastIndex ? <RotateCcw className="mr-1 h-4 w-4" /> : <Play className="mr-1 h-4 w-4" />}
                {playing ? t("playback.pause") : index >= lastIndex ? t("playback.replay") : t("playback.play")}
              </Button>
              <div className="flex overflow-hidden rounded-lg border border-slate-200">
                {SPEED_STEPS.map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => setSpeedStep(step)}
                    className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${
                      speedStep === step ? "bg-brand-600 text-white" : "bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    ×{step}
                  </button>
                ))}
              </div>
              {elapsedLabel && <span className="ml-auto text-xs text-slate-500">{elapsedLabel}</span>}
            </div>

            <input
              type="range"
              min={0}
              max={lastIndex}
              value={Math.min(index, lastIndex)}
              onChange={(event) => {
                setPlaying(false);
                setIndex(Number(event.target.value));
              }}
              disabled={lastIndex < 1}
              className="w-full accent-violet-600"
              aria-label={t("playback.sliderLabel")}
            />
            <div className="flex justify-between text-xs text-slate-400">
              <span>{t("playback.point", { current: lastIndex > 0 ? Math.min(index, lastIndex) + 1 : 0, total: lastIndex + 1 })}</span>
              <span>{summary?.startedAt ? t("playback.startedAt", { time: new Date(summary.startedAt).toLocaleTimeString(getFormatLocale()) }) : ""}</span>
            </div>
          </div>
        </Card>

        <Card className="h-fit space-y-4 p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">{t("playback.summaryTitle")}</h2>
          {summary ? (
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">{t("playback.distance")}</span>
                <span className="font-bold text-slate-900">{formatKm(summary.distanceKm)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">{t("playback.maxSpeed")}</span>
                <span className="font-bold text-slate-900">{formatSpeed(summary.maxSpeedKmh)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">{t("playback.avgSpeed")}</span>
                <span className="font-bold text-slate-900">{formatSpeed(summary.avgSpeedKmh)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">{t("playback.pointCount")}</span>
                <span className="font-bold text-slate-900">{summary.pointCount.toLocaleString(getFormatLocale())}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">{t("playback.signalLost")}</span>
                <span className={`font-bold ${summary.signalLostCount > 0 ? "text-red-600" : "text-emerald-600"}`}>
                  {summary.signalLostCount}
                </span>
              </div>
              {!summary.persisted && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                  {t("playback.notFinal")}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-500">{t("playback.noSummary")}</p>
          )}
        </Card>
      </div>
    </div>
  );
}
