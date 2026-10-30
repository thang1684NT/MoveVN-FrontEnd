import { useEffect } from "react";
import { useTrackingStore } from "./trackingStore";
import { getGpsLivePosition } from "./trackingService";
import {
  startTrackingConnection,
  stopTrackingConnection,
  subscribeToBooking,
  unsubscribeFromBooking,
} from "./trackingConnection";

/**
 * Kết nối SignalR /hubs/tracking và subscribe theo bookingId.
 * Dùng trong trang theo dõi xe của chủ xe; tự dọn khi unmount.
 * Nếu start thất bại (mất kết nối lúc gọi) thì thử lại sau 5s vì
 * onreconnected không tự invoke Subscribe lại.
 * Kèm poll REST mỗi 15s làm lưới an toàn: SignalR có thể miss event
 * khi reconnect — poll đảm bảo trạng thái/vị trí không kẹt "mất tín hiệu".
 */
export function useTrackingConnection(bookingId: number | null | undefined) {
  const connectionStatus = useTrackingStore((state) => state.connectionStatus);
  const position = useTrackingStore((state) => (bookingId != null ? state.positions[bookingId] : undefined));
  const status = useTrackingStore((state) => (bookingId != null ? state.statuses[bookingId] : undefined));

  useEffect(() => {
    if (bookingId == null) return;
    let active = true;
    let retryTimer: number | undefined;

    void (async () => {
      const started = await startTrackingConnection();
      if (!active) return;
      if (started) {
        await subscribeToBooking(bookingId);
      } else {
        retryTimer = window.setTimeout(async () => {
          if (!active) return;
          if (await startTrackingConnection()) await subscribeToBooking(bookingId);
        }, 5000);
      }
    })();

    const pollTimer = window.setInterval(() => {
      void (async () => {
        try {
          const live = await getGpsLivePosition(bookingId);
          if (!active || !live.lastUpdatedAt) return;
          const store = useTrackingStore.getState();
          const current = store.positions[bookingId];
          // Chỉ áp khi dữ liệu poll mới hơn (hoặc bằng) cái SignalR đã đẩy.
          if (current && Date.parse(current.lastUpdatedAt) > Date.parse(live.lastUpdatedAt)) return;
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
        } catch {
          // Bỏ qua: giữ nguyên dữ liệu SignalR hiện có.
        }
      })();
    }, 15000);

    return () => {
      active = false;
      if (retryTimer) window.clearTimeout(retryTimer);
      window.clearInterval(pollTimer);
      void unsubscribeFromBooking(bookingId);
    };
  }, [bookingId]);

  return { connectionStatus, position, status };
}
