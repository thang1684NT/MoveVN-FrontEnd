import { Bell, CalendarCheck, Headphones, Scale, Wallet } from "lucide-react";
import { ticketNotificationTarget } from "@/features/supportTickets/supportTicketNavigation";
import type { NotificationItem } from "./types";

export function formatNotificationTime(value: string, t: (key: string, options?: Record<string, unknown>) => string, locale: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const diffMinutes = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (diffMinutes < 1) return t("notifications.justNow");
  if (diffMinutes < 60) return t("notifications.minutesAgo", { total: diffMinutes });

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return t("notifications.hoursAgo", { total: diffHours });

  return date.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function notificationPresentation(notification: NotificationItem) {
  const text = `${notification.type} ${notification.title}`.toLocaleLowerCase("vi-VN");
  const categories = {
    support: { icon: Headphones, tone: "amber", labelKey: "notifications.categories.support" },
    availability: { icon: CalendarCheck, tone: "violet", labelKey: "notifications.categories.availability" },
    dispute: { icon: Scale, tone: "rose", labelKey: "notifications.categories.dispute" },
    payment: { icon: Wallet, tone: "emerald", labelKey: "notifications.categories.payment" },
    booking: { icon: CalendarCheck, tone: "sky", labelKey: "notifications.categories.booking" },
    system: { icon: Bell, tone: "violet", labelKey: "notifications.categories.system" },
  };
  const category = notification.category && categories[notification.category] ? categories[notification.category]
    : /ticket|support|hỗ trợ/.test(text) ? { icon: Headphones, tone: "amber", labelKey: "notifications.categories.support" }
    : /vehicleavailability/.test(text) ? { icon: CalendarCheck, tone: "violet", labelKey: "notifications.categories.availability" }
    : /dispute|tranh chấp|vi phạm/.test(text) ? { icon: Scale, tone: "rose", labelKey: "notifications.categories.dispute" }
    : /wallet|payment|withdraw|thanh toán|rút tiền|ví tiền|hoàn tiền/.test(text) ? { icon: Wallet, tone: "emerald", labelKey: "notifications.categories.payment" }
    : /booking|contract|nhận xe|trả xe|đặt xe|chuyến thuê|hợp đồng/.test(text) ? { icon: CalendarCheck, tone: "sky", labelKey: "notifications.categories.booking" }
    : { icon: Bell, tone: "violet", labelKey: "notifications.categories.system" };
  const reference = notification.body.match(/^((?:BK|TK)\d{6,})\s*[:·–-]\s*/i);
  return { ...category, overdue: /quá hạn|trễ hạn|overdue/.test(text), reference: reference?.[1], body: reference ? notification.body.slice(reference[0].length) : notification.body };
}

export function getNotificationTargetPath(notification: NotificationItem, roles: string[], activeRole?: string | null) {
  if (!notification.dataJson) return null;

  try {
    const data = JSON.parse(notification.dataJson) as {
      targetPath?: unknown;
      ticketId?: unknown;
    };
    if (!data || typeof data !== "object") return null;
    const ticketPath = ticketNotificationTarget(data, roles, activeRole);
    if (ticketPath) return ticketPath;
    if (typeof data.targetPath === "string" && /^\/(?!\/)/.test(data.targetPath) && !data.targetPath.includes("\\")) return data.targetPath;

    return null;
  } catch {
    return null;
  }
}
