import { Bell, CheckCheck } from "lucide-react";
import { ArrowRight, BellOff, CalendarCheck, ChevronLeft, ChevronRight, Clock3, Headphones, Loader2, RefreshCw, Scale, Wallet, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getRoleFromPath } from "@/features/auth/utils/roleRedirect";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { ticketNotificationTarget } from "@/features/supportTickets/supportTicketNavigation";
import { getNotificationUnreadCount, getNotifications, markAllNotificationsAsRead, markNotificationAsRead } from "@/features/notifications/services/notificationService";
import type { NotificationItem } from "@/features/notifications/types";
import { useNotificationConnection } from "@/features/notifications/useNotificationConnection";
import { useNotificationStore } from "@/features/notifications/useNotifications";
import useClickOutside from "@/hooks/useClickOutside";
import "./notificationMenu.css";

type NotificationMenuVariant = "dashboard" | "public";

type NotificationMenuProps = {
  variant?: NotificationMenuVariant;
};

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function formatNotificationTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const diffMinutes = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (diffMinutes < 1) return "Vừa xong";
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;

  return date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function notificationPresentation(notification: NotificationItem) {
  const text = `${notification.type} ${notification.title}`.toLocaleLowerCase("vi-VN");
  const category = /ticket|support|hỗ trợ/.test(text) ? { icon: Headphones, tone: "amber", label: "Hỗ trợ" }
    : /vehicleavailability/.test(text) ? { icon: CalendarCheck, tone: "violet", label: "Xe trống" }
    : /dispute|tranh chấp|vi phạm/.test(text) ? { icon: Scale, tone: "rose", label: "An toàn & tranh chấp" }
    : /wallet|payment|withdraw|thanh toán|rút tiền|ví tiền|hoàn tiền/.test(text) ? { icon: Wallet, tone: "emerald", label: "Thanh toán" }
    : /booking|contract|nhận xe|trả xe|đặt xe|chuyến thuê|hợp đồng/.test(text) ? { icon: CalendarCheck, tone: "sky", label: "Chuyến thuê" }
    : { icon: Bell, tone: "violet", label: "Hệ thống" };
  const reference = notification.body.match(/^((?:BK|TK)\d{6,})\s*[:·–-]\s*/i);
  return { ...category, overdue: /quá hạn|trễ hạn|overdue/.test(text), reference: reference?.[1], body: reference ? notification.body.slice(reference[0].length) : notification.body };
}

