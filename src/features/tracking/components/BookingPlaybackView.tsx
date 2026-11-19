import { memo, useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getFormatLocale } from "@/i18n/formatLocale";
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  Maximize2,
  Minimize2,
  Navigation,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import Card from "@/components/ui/Card";
import { showToast } from "@/components/common/toastStore";
import { getApiErrorMessage } from "@/services/apiClient";
import { getBookingById } from "@/features/booking/bookingService";
import { getGpsRoadPath, getGpsRoute, getGpsSummary } from "@/features/tracking/trackingService";
import PlaybackMap, { type PlaybackBasemap } from "@/features/tracking/components/PlaybackMap";
import TrackingInfoButton from "@/features/tracking/components/TrackingInfoButton";
import { splitPathAtGaps } from "@/features/tracking/gpsLogPoints";
import {
  GAP_BREAK_M,
  haversineMeters,
  type PlaybackEngine,
  type PlaybackEngineHooks,
  type PlaybackGpsPoint,
  type PlaybackProgress,
  type PlaybackTrip,
} from "@/features/tracking/components/playbackEngine";
import type { GpsRoadPathResponse, GpsRoutePointResponse, GpsTripSummaryResponse } from "@/features/tracking/types";

const SPEED_STEPS = [1, 2, 4, 8] as const;
const BASEMAPS: PlaybackBasemap[] = ["voyager", "positron", "dark"];
const BASEMAP_LABELS: Record<PlaybackBasemap, string> = { voyager: "Voyager", positron: "Positron", dark: "Dark" };
/**
 * Geometry map matching dài hơn quỹ đạo GPS quá ngưỡng này → dữ liệu không bám đường
 * (router phải vòng xa). Khi đó phát đều theo thời gian thay vì chiếu GPS lên đường.
 */
const MAX_PATH_DETOUR_RATIO = 1.35;

type HistoryGroup = {
  hour: string;
  items: Array<{ k: number; time: string; speed: number }>;
};

function formatKm(value: number) {
  return `${value.toLocaleString(getFormatLocale(), { maximumFractionDigits: 1 })} km`;
}

function formatSpeed(value: number) {
  return `${Math.round(value).toLocaleString(getFormatLocale())} km/h`;
}

