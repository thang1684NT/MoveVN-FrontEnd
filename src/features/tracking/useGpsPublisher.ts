import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { getGpsSession, postGpsPoints, setGpsSharingConsent } from "./trackingService";
import { useGpsPublishStore } from "./gpsPublishStore";
import { getApiErrorMessage } from "@/services/apiClient";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { useGpsTrackingEnabled } from "@/features/systemConfig/configService";
import { getMyBookings } from "@/features/booking/bookingService";
import {
  clearStoredConsent,
  getStoredConsent,
  pruneStoredConsents,
  setStoredConsent,
} from "./gpsConsentStorage";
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

function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number) {
  const earthRadius = 6_371_000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.min(1, Math.sqrt(a)));
}

function errorCode(error: unknown): string | undefined {
  return (error as { response?: { data?: { code?: string } } })?.response?.data?.code;
}

/**
 * Publish GPS cho khách thuê trên web:
 * 1. Tự tìm chuyến đang thuê khi mở lại trang/app và gửi tiếp nếu đã đồng ý trước đó.
 * 2. Khôi phục lựa chọn chia sẻ (localStorage + session phía máy chủ) — không hỏi lại.
 * 3. Khi sharingState = "sharing": xin quyền vị trí, lọc 8m rồi gửi điểm lên backend.
 * Đặt 1 lần trong App.
 */
