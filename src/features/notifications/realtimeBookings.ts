import { useEffect } from "react";
import { showToast, type ToastType } from "@/components/common/toastStore";
import type { NotificationItem } from "./types";

export const BOOKING_UPDATED_EVENT = "movevn:booking-updated";
export const NOTIFICATION_RECONNECTED_EVENT = "movevn:notifications-reconnected";

const BOOKING_RELATED_NOTIFICATION_TYPES = new Set([
  "Booking",
  "Payment",
  "Contract",
  "Dispute",
  "ReviewReply",
]);

export type BookingUpdateDetail = {
  notificationId: number;
  bookingId: number | null;
  bookingCode: string | null;
  action: string | null;
  status: string | null;
  targetPath: string | null;
  receivedAt: number;
};

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function asBookingId(value: unknown): number | null {
  const id = typeof value === "number" ? value : Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function safeTargetPath(value: unknown): string | null {
  const path = asString(value);
  if (!path || !path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return null;
  return path;
}

export function parseBookingNotificationData(dataJson?: string | null): Omit<BookingUpdateDetail, "notificationId" | "receivedAt"> | null {
  if (!dataJson) return null;
  let data: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(dataJson);
    if (!parsed || typeof parsed !== "object") return null;
    data = parsed as Record<string, unknown>;
  } catch {
    return null;
  }

  const bookingId = asBookingId(data.bookingId ?? data.booking_id);
  const targetPath = safeTargetPath(data.targetPath);
  if (!bookingId && !targetPath) return null;

  return {
    bookingId,
    bookingCode: asString(data.bookingCode),
    action: asString(data.action),
    status: asString(data.status),
    targetPath,
  };
}

export function bookingToastTone(action?: string | null, status?: string | null): ToastType {
  const text = `${action ?? ""} ${status ?? ""}`.toLowerCase();
  if (/reject|cancel/.test(text)) return "error";
  if (/approve|confirm|deposit|completed|compensated/.test(text)) return "success";
  return "info";
}

function isOnTargetPath(targetPath: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URL(targetPath, window.location.origin).pathname === window.location.pathname;
  } catch {
    return false;
  }
}

/** SignalR booking event: refresh the matching screens and toast unless that booking's detail page is already open. */
export function handleRealtimeBookingNotification(notification: NotificationItem) {
  // Booking-related transitions may be published under Booking, Payment, Contract, Dispute, or ReviewReply.
  if (!BOOKING_RELATED_NOTIFICATION_TYPES.has(notification.type)) return;
  if (!["InApp", "Both"].includes(notification.channel)) return;

  const parsed = parseBookingNotificationData(notification.dataJson);
  if (!parsed) return;
  if (notification.type !== "Booking" && !parsed.bookingId) return;

  const detail: BookingUpdateDetail = { ...parsed, notificationId: notification.id, receivedAt: Date.now() };
  window.dispatchEvent(new CustomEvent<BookingUpdateDetail>(BOOKING_UPDATED_EVENT, { detail }));

  if (notification.isRead) return;
  if (parsed.targetPath && isOnTargetPath(parsed.targetPath)) return;

  showToast({
    type: bookingToastTone(parsed.action, parsed.status),
    title: notification.title,
    message: notification.body,
    targetPath: parsed.targetPath ?? undefined,
    durationMs: 6000,
    dedupeKey: `notification:${notification.id}`,
  });
}

export function useBookingUpdateListener(listener: (detail: BookingUpdateDetail) => void) {
  useEffect(() => {
    const handler = (event: Event) => {
      listener((event as CustomEvent<BookingUpdateDetail>).detail);
    };
    window.addEventListener(BOOKING_UPDATED_EVENT, handler);
    return () => window.removeEventListener(BOOKING_UPDATED_EVENT, handler);
  }, [listener]);
}

export function useRealtimeResyncListener(listener: () => void, visibilityCooldownMs = 5_000) {
  useEffect(() => {
    let lastResyncAt = Date.now();

    const onReconnected = () => {
      lastResyncAt = Date.now();
      listener();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastResyncAt < visibilityCooldownMs) return;
      lastResyncAt = now;
      listener();
    };

    window.addEventListener(NOTIFICATION_RECONNECTED_EVENT, onReconnected);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener(NOTIFICATION_RECONNECTED_EVENT, onReconnected);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [listener, visibilityCooldownMs]);
}