function formatClock(ms: number | null) {
  if (!ms || !Number.isFinite(ms)) return "—";
  const date = new Date(ms);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

function formatTimeShort(ms: number) {
  return new Date(ms).toLocaleTimeString(getFormatLocale(), {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

/**
 * Chiếu chuỗi GPS lên tuyến trong CỬA SỔ THEO QUÃNG ĐƯỜNG đã đi.
 * <para>
 * Tuyến đi–về/khứ hồi chạy lại trên cùng cung phố nên có nhiều đoạn trùng toạ độ: nếu cho
 * tìm "điểm gần nhất" toàn cục (hoặc theo số đỉnh), cụm điểm dừng giữa chuyến rất dễ bị khớp
 * nhầm sang lượt về/điểm cuối → marker nhảy thẳng tới đích rồi đứng im. Cửa sổ dọc tuyến chỉ
 * rộng bằng quãng GPS vừa đi (cộng dung sai nhiễu) nên khi xe dừng, cửa sổ gần như đứng yên.
 * </para>
 * Chiếu lên ĐOẠN (không phải đỉnh) để vị trí chạy liên tục thay vì nhảy từng đỉnh.
 */
function projectFractions(
  points: Array<{ latitude: number; longitude: number }>,
  gpsCum: number[],
  coords: [number, number][],
  cum: number[],
  totalM: number,
): number[] {
  if (coords.length < 2 || totalM <= 0) return points.map(() => 0);
  const out: number[] = [];
  let cursorM = 0;
  for (let k = 0; k < points.length; k++) {
    const advanced = k > 0 ? Math.max(0, gpsCum[k] - gpsCum[k - 1]) : 0;
    // Cửa sổ = quãng vừa đi + dung sai; đi bộ/đứng yên thì cửa sổ chỉ vài chục mét.
    const lo = Math.max(0, cursorM - 25);
    const hi = Math.min(totalM, cursorM + Math.max(60, advanced * 1.8 + 40));
    let bestDist = Infinity;
    let bestM = cursorM;
    for (let i = 0; i < coords.length - 1; i++) {
      const segStart = cum[i];
      const segEnd = cum[i + 1];
      if (segEnd < lo || segStart > hi) continue;
      const t = projectRatio(points[k], coords[i], coords[i + 1]);
      const m = segStart + (segEnd - segStart) * t;
      if (m < lo || m > hi) continue;
      const lat = coords[i][0] + (coords[i + 1][0] - coords[i][0]) * t;
      const lng = coords[i][1] + (coords[i + 1][1] - coords[i][1]) * t;
      const dd = (lat - points[k].latitude) ** 2 + (lng - points[k].longitude) ** 2;
      if (dd < bestDist) {
        bestDist = dd;
        bestM = m;
      }
    }
    // Giữ đơn điệu (khử nhiễu lùi vài mét) — engine cần quãng đường không giảm để nội suy.
    cursorM = Math.max(cursorM, bestM);
    out.push(cursorM / totalM);
  }
  return out;
}

/** Tỉ lệ chiếu vuông góc của một điểm lên đoạn a→b (0..1), có bù cos(vĩ độ). */
function projectRatio(
  point: { latitude: number; longitude: number },
  a: [number, number],
  b: [number, number],
): number {
  const k = Math.cos((a[0] * Math.PI) / 180);
  const px = (point.longitude - a[1]) * k;
  const py = point.latitude - a[0];
  const ex = (b[1] - a[1]) * k;
  const ey = b[0] - a[0];
  const len2 = ex * ex + ey * ey;
  if (len2 <= 0) return 0;
  return Math.max(0, Math.min(1, (px * ex + py * ey) / len2));
}

/**
 * Phát lại hành trình chuyến đi dùng chung cho chủ xe và khách thuê.
 * - Layout "vừa": giữ sidebar + header của app, map dạng thẻ + cột phải (tổng hợp + lịch sử).
 * - Nút ⤢ mới chuyển toàn màn hình (header thu thành thanh mảnh trên map, panel nổi bên phải).
 * - Lộ trình tách theo đoạn liền mạch: gap mất tín hiệu không bị nối bằng đường thẳng
 *   và không cộng vào quãng đường phát lại.
 * - Marker là mũi tên chỉ hướng + chip tốc độ; camera theo xe pan từng frame.
 * backTo = tiền tố trang chi tiết booking, ví dụ "/owner/bookings" hay "/customer/bookings".
 */
export default function BookingPlaybackView({ backTo }: { backTo: string }) {
  const { t } = useTranslation("tracking");
  const { id } = useParams();
  const bookingId = id ? Number(id) : NaN;

  const [bookingName, setBookingName] = useState<string>(`Booking #${bookingId}`);
  const [bookingStatus, setBookingStatus] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [road, setRoad] = useState<GpsRoadPathResponse | null>(null);
  const [routePoints, setRoutePoints] = useState<GpsRoutePointResponse[]>([]);
  const [summary, setSummary] = useState<GpsTripSummaryResponse | null>(null);

  const engineRef = useRef<PlaybackEngine | null>(null);
  const tripRef = useRef<PlaybackTrip | null>(null);
  const speedStepRef = useRef<(typeof SPEED_STEPS)[number]>(1);
  const routeVisibleRef = useRef(true);
  const draggingRef = useRef(false);
  const emptyToastedRef = useRef(false);

  const [progress, setProgress] = useState<PlaybackProgress>({ p: 0, gpsIndex: 0, speedKmh: 0, distanceKm: 0, clockMs: null });
  const [playing, setPlaying] = useState(false);
  const [follow, setFollow] = useState(true);
  const [routeVisible, setRouteVisible] = useState(true);
  const [speedStep, setSpeedStep] = useState<(typeof SPEED_STEPS)[number]>(1);
  const [basemap, setBasemap] = useState<PlaybackBasemap>("voyager");
  const [expanded, setExpanded] = useState(false);
  const [barCollapsed, setBarCollapsed] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(true);

  // ========================= dữ liệu =========================

  useEffect(() => {
    if (!Number.isFinite(bookingId)) return;
    let active = true;
    void (async () => {
      try {
        const [booking, roadPath, points, tripSummary] = await Promise.all([
          getBookingById(bookingId),
          getGpsRoadPath(bookingId).catch(() => null),
          getGpsRoute(bookingId).catch(() => [] as GpsRoutePointResponse[]),
          getGpsSummary(bookingId).catch(() => null),
        ]);
        if (!active) return;
        setBookingName(booking.vehicleName || t("playback.vehicleFallback", { id: booking.vehicleId }));
        setBookingStatus(booking.status);
        setRoad(roadPath);
        setRoutePoints(points);
        setSummary(tripSummary);
      } catch (error) {
        showToast({ type: "error", title: t("playback.toastErrorTitle"), message: getApiErrorMessage(error, t("playback.toastErrorMessage")) });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // Chỉ nạp lại khi đổi booking — không phụ thuộc `t` (identity có thể đổi, gây refetch lặp).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId]);

  /** Các đoạn liền mạch (backend đã cắt gap) + chuỗi GPS có tỉ lệ dọc tuyến. */
  const trip = useMemo<PlaybackTrip | null>(() => {
    const backendSegments = (road?.segments ?? [])
      .map((segment) => segment.points.map((point) => [point.latitude, point.longitude] as [number, number]))
      .filter((segment) => segment.length >= 2);
    let rawSegments = backendSegments;
    if (rawSegments.length === 0) {
      // Backend cũ chưa trả segments: dùng path phẳng và tự cắt tại khe hở.
      const raw: [number, number][] =
        (road?.path?.length ?? 0) >= 2
          ? road!.path.map((point) => [point.latitude, point.longitude] as [number, number])
          : routePoints.map((point) => [point.latitude, point.longitude] as [number, number]);
      rawSegments = splitPathAtGaps(raw);
    }
    const coords = rawSegments.flat();
    if (coords.length < 2) return null;

    // Khe giữa hai đoạn không phải đường xe chạy: không vẽ, không cộng km.
    const segments: Array<[number, number]> = [];
    let segStart = 0;
    for (const segment of rawSegments) {
      segments.push([segStart, segStart + segment.length - 1]);
      segStart += segment.length;
    }

    const segmentStarts = new Set(segments.map(([start]) => start));
    const cum: number[] = [0];
    for (let i = 1; i < coords.length; i++) {
      const step = segmentStarts.has(i) ? 0 : haversineMeters(coords[i - 1], coords[i]);
      cum.push(cum[i - 1] + step);
    }
    const totalM = cum[cum.length - 1] || 0;

    let gps: PlaybackGpsPoint[];
    if (routePoints.length >= 2) {
      const times = routePoints.map((point) => Date.parse(point.timestamp));
      // Quãng đường tích luỹ theo quỹ đạo GPS: dùng làm cửa sổ chiếu và để kiểm tra
      // tuyến vẽ ra có bám đúng vệt xe chạy không. Bước nhảy qua gap không tính.
      const gpsCum: number[] = [0];
      for (let k = 1; k < routePoints.length; k++) {
        const step = haversineMeters(
          [routePoints[k - 1].latitude, routePoints[k - 1].longitude],
          [routePoints[k].latitude, routePoints[k].longitude],
        );
        gpsCum.push(gpsCum[k - 1] + (step > GAP_BREAK_M ? 0 : step));
      }
      const trackM = gpsCum[gpsCum.length - 1] ?? 0;
      const timeSpan = Math.max(1, times[times.length - 1] - times[0]);
      const followsTrack = trackM > 0 && totalM > 0 && totalM / trackM <= MAX_PATH_DETOUR_RATIO;
      const fractions = followsTrack
        ? projectFractions(routePoints, gpsCum, coords, cum, totalM)
        : times.map((time) => (time - times[0]) / timeSpan);
      gps = routePoints.map((point, k) => ({
        t: times[k],
        s: point.speedKmh ?? 0,
        f: fractions[k],
      }));
    } else if (summary?.startedAt && summary?.endedAt) {
      // Không đủ GPS: nội suy đều theo khoảng thời gian chuyến (từ summary).
      const start = Date.parse(summary.startedAt);
      const end = Date.parse(summary.endedAt);
      const avg = summary.avgSpeedKmh || 30;
      gps = Array.from({ length: 60 }, (_, k) => ({
        t: start + ((end - start) * k) / 59,
        s: avg,
        f: k / 59,
      }));
    } else {
      return null;
    }

    return { coords, segments, gps };
  }, [road, routePoints, summary]);

  useEffect(() => {
    tripRef.current = trip;
  }, [trip]);

  // Nạp dữ liệu vào engine khi có trip mới (nếu engine chưa sẵn sàng,
  // handleEngineReady sẽ tự load — engine tạo sau khi data đến cũng không mất dữ liệu).
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.load(trip);
    if (!loading && !trip && !emptyToastedRef.current) {
      emptyToastedRef.current = true;
      showToast({ type: "info", title: t("playback.toastEmptyTitle"), message: t("playback.toastEmptyMessage") });
    }
    // `t` chỉ dùng cho toast — không đưa vào deps để tránh load lại engine mỗi lần đổi ngôn ngữ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip, loading]);

  // ========================= hooks cho engine (ổn định) =========================

  const handleProgress = useCallback((value: PlaybackProgress) => {
    if (!draggingRef.current) setProgress(value);
  }, []);

  const handleFollowChange = useCallback((value: boolean) => setFollow(value), []);
  const handlePlayingChange = useCallback((value: boolean) => setPlaying(value), []);

  const handleEngineReady = useCallback((engine: PlaybackEngine) => {
    engineRef.current = engine;
    // Engine mới (remount map...) phải nhận ngay dữ liệu + trạng thái hiện có.
    engine.load(tripRef.current);
    engine.setSpeedMult(speedStepRef.current);
    engine.setRouteVisible(routeVisibleRef.current);
  }, []);

  const engineHooks = useMemo<PlaybackEngineHooks>(
    () => ({ onProgress: handleProgress, onFollowChange: handleFollowChange, onPlayingChange: handlePlayingChange }),
    [handleProgress, handleFollowChange, handlePlayingChange],
  );

  // ========================= điều khiển =========================

  const togglePlay = useCallback(() => {
    engineRef.current?.setPlaying(!playing);
  }, [playing]);

  /** Nhảy tới/lùi đúng 1 điểm GPS (engine tra theo thời điểm nên không kẹt khi quãng đường trùng). */
  const stepPoint = useCallback((direction: -1 | 1) => {
    engineRef.current?.stepGps(direction);
  }, []);

  const changeSpeedStep = useCallback((step: (typeof SPEED_STEPS)[number]) => {
    speedStepRef.current = step;
    setSpeedStep(step);
    engineRef.current?.setSpeedMult(step);
  }, []);

  const handleSlider = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    engineRef.current?.seek(Number(event.target.value) / 1000, true);
  }, []);

  const handleSliderEnd = useCallback(() => {
    draggingRef.current = false;
    const engine = engineRef.current;
    if (engine) setProgress(engine.snapshot());
  }, []);

  const seekHistory = useCallback((k: number) => {
    engineRef.current?.seekGps(k);
  }, []);

  const toggleFollow = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = !follow;
    setFollow(next);
    engine.setFollow(next);
  }, [follow]);

  const toggleRoute = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = !routeVisible;
    routeVisibleRef.current = next;
    setRouteVisible(next);
    engine.setRouteVisible(next);
  }, [routeVisible]);

  // Phím Space bật/tắt phát (không đụng input).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName)) return;
      event.preventDefault();
      engineRef.current?.setPlaying(!playing);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [playing]);

  // ========================= lịch sử theo giờ =========================

  const historyGroups = useMemo<HistoryGroup[]>(() => {
    if (!trip) return [];
    const groups: HistoryGroup[] = [];
    for (let k = 0; k < trip.gps.length; k++) {
      const point = trip.gps[k];
      if (!point.t || !Number.isFinite(point.t)) continue;
      const date = new Date(point.t);
      const hour = `${String(date.getHours()).padStart(2, "0")}:00`;
      const item = { k, time: formatTimeShort(point.t), speed: Math.round(point.s) };
      const last = groups[groups.length - 1];
      if (last && last.hour === hour) last.items.push(item);
      else groups.push({ hour, items: [item] });
    }
    return groups;
  }, [trip]);

  if (!Number.isFinite(bookingId)) {
    return <div className="p-8 text-center text-text-secondary">{t("playback.invalidBooking")}</div>;
  }

  const matched = (road?.matched ?? false) && (road?.path?.length ?? 0) >= 2;
  // Chuyến đang thuê: backend không map matching (chỉ trả vị trí thật) → nhãn riêng.
  const liveTracking = bookingStatus === "InProgress" || bookingStatus === "Returning";
  const gpsTotal = trip?.gps.length ?? 0;
  const canPlay = !!trip && gpsTotal >= 2;
  const atEnd = progress.p >= 0.999;

  /** Cụm nút xem bản đồ — nằm trên map khi thu nhỏ, đưa lên header khi mở to để không đè card tổng hợp. */
  const viewControls = (
    <div className="flex shrink-0 items-center gap-2">
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        title={expanded ? t("playback.collapseMap") : t("playback.expandMap")}
        aria-label={expanded ? t("playback.collapseMap") : t("playback.expandMap")}
        className="grid h-9 w-9 place-items-center rounded-xl border border-ui-border bg-surface-card/95 text-text-secondary shadow-sm backdrop-blur transition hover:bg-surface-hover hover:text-text-primary"
      >
        {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
      </button>
      <div className="flex overflow-hidden rounded-xl border border-ui-border bg-surface-card/95 shadow-sm backdrop-blur">
        {BASEMAPS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setBasemap(item)}
            className={`px-3 py-2 text-xs font-semibold transition-colors ${
              basemap === item
                ? "bg-brand-600 text-white"
                : "text-text-secondary hover:bg-surface-hover hover:text-text-primary"
            }`}
          >
            {BASEMAP_LABELS[item]}
          </button>
        ))}
      </div>
    </div>
  );

  /** Hàng nút điều khiển (dùng chung cho bản nổi trên map và bản nằm ngoài map). */
  const playRow = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => stepPoint(-1)}
        disabled={progress.gpsIndex <= 0}
        title={t("playback.prevPoint")}
        aria-label={t("playback.prevPoint")}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-ui-border bg-surface-card text-text-secondary transition hover:bg-surface-hover hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? t("playback.pause") : atEnd ? t("playback.replay") : t("playback.play")}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-600 text-white shadow-md transition hover:bg-brand-700 active:scale-95"
      >
        {playing ? <Pause className="h-5 w-5" /> : atEnd ? <RotateCcw className="h-5 w-5" /> : <Play className="h-5 w-5" />}
      </button>
      <button
        type="button"
        onClick={() => stepPoint(1)}
        disabled={gpsTotal < 2 || progress.gpsIndex >= gpsTotal - 1}
        title={t("playback.nextPoint")}
        aria-label={t("playback.nextPoint")}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-ui-border bg-surface-card text-text-secondary transition hover:bg-surface-hover hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
      <div className="flex shrink-0 overflow-hidden rounded-full bg-surface-subtle p-0.5">
        {SPEED_STEPS.map((step) => (
          <button
            key={step}
            type="button"
            onClick={() => changeSpeedStep(step)}
            className={`rounded-full px-2.5 py-1.5 text-xs font-bold transition ${
              speedStep === step
                ? "bg-surface-card text-brand-700 shadow-sm dark:text-brand-200"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            ×{step}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={toggleRoute}
        title={routeVisible ? t("playback.hideRoute") : t("playback.showRoute")}
        aria-label={routeVisible ? t("playback.hideRoute") : t("playback.showRoute")}
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border transition ${
          routeVisible
            ? "border-brand-600 bg-brand-600 text-white"
            : "border-ui-border bg-surface-card text-text-secondary hover:bg-surface-hover"
        }`}
      >
        {routeVisible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      </button>
      <button
        type="button"
        onClick={toggleFollow}
        title={t("playback.follow")}
        aria-pressed={follow}
        className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
          follow
            ? "border-brand-600 bg-brand-600 text-white"
            : "border-ui-border bg-surface-card text-text-secondary hover:bg-surface-hover"
        }`}
      >
        <Navigation className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{t("playback.follow")}</span>
      </button>
      <button
        type="button"
        onClick={() => setBarCollapsed(true)}
        title={t("playback.collapseBar")}
        aria-label={t("playback.collapseBar")}
        className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-full text-text-muted transition hover:bg-surface-hover hover:text-text-primary"
      >
        <ChevronDown className="h-4 w-4" />
      </button>
    </div>
  );

  /** Slider + số liệu dưới thanh phát. */
  const playSlider = (
    <>
      <input
        type="range"
        min={0}
        max={1000}
        value={Math.round(progress.p * 1000)}
        onChange={handleSlider}
        onPointerDown={() => {
          draggingRef.current = true;
        }}
        onPointerUp={handleSliderEnd}
        onPointerCancel={handleSliderEnd}
        disabled={!canPlay}
        aria-label={t("playback.sliderLabel")}
        className="playback-range mt-2.5 w-full"
        style={{ "--playback-progress": `${progress.p * 100}%` } as CSSProperties}
      />
      <div className="mt-1.5 flex items-center justify-between text-xs tabular-nums text-text-secondary">
        <span>{t("playback.point", { current: gpsTotal > 0 ? Math.min(progress.gpsIndex + 1, gpsTotal) : 0, total: gpsTotal })}</span>
        <span className="font-semibold text-text-primary">{formatClock(progress.clockMs)}</span>
        <span>
          <b className="font-bold text-text-primary">{Math.round(progress.speedKmh)}</b> km/h
        </span>
      </div>
    </>
  );

  /** Bản thu gọn: play + tiến trình + tiến/lùi. */
  const compactPlay = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => stepPoint(-1)}
        disabled={progress.gpsIndex <= 0}
        title={t("playback.prevPoint")}
        aria-label={t("playback.prevPoint")}
        className="grid h-8 w-8 place-items-center rounded-full text-text-secondary transition hover:bg-surface-hover hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? t("playback.pause") : t("playback.play")}
        className="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-white shadow-sm transition hover:bg-brand-700"
      >
        {playing ? <Pause className="h-4 w-4" /> : atEnd ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </button>
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-hover">
        <div className="h-full rounded-full bg-brand-600" style={{ width: `${progress.p * 100}%` }} />
      </div>
      <button
        type="button"
        onClick={() => stepPoint(1)}
        disabled={gpsTotal < 2 || progress.gpsIndex >= gpsTotal - 1}
        title={t("playback.nextPoint")}
        aria-label={t("playback.nextPoint")}
        className="grid h-8 w-8 place-items-center rounded-full text-text-secondary transition hover:bg-surface-hover hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => setBarCollapsed(false)}
        title={t("playback.expandBar")}
        aria-label={t("playback.expandBar")}
        className="grid h-8 w-8 place-items-center rounded-full text-text-muted transition hover:bg-surface-hover hover:text-text-primary"
      >
        <ChevronUp className="h-4 w-4" />
      </button>
    </div>
  );

  return (
    /* Mở to: map phủ trọn viewport; thu nhỏ: nằm giữa layout app (giữ sidebar/header). */
    <div className={expanded ? "fixed inset-0 z-[1000] bg-surface-base" : "mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 md:p-6"}>
      {/* LUÔN mount để map không remount: thu nhỏ nằm trong flow, mở to thành cụm nổi trên map. */}
      <header
        className={`flex items-center gap-3 ${
          expanded
            ? "absolute left-3 top-3 z-[1000] max-w-[min(520px,calc(100%_-_300px))] rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-md backdrop-blur dark:border-slate-700 dark:bg-slate-900/95"
            : "shrink-0"
        }`}
      >
        <Link
          to={`${backTo}/${bookingId}`}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          title={t("playback.backTitle")}
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">{t("playback.title", { name: bookingName })}</h1>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {liveTracking ? t("playback.liveTracking") : matched ? t("playback.routeMatched") : t("playback.routeUnmatched")}
          </p>
        </div>
        <TrackingInfoButton />
      </header>

      <div
        className={
          expanded
            ? "absolute inset-0"
            : "grid min-h-0 flex-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]"
        }
      >
        {/* ===== Map + playbar: mở to → map toàn màn hình; thu nhỏ → playbar tách ra DƯỚI map ===== */}
        <div className={expanded ? "absolute inset-0" : "flex min-h-0 flex-col gap-3"}>
          <div
            className={`relative min-h-0 overflow-hidden ${
              expanded
                ? "playback-expanded h-full w-full"
                : "h-[56vh] min-h-[380px] rounded-2xl border border-slate-200 shadow-sm dark:border-slate-700"
            }`}
          >
            <PlaybackMap basemap={basemap} hooks={engineHooks} onReady={handleEngineReady} />

            {/* Cụm nút nổi độc lập ở góc phải; card tổng hợp hạ xuống dưới để không đè. */}
            <div className="absolute right-3 top-3 z-[1000]">{viewControls}</div>

            {loading && (
              <div className="absolute left-1/2 top-4 z-[1100] flex -translate-x-1/2 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-md dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-600" />
                {t("playback.loading")}
              </div>
            )}

          {/* ===== Playbar: mở to → nổi trên map; thu nhỏ → card riêng DƯỚI map ===== */}
          {expanded && canPlay && !barCollapsed && (
            <div className="absolute bottom-3 left-1/2 z-[1000] w-[min(680px,calc(100%-24px))] -translate-x-1/2 rounded-2xl border border-slate-200/70 bg-white/95 p-3 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
              {playRow}
              {playSlider}
            </div>
          )}

          {expanded && canPlay && barCollapsed && (
            <div className="absolute bottom-3 left-1/2 z-[1000] flex -translate-x-1/2 items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-2 py-1.5 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
              {compactPlay}
            </div>
          )}
        </div>

        {!expanded && canPlay && (
          <Card className="p-3">
            {barCollapsed ? (
              compactPlay
            ) : (
              <>
                {playRow}
                {playSlider}
              </>
            )}
          </Card>
        )}
      </div>

        {/* ===== Cột phải: tổng hợp + lịch sử (nổi trên map khi mở to) ===== */}
        <aside
          className={
            expanded
              ? "pointer-events-none absolute bottom-28 right-3 top-16 z-[900] hidden w-72 flex-col gap-3 lg:flex"
              : "flex min-h-0 flex-col gap-4"
          }
        >
            <div className={expanded ? "pointer-events-auto" : ""}>
              <Card className="space-y-3 p-5">
                <h2 className="text-sm font-bold uppercase tracking-wider text-text-muted">{t("playback.summaryTitle")}</h2>
                {summary ? (
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-text-secondary">{t("playback.distance")}</span>
                      <span className="font-bold text-text-primary">{formatKm(summary.distanceKm)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-text-secondary">{t("playback.maxSpeed")}</span>
                      <span className="font-bold text-text-primary">{formatSpeed(summary.maxSpeedKmh)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-text-secondary">{t("playback.avgSpeed")}</span>
                      <span className="font-bold text-text-primary">{formatSpeed(summary.avgSpeedKmh)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-text-secondary">{t("playback.pointCount")}</span>
                      <span className="font-bold text-text-primary">{summary.pointCount.toLocaleString(getFormatLocale())}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-text-secondary">{t("playback.signalLost")}</span>
                      <span className={`font-bold ${summary.signalLostCount > 0 ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                        {summary.signalLostCount}
                      </span>
                    </div>
                    {!summary.persisted && (
                      <p className="rounded-lg border border-warning-border bg-warning-surface px-3 py-2 text-xs text-warning-foreground">{t("playback.notFinal")}</p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-text-secondary">{t("playback.noSummary")}</p>
                )}
              </Card>
            </div>
            <div className={expanded ? "pointer-events-auto flex min-h-0 flex-1 flex-col" : "hidden min-h-0 flex-col lg:flex"}>
              <HistoryPanel
                title={t("playback.historyTitle")}
                empty={t("playback.historyEmpty")}
                groups={historyGroups}
                activeIndex={progress.gpsIndex}
                overlay={expanded}
                onSeek={seekHistory}
                open={historyOpen}
                onToggleOpen={() => setHistoryOpen((value) => !value)}
              />
            </div>
          </aside>
        </div>
    </div>
  );
}

/**
 * Panel lịch sử theo giờ — mỗi giờ là một nhóm gập/mở riêng (không còn list dài).
 * Mặc định tất cả nhóm đóng; bấm giờ để sổ ra, bấm dòng để tua tới đúng thời điểm.
 */
const HistoryPanel = memo(function HistoryPanel({
  title,
  empty,
  groups,
  activeIndex,
  overlay,
  onSeek,
  open,
  onToggleOpen,
}: {
  title: string;
  empty: string;
  groups: HistoryGroup[];
  activeIndex: number;
  /** overlay = nổi trên map (chế độ mở to): panel chiếm hết chiều cao còn lại. */
  overlay: boolean;
  onSeek: (k: number) => void;
  open: boolean;
  onToggleOpen: () => void;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);
  // Mặc định MỌI nhóm giờ đều đóng — người dùng bấm vào giờ nào mới sổ nhóm đó ra.
  const [openHours, setOpenHours] = useState<string[]>([]);
  const count = useMemo(() => groups.reduce((acc, g) => acc + g.items.length, 0), [groups]);

  return (
    <Card
      style={{ padding: 0 }}
      className={`flex min-h-0 flex-col overflow-hidden ${overlay && open ? "h-full" : ""}`}
    >
      <button
        type="button"
        onClick={onToggleOpen}
        className="flex items-center justify-between px-4 py-3 text-left"
        aria-expanded={open}
      >
        <span className="text-sm font-bold uppercase tracking-wider text-text-muted">
          {title}
          {count > 0 && <span className="ml-1.5 font-semibold normal-case text-text-muted">({count})</span>}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-text-muted transition-transform ${open ? "" : "-rotate-90"}`} />
      </button>
      {open && (
        <div ref={listRef} className={`min-h-0 flex-1 overflow-y-auto px-2 pb-2 ${overlay ? "" : "max-h-[38vh]"}`}>
          {count === 0 ? (
            <p className="px-2 py-3 text-sm text-text-secondary">{empty}</p>
          ) : (
            groups.map((group) => {
              const hourOpen = openHours.includes(group.hour);
              return (
                <div key={group.hour}>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenHours((prev) =>
                        prev.includes(group.hour) ? prev.filter((h) => h !== group.hour) : [...prev, group.hour],
                      )
                    }
                    className="flex w-full items-center gap-2 px-2 pb-1 pt-2 text-xs font-extrabold text-brand-700 dark:text-brand-300"
                    aria-expanded={hourOpen}
                  >
                    {hourOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                    {group.hour}
                    <span className="font-semibold text-text-muted">{group.items.length} điểm</span>
                    <span className="h-px flex-1 bg-ui-border" />
                  </button>
                  {hourOpen &&
                    group.items.map((item) => {
                      const active = activeIndex === item.k;
                      return (
                        <button
                          key={item.k}
                          data-k={item.k}
                          type="button"
                          onClick={() => onSeek(item.k)}
                          className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition ${
                            active ? "bg-brand-50 shadow-[inset_2px_0_0_#7c3aed] dark:bg-brand-900/40" : "hover:bg-surface-hover"
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${active ? "bg-brand-600" : "bg-brand-200 dark:bg-brand-700"}`} />
                          <span className="min-w-[60px] text-xs font-bold tabular-nums text-text-primary">{item.time}</span>
                          <span className="text-xs font-semibold tabular-nums text-text-secondary">{item.speed} km/h</span>
                        </button>
                      );
                    })}
                </div>
              );
            })
          )}
        </div>
      )}
    </Card>
  );
});