export function useGpsPublisher() {
  const { t } = useTranslation("tracking");
  const gpsEnabled = useGpsTrackingEnabled();
  const activePublishBookingId = useGpsPublishStore((state) => state.activePublishBookingId);
  const sharingState = useGpsPublishStore((state) => state.sharingState);
  const userId = useAuthStore((state) => state.user?.userId ?? null);
  const roles = useAuthStore((state) => state.user?.roles);
  const isCustomer = roles?.includes("Customer") ?? false;

  const bufferRef = useRef<GpsPointRequest[]>([]);
  const inFlightRef = useRef(false);
  const lastLocationRef = useRef<GpsPointRequest | null>(null);
  const flushRef = useRef<(() => Promise<void>) | undefined>(undefined);
  /** Booking mà buffer hiện tại thuộc về — đổi đơn thì bỏ điểm cũ để không gửi nhầm. */
  const bufferBookingRef = useRef<number | null>(null);
  const tRef = useRef(t);
  tRef.current = t;

  // Đổi đơn/đổi tài khoản: bỏ buffer + mốc 8m của đơn trước.
  useEffect(() => {
    if (bufferBookingRef.current === activePublishBookingId) return;
    bufferBookingRef.current = activePublishBookingId;
    bufferRef.current = [];
    lastLocationRef.current = null;
  }, [activePublishBookingId]);

  // Reset khi đổi tài khoản: tránh gửi nhầm GPS của booking cũ dưới userId mới.
  useEffect(() => {
    useGpsPublishStore.getState().activate(userId);
  }, [userId]);

  // Mở lại trang (không vào lại đơn): tìm chuyến đang thuê và tự gửi tiếp nếu đã đồng ý.
  useEffect(() => {
    if (userId == null || !isCustomer || gpsEnabled !== true) return;
    let cancelled = false;
    void (async () => {
      try {
        const [inProgress, returning] = await Promise.all([
          getMyBookings({ status: "InProgress", page: 1, pageSize: 10 }),
          getMyBookings({ status: "Returning", page: 1, pageSize: 10 }),
        ]);
        if (cancelled) return;
        const activeBookings = [...inProgress.items, ...returning.items];
        // Chuyến đã kết thúc → dọn lựa chọn đã lưu.
        pruneStoredConsents(activeBookings.map((booking) => booking.id));

        const store = useGpsPublishStore.getState();
        if (activeBookings.length === 0) {
          if (store.activePublishBookingId != null) store.setActivePublishBooking(null);
          return;
        }
        // Người dùng đang mở một đơn cụ thể — ưu tiên đơn đó.
        if (store.activePublishBookingId != null) return;

        const granted = activeBookings.find((booking) => getStoredConsent(booking.id) === "granted");
        if (granted) {
          store.setActivePublishBooking(granted.id);
          return;
        }

        // localStorage trống (đổi máy/xóa dữ liệu): hỏi máy chủ phiên nào đang chia sẻ.
        if (activeBookings.some((booking) => getStoredConsent(booking.id) === "declined")) return;
        const sessions = await Promise.all(
          activeBookings.map((booking) => getGpsSession(booking.id).catch(() => null)),
        );
        if (cancelled) return;
        const sharingIndex = sessions.findIndex((session) => session?.sharingState === "sharing");
        if (sharingIndex >= 0) {
          const booking = activeBookings[sharingIndex];
          setStoredConsent(booking.id, "granted");
          store.setActivePublishBooking(booking.id);
        }
      } catch {
        // Mất mạng: bỏ qua, mở trang chi tiết đơn sẽ kích hoạt lại.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, isCustomer, gpsEnabled]);

  // Khôi phục lựa chọn chia sẻ cho booking đang mở (máy chủ thắng bản lưu trên máy).
  useEffect(() => {
    if (activePublishBookingId == null || gpsEnabled !== true) return;
    const bookingId = activePublishBookingId;
    let cancelled = false;
    void (async () => {
      const store = useGpsPublishStore.getState();
      // Người dùng vừa bấm Đồng ý/Dừng → không ghi đè.
      if (store.sharingState !== "idle") return;

      let serverSharing: string | null | undefined;
      try {
        const session = await getGpsSession(bookingId);
        serverSharing = session.sharingState;
      } catch (error) {
        // GPS_13003 = chưa có phiên; lỗi khác (mất mạng) = chưa biết, dùng bản lưu trên máy.
        serverSharing = errorCode(error) === "GPS_13003" ? null : undefined;
      }
      if (cancelled) return;

      if (serverSharing === "ended") {
        clearStoredConsent(bookingId);
        useGpsPublishStore.getState().setActivePublishBooking(null);
        return;
      }
      if (serverSharing === "paused") {
        setStoredConsent(bookingId, "declined");
        useGpsPublishStore.getState().setSharingState("paused");
        return;
      }
      if (serverSharing === "declined") {
        setStoredConsent(bookingId, "declined");
        useGpsPublishStore.getState().setSharingState("declined");
        return;
      }
      if (serverSharing === "sharing") {
        setStoredConsent(bookingId, "granted");
        useGpsPublishStore.getState().setSharingState("sharing");
        return;
      }

      const stored = getStoredConsent(bookingId);
      if (stored === "granted") {
        // Đánh dấu đồng ý phía máy chủ trước khi gửi điểm (nếu chưa có phiên).
        try {
          await setGpsSharingConsent(bookingId, true);
        } catch {
          // Mất mạng: cứ chạy, điểm đầu tiên sẽ tạo phiên khi mạng trở lại.
        }
        if (cancelled) return;
        useGpsPublishStore.getState().setSharingState("sharing");
        return;
      }
      if (stored === "declined") {
        useGpsPublishStore.getState().setSharingState("declined");
        return;
      }
      // Chưa từng chọn → để modal xác nhận hiện ra.
      useGpsPublishStore.getState().setSharingState("idle");
    })();
    return () => {
      cancelled = true;
    };
  }, [activePublishBookingId, gpsEnabled]);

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
      const code = errorCode(error);
      // Quản trị viên vừa tắt chức năng → ngừng gửi, không báo lỗi cho khách.
      if (code === "GPS_13006") {
        bufferRef.current = [];
        const store = useGpsPublishStore.getState();
        store.setActivePublishBooking(null);
        store.setSharingState("notShared");
        store.setPublishError(null);
        return;
      }
      // Chuyến đã kết thúc/bị hủy (server từ chối) → ngừng gửi im lặng.
      if (code === "GPS_13001" || code === "GPS_13003") {
        clearStoredConsent(bookingId);
        useGpsPublishStore.getState().setActivePublishBooking(null);
        useGpsPublishStore.getState().setPublishError(null);
        return;
      }
      // Khách đã dừng chia sẻ (server đã ghi nhận) → đồng bộ lại trạng thái.
      if (code === "GPS_13005") {
        bufferRef.current = [];
        setStoredConsent(bookingId, "declined");
        useGpsPublishStore.getState().setSharingState("paused");
        useGpsPublishStore.getState().setPublishError(null);
        return;
      }
      // Mất mạng: giữ lại tối đa OFFLINE_BUFFER_LIMIT điểm gần nhất để gửi lần sau.
      bufferRef.current = [...points.slice(-OFFLINE_BUFFER_LIMIT), ...bufferRef.current].slice(-OFFLINE_BUFFER_LIMIT);
      useGpsPublishStore.getState().setPublishError(getApiErrorMessage(error, tRef.current("publisher.sendFailed")));
    } finally {
      inFlightRef.current = false;
    }
  };
  flushRef.current = flush;

  useEffect(() => {
    if (activePublishBookingId == null || sharingState !== "sharing" || gpsEnabled !== true) return;
    const store = useGpsPublishStore.getState();
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      store.setPermissionStatus("denied");
      store.setPublishError(tRef.current("publisher.geolocationUnsupported"));
      return;
    }

    // Mỗi lần bật chia sẻ gửi ngay điểm đầu tiên, sau đó mới lọc theo khoảng cách.
    lastLocationRef.current = null;

    const handleLocation = (position: GeolocationPosition) => {
      if (useGpsPublishStore.getState().activePublishBookingId == null) return;
      if (useGpsPublishStore.getState().sharingState !== "sharing") return;
      const coords = position.coords;
      const last = lastLocationRef.current;
      // Trình duyệt báo liên tục kể cả khi đứng yên: chỉ gửi khi đã đi xa hơn 8m.
      if (last && distanceMeters(last.latitude, last.longitude, coords.latitude, coords.longitude) < WATCH_DISTANCE_M) {
        return;
      }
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
        status.setPublishError(tRef.current("publisher.permissionDenied"));
      } else {
        status.setPublishError(tRef.current("publisher.positionFailed"));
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
        && current.sharingState === "sharing"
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
      // Chỉ flush khi vẫn còn đơn này đang hoạt động — tránh gửi điểm của đơn cũ
      // sang đơn mới sau khi người dùng chuyển chuyến.
      if (useGpsPublishStore.getState().activePublishBookingId === activePublishBookingId) {
        void flushRef.current?.();
      }
    };
  }, [activePublishBookingId, sharingState, gpsEnabled]);

  return { activePublishBookingId, sharingState };
}
