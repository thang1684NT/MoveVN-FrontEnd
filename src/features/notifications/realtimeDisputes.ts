import { useEffect } from "react";
import type { NotificationItem } from "./types";

export const DISPUTE_UPDATED_EVENT = "movevn:dispute-updated";

export function handleRealtimeDisputeNotification(notification: NotificationItem) {
  if (!["Dispute", "TrafficFine"].includes(notification.type) || !["InApp", "Both"].includes(notification.channel)) return;
  try {
    const data: unknown = JSON.parse(notification.dataJson ?? "null");
    if (!data || typeof data !== "object" || !("disputeId" in data)) return;
    const disputeId = Number(data.disputeId);
    if (Number.isSafeInteger(disputeId) && disputeId > 0) window.dispatchEvent(new CustomEvent(DISPUTE_UPDATED_EVENT, { detail: { disputeId } }));
  } catch { /* A malformed notification does not affect the current case. */ }
}

export function useDisputeUpdateListener(listener: (detail: { disputeId: number }) => void) {
  useEffect(() => {
    const handler = (event: Event) => listener((event as CustomEvent<{ disputeId: number }>).detail);
    window.addEventListener(DISPUTE_UPDATED_EVENT, handler);
    return () => window.removeEventListener(DISPUTE_UPDATED_EVENT, handler);
  }, [listener]);
}
