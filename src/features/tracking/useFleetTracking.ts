import { useCallback, useEffect, useRef, useState } from "react";
import { getOwnerTrackingVehicles } from "./trackingService";
import {
  startTrackingConnection,
  subscribeToBooking,
  unsubscribeFromBooking,
} from "./trackingConnection";
import { useTrackingStore } from "./trackingStore";
import { useGpsTrackingEnabled } from "@/features/systemConfig/configService";
import type { OwnerTrackingVehicleResponse } from "./types";

const POLL_INTERVAL_MS = 20_000;

/**
 * Bản đồ tổng hợp của chủ xe: gọi 1 API lấy tất cả xe đang thuê, poll 20s làm
 * lưới an toàn và subscribe SignalR từng booking để cập nhật realtime.
 */
export function useFleetTracking() {
  const gpsEnabled = useGpsTrackingEnabled();
  const [items, setItems] = useState<OwnerTrackingVehicleResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const subscribedRef = useRef<Set<number>>(new Set());
  const activeRef = useRef(true);

  const refresh = useCallback(async () => {
    if (gpsEnabled !== true) {
      if (activeRef.current) setLoading(false);
      return;
    }
    try {
      const data = await getOwnerTrackingVehicles();
      if (!activeRef.current) return;
      setItems(data.items);
      setUpdatedAt(data.serverTimestamp);
      setFailed(false);

      const store = useTrackingStore.getState();
      for (const item of data.items) {
        store.setSharingState(item.bookingId, item.sharingState);
        const current = store.positions[item.bookingId];
        const currentAt = current ? Date.parse(current.lastUpdatedAt) : 0;
        const itemAt = item.lastUpdatedAt ? Date.parse(item.lastUpdatedAt) : 0;
        // SignalR có thể đã đẩy điểm mới hơn dữ liệu poll.
        if (!current || itemAt >= currentAt) {
          store.setStatus(item.bookingId, item.state);
          if (item.latitude != null && item.longitude != null && item.lastUpdatedAt) {
            store.setPosition(item.bookingId, {
              latitude: item.latitude,
              longitude: item.longitude,
              speedKmh: item.speedKmh,
              heading: item.heading,
              isMock: item.isMock,
              lastUpdatedAt: item.lastUpdatedAt,
            });
          }
        }
      }

      // Xe đã trả → bỏ subscribe để không nhận sự kiện thừa.
      const activeIds = new Set(data.items.map((item) => item.bookingId));
      for (const bookingId of [...subscribedRef.current]) {
        if (activeIds.has(bookingId)) continue;
        subscribedRef.current.delete(bookingId);
        void unsubscribeFromBooking(bookingId);
      }

      // Xe mới vào thuê giữa chừng: subscribe thêm group realtime. Subscribe lại
      // mỗi vòng poll vì SignalR mất nhóm sau reconnect (invoke là idempotent).
      if (await startTrackingConnection()) {
        for (const item of data.items) {
          subscribedRef.current.add(item.bookingId);
          void subscribeToBooking(item.bookingId);
        }
      }
    } catch {
      if (activeRef.current) setFailed(true);
    } finally {
      if (activeRef.current) setLoading(false);
    }
  }, [gpsEnabled]);

  useEffect(() => {
    activeRef.current = true;
    const subscribed = subscribedRef.current;
    void refresh();
    if (gpsEnabled !== true) {
      return () => {
        activeRef.current = false;
        for (const bookingId of [...subscribed]) void unsubscribeFromBooking(bookingId);
        subscribed.clear();
      };
    }
    const timer = window.setInterval(() => { void refresh(); }, POLL_INTERVAL_MS);
    return () => {
      activeRef.current = false;
      window.clearInterval(timer);
      const ids = [...subscribed];
      subscribed.clear();
      for (const bookingId of ids) void unsubscribeFromBooking(bookingId);
    };
  }, [refresh, gpsEnabled]);

  return { items, loading, failed, updatedAt, refresh };
}