function getNotificationTargetPath(notification: NotificationItem, roles: string[], activeRole?: string | null) {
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

export default function NotificationMenu({ variant = "dashboard" }: NotificationMenuProps) {
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const location = useLocation();
  const notifications = useNotificationStore((state) => state.items);
  const notificationUnreadCount = useNotificationStore((state) => state.unreadCount);
  const setNotifications = useNotificationStore((state) => state.setItems);
  const setNotificationUnreadCount = useNotificationStore((state) => state.setUnreadCount);
  const markNotificationReadLocal = useNotificationStore((state) => state.markRead);
  const markAllNotificationsReadLocal = useNotificationStore((state) => state.markAllRead);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationError, setNotificationError] = useState<string | null>(null);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [queryItems, setQueryItems] = useState<NotificationItem[]>([]);
  const [markingAll, setMarkingAll] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const requestVersion = useRef(0);
  const panelId = useId();
  const headingId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useNotificationConnection();
  useClickOutside(notificationRef, () => setNotificationsOpen(false));

  const loadNotificationSummary = useCallback(async () => {
    if (!token || !user) return;
    const version = ++requestVersion.current;
    setNotificationsLoading(true);
    setNotificationError(null);
    try {
      const [list, unread] = await Promise.all([
        getNotifications({ page, pageSize: showHistory ? 20 : 10, unreadOnly: unreadOnly || undefined }),
        getNotificationUnreadCount(),
      ]);
      if (version !== requestVersion.current) return;
      const pages = Math.max(1, list.totalPages ?? Math.ceil(list.totalCount / (showHistory ? 20 : 10)));
      setTotalPages(pages);
      if (page > pages) { setPage(pages); return; }
      setQueryItems(list.items);
      if (!unreadOnly && !showHistory) setNotifications(list.items);
      setNotificationUnreadCount(unread.unreadCount);
    } catch {
      if (version !== requestVersion.current) return;
      setNotificationError("Không thể tải thông báo.");
    } finally {
      if (version === requestVersion.current) setNotificationsLoading(false);
    }
  }, [page, showHistory, unreadOnly, setNotificationUnreadCount, setNotifications, token, user]);

  useEffect(() => {
    if (!notificationsOpen) return;
    void loadNotificationSummary();
    return () => { requestVersion.current++; };
  }, [notificationsOpen, loadNotificationSummary]);

  useEffect(() => {
    if (notificationsOpen) panelRef.current?.focus();
  }, [notificationsOpen]);

  useEffect(() => {
    if (!token || !user) return;
    void getNotificationUnreadCount()
      .then((result) => setNotificationUnreadCount(result.unreadCount))
      .catch(() => undefined);
  }, [setNotificationUnreadCount, token, user]);

  if (!token || !user) {
    return null;
  }

  function toggleNotifications() {
    if (!notificationsOpen) { setPage(1); setShowHistory(false); setUnreadOnly(false); setExpandedId(null); }
    setNotificationsOpen(prev => !prev);
  }

  async function handleNotificationClick(notification: NotificationItem) {
    const targetPath = getNotificationTargetPath(notification, user.roles, getRoleFromPath(location.pathname) ?? activeRole);

    if (!notification.isRead) {
      markNotificationReadLocal(notification.id);
      setQueryItems(items => items.map(item => item.id === notification.id ? { ...item, isRead: true } : item));
      try {
        await markNotificationAsRead(notification.id);
        const result = await getNotificationUnreadCount();
        setNotificationUnreadCount(result.unreadCount);
        if (unreadOnly) void loadNotificationSummary();
      } catch {
        void loadNotificationSummary();
      }
    }

    if (targetPath) {
      setNotificationsOpen(false);
      navigate(targetPath);
    } else setExpandedId(id => id === notification.id ? null : notification.id);
  }

  async function handleMarkAllRead() {
    if (notificationUnreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsAsRead();
      markAllNotificationsReadLocal();
      setQueryItems(items => items.map(item => ({ ...item, isRead: true })));
      void loadNotificationSummary();
    } catch {
      setNotificationError("Chưa thể đánh dấu đã đọc. Vui lòng thử lại.");
    } finally { setMarkingAll(false); }
  }

  const isPublic = variant === "public";
  const visibleItems = (showHistory || unreadOnly ? queryItems : notifications).filter(item => !unreadOnly || !item.isRead);

  return (
    <div className="relative" ref={notificationRef}
      onBlur={event => { if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setNotificationsOpen(false); }}
      onKeyDown={event => { if (event.key === "Escape" && notificationsOpen) { event.preventDefault(); event.stopPropagation(); setNotificationsOpen(false); triggerRef.current?.focus(); } }}
    >
      <button ref={triggerRef} type="button" aria-label="Thông báo" aria-haspopup="dialog" aria-expanded={notificationsOpen} aria-controls={notificationsOpen ? panelId : undefined} aria-describedby={`${panelId}-count`}
        onClick={toggleNotifications} className={cx("notification-trigger", notificationsOpen && "notification-trigger--open")} data-variant={isPublic ? "public" : "dashboard"}>
        <Bell className="h-4.5 w-4.5" aria-hidden="true" />
        {notificationUnreadCount > 0 && <span className="notification-badge" aria-hidden="true">{notificationUnreadCount > 99 ? "99+" : notificationUnreadCount}</span>}
      </button>
      <span id={`${panelId}-count`} className="sr-only">{notificationUnreadCount} thông báo chưa đọc</span>

      {notificationsOpen && (
        <div id={panelId} ref={panelRef} tabIndex={-1} role="dialog" aria-labelledby={headingId} className="notification-panel">
          <div className="notification-panel-header">
            <div className="min-w-0">
              <h2 id={headingId} className="text-base font-bold text-text-primary">{showHistory ? "Tất cả thông báo" : "Thông báo"}</h2>
              <p className="mt-1 text-xs text-text-muted" aria-live="polite">{notificationUnreadCount > 0 ? `Bạn có ${notificationUnreadCount} thông báo chưa đọc` : "Bạn đã đọc hết thông báo"}</p>
            </div>
            <button type="button" className="notification-close" aria-label="Đóng thông báo" onClick={() => { setNotificationsOpen(false); triggerRef.current?.focus(); }}><X className="h-4 w-4" /></button>
          </div>

          <div className="notification-toolbar">
            <div className="notification-filters" role="group" aria-label="Lọc thông báo">
              {[{ value: false, label: "Tất cả" }, { value: true, label: "Chưa đọc" }].map(filter => (
                <button key={filter.label} type="button" aria-pressed={unreadOnly === filter.value}
                  onClick={() => { if (unreadOnly === filter.value) return; setNotificationsLoading(true); setUnreadOnly(filter.value); setPage(1); setExpandedId(null); }}>{filter.label}</button>
              ))}
            </div>
            <button type="button" onClick={() => void handleMarkAllRead()} disabled={notificationUnreadCount === 0 || markingAll || notificationsLoading} className="notification-read-all">
              {markingAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCheck className="h-3.5 w-3.5" />}<span>Đọc tất cả</span>
            </button>
          </div>

          <div className="notification-list custom-scrollbar" aria-busy={notificationsLoading}>
            {notificationsLoading && <div className="notification-empty" role="status"><Loader2 className="h-6 w-6 animate-spin text-brand-600" /><p>Đang tải thông báo...</p></div>}
            {!notificationsLoading && notificationError && (
              <div className="notification-empty" role="alert"><BellOff className="h-7 w-7 text-text-muted" /><p>{notificationError}</p><button type="button" className="notification-retry" onClick={() => void loadNotificationSummary()}><RefreshCw className="h-3.5 w-3.5" />Thử lại</button></div>
            )}
            {!notificationsLoading && !notificationError && visibleItems.length === 0 && (
              <div className="notification-empty"><span className="notification-empty-icon"><BellOff className="h-6 w-6" /></span><strong className="text-sm text-text-primary">{unreadOnly ? "Không còn thông báo chưa đọc" : "Chưa có thông báo"}</strong><p className="text-xs">Các cập nhật về chuyến thuê và hỗ trợ sẽ xuất hiện tại đây.</p></div>
            )}
            {!notificationsLoading && !notificationError && visibleItems.map(notification => {
              const presentation = notificationPresentation(notification);
              const Icon = presentation.icon;
              return (
                <button key={notification.id} type="button" onClick={() => void handleNotificationClick(notification)}
                  className={cx("notification-card", !notification.isRead && "notification-card--unread")} aria-label={`${notification.title}${notification.isRead ? "" : ", chưa đọc"}`}>
                  <span className={`notification-category-icon notification-category-icon--${presentation.tone}`} aria-hidden="true"><Icon className="h-[18px] w-[18px]" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="notification-category">{presentation.label}{presentation.overdue && <span className="notification-priority">Cảnh báo quá hạn</span>}</span>
                    <span className="mt-1 block text-sm font-semibold leading-5 text-text-primary">{notification.title}</span>
                    <span className={cx("mt-1 block text-xs leading-5 text-text-secondary", expandedId !== notification.id && "line-clamp-2")}>{presentation.body}</span>
                    {presentation.reference && <span className="notification-reference">{presentation.reference}</span>}
                    <span className="notification-time"><Clock3 className="h-3 w-3" aria-hidden="true" /><time dateTime={notification.createdAt} title={new Date(notification.createdAt).toLocaleString("vi-VN")}>{formatNotificationTime(notification.createdAt)}</time></span>
                  </span>
                  {!notification.isRead && <span className="notification-unread-dot" aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          <div className="notification-panel-footer">
            {!showHistory ? <button type="button" className="notification-view-all" onClick={() => { setNotificationsLoading(true); setShowHistory(true); setPage(1); setExpandedId(null); }}>Xem tất cả thông báo<ArrowRight className="h-4 w-4" /></button> : (
              <div className="flex w-full items-center justify-between gap-2">
                <button type="button" className="notification-read-all" onClick={() => { setNotificationsLoading(true); setShowHistory(false); setPage(1); }}>Thu gọn</button>
                <div className="flex items-center gap-2" aria-label="Phân trang thông báo">
                  <span className="text-xs text-text-muted">Trang {page} / {totalPages}</span>
                  <button type="button" className="notification-close" aria-label="Trang thông báo trước" disabled={page <= 1 || notificationsLoading} onClick={() => { setNotificationsLoading(true); setPage(value => value - 1); }}><ChevronLeft className="h-4 w-4" /></button>
                  <button type="button" className="notification-close" aria-label="Trang thông báo sau" disabled={page >= totalPages || notificationsLoading} onClick={() => { setNotificationsLoading(true); setPage(value => value + 1); }}><ChevronRight className="h-4 w-4" /></button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
