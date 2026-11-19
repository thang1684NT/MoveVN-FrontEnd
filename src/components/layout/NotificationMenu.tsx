import { Bell, CheckCheck } from "lucide-react";
import { ArrowRight, BellOff, Clock3, Loader2, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { getRoleFromPath } from "@/features/auth/utils/roleRedirect";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { formatNotificationTime, notificationPresentation, getNotificationTargetPath } from "@/features/notifications/notificationPresentation";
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

export default function NotificationMenu({ variant = "dashboard" }: NotificationMenuProps) {
  const { t, i18n } = useTranslation("common");
  const locale = i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN";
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
  const invalidateRequests = useCallback(() => { requestVersion.current++; }, []);

  useNotificationConnection();
  useClickOutside(notificationRef, () => setNotificationsOpen(false));

  const loadNotificationSummary = useCallback(async () => {
    if (!token || !user) return;
    const version = ++requestVersion.current;
    setNotificationsLoading(true);
    setNotificationError(null);
    try {
      const [list, unread] = await Promise.all([
        getNotifications({ page: 1, pageSize: 10, unreadOnly: unreadOnly || undefined }),
        getNotificationUnreadCount(),
      ]);
      if (version !== requestVersion.current) return;
      setQueryItems(list.items);
      if (!unreadOnly) setNotifications(list.items);
      setNotificationUnreadCount(unread.unreadCount);
    } catch {
      if (version !== requestVersion.current) return;
      setNotificationError(t("notifications.loadError"));
    } finally {
      if (version === requestVersion.current) setNotificationsLoading(false);
    }
  }, [unreadOnly, setNotificationUnreadCount, setNotifications, token, user, t]);

  useEffect(() => {
    if (!notificationsOpen) return;
    void loadNotificationSummary();
    return invalidateRequests;
  }, [notificationsOpen, loadNotificationSummary, invalidateRequests]);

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
    if (!notificationsOpen) { setUnreadOnly(false); setExpandedId(null); }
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
      setNotificationError(t("notifications.markAllError"));
    } finally { setMarkingAll(false); }
  }

  const isPublic = variant === "public";
  const visibleItems = (unreadOnly ? queryItems : notifications).filter(item => !unreadOnly || !item.isRead);

  return (
    <div className="notification-menu" data-variant={variant} ref={notificationRef}
      onBlur={event => { if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setNotificationsOpen(false); }}
      onKeyDown={event => { if (event.key === "Escape" && notificationsOpen) { event.preventDefault(); event.stopPropagation(); setNotificationsOpen(false); triggerRef.current?.focus(); } }}
    >
      <button ref={triggerRef} type="button" aria-label={t("notifications.triggerAria")} aria-haspopup="dialog" aria-expanded={notificationsOpen} aria-controls={notificationsOpen ? panelId : undefined} aria-describedby={`${panelId}-count`}
        onClick={toggleNotifications} className={cx("notification-trigger", notificationsOpen && "notification-trigger--open")} data-variant={isPublic ? "public" : "dashboard"}>
        <Bell className="h-4 w-4" aria-hidden="true" />
        {notificationUnreadCount > 0 && <span className="notification-badge" aria-hidden="true">{notificationUnreadCount > 99 ? "99+" : notificationUnreadCount}</span>}
      </button>
      <span id={`${panelId}-count`} className="sr-only">{t("notifications.unreadCount", { total: notificationUnreadCount })}</span>

      {notificationsOpen && (
        <div id={panelId} ref={panelRef} tabIndex={-1} role="dialog" aria-labelledby={headingId} className="notification-panel">
          <div className="notification-panel-header">
            <div className="min-w-0">
              <h2 id={headingId} className="text-base font-bold text-text-primary">{t("notifications.title")}</h2>
              <p className="mt-1 text-xs text-text-muted" aria-live="polite">{notificationUnreadCount > 0 ? t("notifications.unreadSummary", { total: notificationUnreadCount }) : t("notifications.allRead")}</p>
            </div>
            <button type="button" className="notification-close" aria-label={t("notifications.closeAria")} onClick={() => { setNotificationsOpen(false); triggerRef.current?.focus(); }}><X className="h-4 w-4" /></button>
          </div>

          <div className="notification-toolbar">
            <div className="notification-filters" role="group" aria-label={t("notifications.filterGroup")}>
              {[{ value: false, label: t("notifications.filter.all") }, { value: true, label: t("notifications.filter.unread") }].map(filter => (
                <button key={filter.label} type="button" aria-pressed={unreadOnly === filter.value}
                  onClick={() => { if (unreadOnly === filter.value) return; setNotificationsLoading(true); setUnreadOnly(filter.value); setExpandedId(null); }}>{filter.label}</button>
              ))}
            </div>
            <button type="button" onClick={() => void handleMarkAllRead()} disabled={notificationUnreadCount === 0 || markingAll || notificationsLoading} className="notification-read-all">
              {markingAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCheck className="h-3.5 w-3.5" />}<span>{t("notifications.markAll")}</span>
            </button>
          </div>

          <div className="notification-list custom-scrollbar" aria-busy={notificationsLoading}>
            {notificationsLoading && <div className="notification-empty" role="status"><Loader2 className="h-6 w-6 animate-spin text-brand-600" /><p>{t("notifications.loading")}</p></div>}
            {!notificationsLoading && notificationError && (
              <div className="notification-empty" role="alert"><BellOff className="h-7 w-7 text-text-muted" /><p>{notificationError}</p><button type="button" className="notification-retry" onClick={() => void loadNotificationSummary()}><RefreshCw className="h-3.5 w-3.5" />{t("notifications.retry")}</button></div>
            )}
            {!notificationsLoading && !notificationError && visibleItems.length === 0 && (
              <div className="notification-empty"><span className="notification-empty-icon"><BellOff className="h-6 w-6" /></span><strong className="text-sm text-text-primary">{unreadOnly ? t("notifications.emptyUnread") : t("notifications.emptyAll")}</strong><p className="text-xs">{t("notifications.emptyHint")}</p></div>
            )}
            {!notificationsLoading && !notificationError && visibleItems.map(notification => {
              const presentation = notificationPresentation(notification);
              const Icon = presentation.icon;
              return (
                <button key={notification.id} type="button" onClick={() => void handleNotificationClick(notification)}
                  className={cx("notification-card", !notification.isRead && "notification-card--unread")} aria-label={`${notification.title}${notification.isRead ? "" : t("notifications.unreadSuffix")}`}>
                  <span className={`notification-category-icon notification-category-icon--${presentation.tone}`} aria-hidden="true"><Icon className="h-[18px] w-[18px]" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="notification-category">{t(presentation.labelKey)}{presentation.overdue && <span className="notification-priority">{t("notifications.overdue")}</span>}</span>
                    <span className="mt-1 block text-sm font-semibold leading-5 text-text-primary">{notification.title}</span>
                    <span className={cx("mt-1 block text-xs leading-5 text-text-secondary", expandedId !== notification.id && "line-clamp-2")}>{presentation.body}</span>
                    {presentation.reference && <span className="notification-reference">{presentation.reference}</span>}
                    <span className="notification-time"><Clock3 className="h-3 w-3" aria-hidden="true" /><time dateTime={notification.createdAt} title={new Date(notification.createdAt).toLocaleString(locale)}>{formatNotificationTime(notification.createdAt, t, locale)}</time></span>
                  </span>
                  {!notification.isRead && <span className="notification-unread-dot" aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          <div className="notification-panel-footer">
            <button type="button" className="notification-view-all" onClick={() => { setNotificationsOpen(false); navigate("/notifications"); }}>{t("notifications.viewAll")}<ArrowRight className="h-4 w-4" /></button>
          </div>
        </div>
      )}
    </div>
  );
}
