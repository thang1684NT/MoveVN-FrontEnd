import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { postGpsPoints } from "./trackingService";
import { useGpsPublishStore } from "./gpsPublishStore";
import { getApiErrorMessage } from "@/services/apiClient";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import type { GpsPointRequest } from "./types";

/** Chấp nhận điểm mới khi dịch chuyển ≥ 8m — cân bằng realtime và tần suất request. */
const WATCH_DISTANCE_M = 8;
/** Lấy vị trí mới nhất từ bộ nhớ đệm của GPS không quá 5s, chờ tối đa 15s. */
const WATCH_OPTIONS: PositionOptions = { enableHighAccuracy: true, maximumAge: 5_000, timeout: 15_000 };
/** An toàn: nếu điểm mới chưa đến (đứng yên) thì vẫn flush buffer định kỳ để gửi lại điểm khi mất mạng. */
const RETRY_FLUSH_INTERVAL_MS = 15_000;
/** Heartbeat khi đứng yên: trình duyệt không trả callback nếu không di chuyển, gửi lại điểm cuối
 * mỗi 30s để "Cập nhật lúc" luôn chạy và backend không đánh dấu mất tín hiệu oan. */
const HEARTBEAT_INTERVAL_MS = 30_000;
/** Khi mất mạng giữ tối đa số điểm này để gửi lại (theo thứ tự cũ → mới). */
const OFFLINE_BUFFER_LIMIT = 20;

/**
 * Publish GPS cho khách thuê trên web: mỗi khi store có activePublishBookingId (booking đang
 * InProgress/Returning được mở ở trang chi tiết), hook xin quyền location, theo dõi vị trí
 * và gửi NGAY từng điểm lên backend (độ trễ ~8s + mạng). Đặt 1 lần trong App.
 *
 * Lưu ý web: chỉ track khi tab còn mở (trình duyệt dừng timer ở tab nền) — khác app mobile
 * có thể track foreground liên tục. Cũng như mobile, publisher tự ngừng khi server từ chối
 * (chuyến đã kết thúc — GPS_13001/13003), không cần gỡ tay khi rời trang chi tiết.
 */
export function useGpsPublisher() {
  const { t } = useTranslation("tracking");
  const activePublishBookingId = useGpsPublishStore((state) => state.activePublishBookingId);
  const userId = useAuthStore((state) => state.user?.userId ?? null);
  const bufferRef = useRef<GpsPointRequest[]>([]);
  const inFlightRef = useRef(false);
  const lastLocationRef = useRef<GpsPointRequest | null>(null);
  const flushRef = useRef<(() => Promise<void>) | undefined>(undefined);

  // Reset khi đổi tài khoản: tránh gửi nhầm GPS của booking cũ dưới userId mới.
  useEffect(() => {
    useGpsPublishStore.getState().activate(userId);
  }, [userId]);

  const flush = async () => {
    // Không chồng request: nếu request trước chưa xong thì bỏ lượt này,
    // buffer giữ nguyên điểm mới nhất để lần flush sau gửi.
    if (inFlightRef.current) return;
    const bookingId = useGpsPublishStore.getState().activePublishBookingId;
    const points = bufferRef.current;
    if (!bookingId || points.length === 0) return;
    bufferRef.current = [];
    inFlightRef.current = true;
    try {
      await postGpsPoints(bookingId, points);
      const store = useGpsPublishStore.getState();
      store.setPublishError(null);
      store.markPublished();
    } catch (error) {
      // Chuyến đã kết thúc/bị hủy (server từ chối) → ngừng gửi im lặng thay vì báo lỗi.
      const code = (error as { response?: { data?: { code?: string } } })?.response?.data?.code;
      if (code === "GPS_13001" || code === "GPS_13003") {
        useGpsPublishStore.getState().setActivePublishBooking(null);
        useGpsPublishStore.getState().setPublishError(null);
        return;
      }
      // Mất mạng: giữ lại tối đa OFFLINE_BUFFER_LIMIT điểm gần nhất để gửi lần sau.
      bufferRef.current = [...points.slice(-OFFLINE_BUFFER_LIMIT), ...bufferRef.current].slice(-OFFLINE_BUFFER_LIMIT);
      useGpsPublishStore.getState().setPublishError(getApiErrorMessage(error, t("publisher.sendFailed")));
    } finally {
      inFlightRef.current = false;
    }
  };
  flushRef.current = flush;

  useEffect(() => {
    if (activePublishBookingId == null) return;
    const store = useGpsPublishStore.getState();
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      store.setPermissionStatus("denied");
      store.setPublishError(t("publisher.geolocationUnsupported"));
      return;
    }

    const handleLocation = (position: GeolocationPosition) => {
      if (useGpsPublishStore.getState().activePublishBookingId == null) return;
      const coords = position.coords;
      const point: GpsPointRequest = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        speedKmh: coords.speed != null && coords.speed >= 0 ? coords.speed * 3.6 : null,
        accuracyMeters: coords.accuracy,
        heading: coords.heading != null && coords.heading >= 0 ? coords.heading : null,
        status: "ok",
        clientTimestamp: new Date(position.timestamp || Date.now()).toISOString(),
      };
      lastLocationRef.current = point;
      bufferRef.current.push(point);
      // Realtime: gửi ngay khi có điểm, không chờ gom batch.
      void flushRef.current?.();
    };

    const handleError = (error: GeolocationPositionError) => {
      const status = useGpsPublishStore.getState();
      if (error.code === error.PERMISSION_DENIED) {
        status.setPermissionStatus("denied");
        status.setPublishError(t("publisher.permissionDenied"));
      } else {
        status.setPublishError(t("publisher.positionFailed"));
      }
    };

    const watchId = navigator.geolocation.watchPosition(handleLocation, handleError, WATCH_OPTIONS);

    // Gửi ngay 1 điểm đầu khi (re)đăng ký để chủ xe thấy tín hiệu trở lại tức thì,
    // không phải chờ callback đầu của watchPosition (có thể 5–15s).
    navigator.geolocation.getCurrentPosition(handleLocation, handleError, WATCH_OPTIONS);

    const retryTimer = setInterval(() => {
      const current = useGpsPublishStore.getState();
      // Heartbeat khi đứng yên: nếu quá 30s chưa gửi được điểm nào mà vẫn có vị trí
      // cuối, gửi lại chính điểm đó với timestamp mới.
      const idleMs = Date.now() - (current.lastPublishedAt ?? 0);
      if (current.activePublishBookingId != null
        && bufferRef.current.length === 0
        && !inFlightRef.current
        && lastLocationRef.current
        && idleMs >= HEARTBEAT_INTERVAL_MS) {
        bufferRef.current.push({
          ...lastLocationRef.current,
          clientTimestamp: new Date().toISOString(),
        });
      }
      void flushRef.current?.();
    }, RETRY_FLUSH_INTERVAL_MS);
    // Tab ẩn đi bị trình duyệt dừng timer → quay lại tab thì flush ngay buffer còn tồn.
    const handleVisibility = () => {
      if (document.visibilityState === "visible") void flushRef.current?.();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("online", handleVisibility);

    return () => {
      navigator.geolocation.clearWatch(watchId);
      clearInterval(retryTimer);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("online", handleVisibility);
      void flushRef.current?.();
    };
  }, [activePublishBookingId]);

  return { activePublishBookingId };
}
