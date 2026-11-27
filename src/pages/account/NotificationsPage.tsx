import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, Bell, BellOff, Check, CheckCheck, Clock3, Loader2, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import Button from "@/components/common/Button";
import Pagination from "@/components/common/Pagination";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getDashboardPath, getRoleFromPath } from "@/features/auth/utils/roleRedirect";
import { formatNotificationTime, getNotificationTargetPath, notificationPresentation } from "@/features/notifications/notificationPresentation";
import { getNotifications, getNotificationUnreadCount, markAllNotificationsAsRead, markNotificationAsRead } from "@/features/notifications/services/notificationService";
import type { NotificationCategory, NotificationItem } from "@/features/notifications/types";
import NotificationCategoryDropdown from "@/features/notifications/NotificationCategoryDropdown";
import { useNotificationStore } from "@/features/notifications/useNotifications";
import "@/features/notifications/notificationsPage.css";

const PAGE_SIZE = 15;

// Key the inbox by account so selected content and pending operations cannot leak
// across sessions when the signed-in user changes without a full page reload.
export default function NotificationsPage() {
  const userId = useAuthStore(state => state.user?.userId);
  return <NotificationInbox key={userId} />;
}

function NotificationInbox() {
  const { t, i18n } = useTranslation("common");
  const locale = i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN";
  const user = useAuthStore(state => state.user);
  const activeRole = useAuthStore(state => state.activeRole);
  const unreadCount = useNotificationStore(state => state.unreadCount);
  const location = useLocation();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [selected, setSelected] = useState<NotificationItem | null>(null);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [category, setCategory] = useState<NotificationCategory | "">("");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [readingId, setReadingId] = useState<number | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [hasUpdates, setHasUpdates] = useState(false);
  const requestVersion = useRef(0);
  const mounted = useRef(false);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const detailRequested = useRef(false);
  const actionPending = useRef(false);
  const invalidateRequests = useCallback(() => { requestVersion.current++; }, []);
  const role = getRoleFromPath(location.pathname) ?? activeRole;
  const dashboardPath = role && user?.roles.includes(role) ? `/${role.toLowerCase()}` : getDashboardPath(user?.roles);

  const load = useCallback(async () => {
    const version = ++requestVersion.current;
    setLoading(true);
    setError("");
    setHasUpdates(false);
    try {
      const [result, unread] = await Promise.all([
        getNotifications({ page, pageSize: PAGE_SIZE, unreadOnly: unreadOnly || undefined, category: category || undefined }),
        getNotificationUnreadCount(),
      ]);
      if (!mounted.current || version !== requestVersion.current) return;
      const pages = Math.max(1, Math.ceil(result.totalCount / PAGE_SIZE));
      setTotalCount(result.totalCount);
      setTotalPages(pages);
      useNotificationStore.getState().setUnreadCount(unread.unreadCount);
      if (page > pages) { setPage(pages); return; }
      setItems(result.items);
    } catch {
      if (mounted.current && version === requestVersion.current) setError(t("notifications.loadError"));
    } finally {
      if (mounted.current && version === requestVersion.current) setLoading(false);
    }
  }, [page, unreadOnly, category, t]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; invalidateRequests(); };
  }, [invalidateRequests]);

  useEffect(() => {
    void load();
    return invalidateRequests;
  }, [load, invalidateRequests]);

  // Preserve the reading position when a real-time notification arrives.
  useEffect(() => useNotificationStore.subscribe((state, previous) => {
    const newest = state.items[0];
    if (newest && newest.id !== previous.items[0]?.id) setHasUpdates(true);
  }), []);

  useEffect(() => {
    if (selected && detailRequested.current) {
      detailHeading.current?.focus({ preventScroll: true });
      detailRequested.current = false;
    }
  }, [selected]);

  async function openNotification(item: NotificationItem) {
    detailRequested.current = true;
    setSelected(item);
    setActionError("");
    if (item.isRead || actionPending.current) return;
    actionPending.current = true;
    setReadingId(item.id);
    try {
      await markNotificationAsRead(item.id);
      if (!mounted.current) return;
      const readItem = { ...item, isRead: true, readAt: item.readAt ?? new Date().toISOString() };
      useNotificationStore.getState().markRead(item.id);
      setSelected(current => current?.id === item.id ? readItem : current);
      setItems(current => current.map(value => value.id === item.id ? readItem : value));
      await load();
    } catch {
      if (mounted.current) setActionError(t("notifications.markReadError"));
    } finally {
      actionPending.current = false;
      if (mounted.current) setReadingId(null);
    }
  }

  async function markAllRead() {
    if (actionPending.current || unreadCount === 0) return;
    actionPending.current = true;
    setMarkingAll(true);
    setActionError("");
    try {
      await markAllNotificationsAsRead();
      if (!mounted.current) return;
      useNotificationStore.getState().markAllRead();
      setSelected(current => current ? { ...current, isRead: true } : null);
      await load();
    } catch {
      if (mounted.current) setActionError(t("notifications.markAllError"));
    } finally {
      actionPending.current = false;
      if (mounted.current) setMarkingAll(false);
    }
  }

  const presentation = selected ? notificationPresentation(selected) : null;
  const DetailIcon = presentation?.icon ?? Bell;
  const target = selected && user ? getNotificationTargetPath(selected, user.roles, role) : null;
  const busy = markingAll || readingId !== null;

  return (
    <div className="notifications-page">
      <header className="notifications-page-heading">
        <div className="notifications-page-heading-copy">
          <span className="notifications-page-symbol"><Bell aria-hidden="true" size={22} /></span>
          <div><h1>{t("notifications.title")}</h1><p aria-live="polite">{unreadCount > 0 ? t("notifications.unreadSummary", { total: unreadCount }) : t("notifications.allRead")}</p></div>
        </div>
        <div className="notifications-page-actions">
          <Link to={dashboardPath} className="notifications-page-back"><ArrowLeft size={16} aria-hidden="true" />{t("notifications.backToWorkspace")}</Link>
          <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading || busy} aria-label={t("notifications.refresh")}><RefreshCw size={16} aria-hidden="true" />{t("notifications.refresh")}</Button>
        </div>
      </header>

      {actionError && <div className="notifications-page-error" role="alert">{actionError}</div>}
      {hasUpdates && <button className="notifications-page-update" type="button" disabled={busy} onClick={() => { if (page === 1) void load(); else setPage(1); }}><Bell size={16} aria-hidden="true" />{t("notifications.newUpdates")}<RefreshCw size={15} aria-hidden="true" /></button>}

      <div className="notifications-inbox">
        <section className={`notifications-inbox-list${selected ? " notifications-inbox-list--has-detail" : ""}`} aria-label={t("notifications.listLabel")}>
          <div className="notifications-inbox-toolbar">
            <div className="notifications-inbox-filters" role="group" aria-label={t("notifications.filterGroup")}>
              {[false, true].map(value => <button key={String(value)} type="button" aria-pressed={unreadOnly === value} disabled={busy} onClick={() => { setUnreadOnly(value); setPage(1); }}>{t(value ? "notifications.filter.unread" : "notifications.filter.all")}{value && unreadCount > 0 && <span>{unreadCount}</span>}</button>)}
            </div>
            <Button variant="ghost" size="sm" disabled={unreadCount === 0 || loading || busy} isLoading={markingAll} onClick={() => void markAllRead()}><CheckCheck size={16} aria-hidden="true" />{t("notifications.markAll")}</Button>
          </div>
          <div className="notifications-inbox-category-bar">
            <NotificationCategoryDropdown value={category} disabled={busy} onChange={(value) => {
              invalidateRequests();
              setCategory(value);
              setPage(1);
              setSelected(null);
            }} />
          </div>
          <div className="notifications-inbox-count" aria-live="polite">{t("notifications.totalResults", { total: totalCount })}</div>
          <div className="notifications-inbox-rows" aria-busy={loading}>
            {loading ? <div className="notifications-inbox-empty" role="status"><Loader2 className="animate-spin" size={24} /><p>{t("notifications.loading")}</p></div>
              : error ? <div className="notifications-inbox-empty" role="alert"><BellOff size={28} /><p>{error}</p><Button variant="secondary" size="sm" onClick={() => void load()}>{t("notifications.retry")}</Button></div>
              : items.length === 0 ? <div className="notifications-inbox-empty"><BellOff size={32} /><strong>{t(category ? "notifications.emptyCategory" : unreadOnly ? "notifications.emptyUnread" : "notifications.emptyAll")}</strong><p>{t(category ? "notifications.emptyCategoryHint" : "notifications.emptyHint")}</p></div>
              : items.map(item => {
                const info = notificationPresentation(item);
                const Icon = info.icon;
                return <button type="button" key={item.id} disabled={busy} aria-pressed={selected?.id === item.id} aria-controls="notification-detail" aria-label={`${item.title}${item.isRead ? "" : t("notifications.unreadSuffix")}`} className={`notifications-inbox-row${!item.isRead ? " notifications-inbox-row--unread" : ""}`} onClick={() => void openNotification(item)}>
                  <span className={`notifications-inbox-icon notifications-inbox-icon--${info.tone}`}><Icon size={19} aria-hidden="true" /></span>
                  <span className="notifications-inbox-row-copy"><span className="notifications-inbox-row-meta"><span>{t(info.labelKey)}</span><time dateTime={item.createdAt}>{formatNotificationTime(item.createdAt, t, locale)}</time></span><strong>{item.title}</strong><span className="notifications-inbox-preview">{info.body}</span>{info.reference && <span className="notifications-inbox-reference">{info.reference}</span>}</span>
                  {!item.isRead && <span className="notifications-inbox-dot" aria-hidden="true" />}
                </button>;
              })}
          </div>
          {!error && <fieldset disabled={loading || busy} className="min-w-0"><Pagination page={page} totalPages={totalPages} onPageChange={setPage} /></fieldset>}
        </section>

        <section id="notification-detail" className={`notifications-inbox-detail${selected ? " notifications-inbox-detail--open" : ""}`} aria-label={t("notifications.detailLabel")}>
          {selected && presentation ? <>
            <button type="button" className="notifications-detail-back" onClick={() => { setSelected(null); }}><ArrowLeft size={16} aria-hidden="true" />{t("notifications.backToList")}</button>
            <div className="notifications-detail-meta"><span className={`notifications-inbox-icon notifications-inbox-icon--${presentation.tone}`}><DetailIcon size={22} aria-hidden="true" /></span><span>{t(presentation.labelKey)}</span>{presentation.overdue && <span className="notifications-detail-priority">{t("notifications.overdue")}</span>}</div>
            <h2 ref={detailHeading} tabIndex={-1}>{selected.title}</h2>
            <div className="notifications-detail-time"><Clock3 size={15} aria-hidden="true" /><time dateTime={selected.createdAt}>{new Date(selected.createdAt).toLocaleString(locale, { dateStyle: "long", timeStyle: "short" })}</time><span>{selected.isRead ? <Check size={14} aria-hidden="true" /> : <span className="notifications-inbox-dot" />}{t(selected.isRead ? "notifications.read" : "notifications.filter.unread")}</span></div>
            <p className="notifications-detail-body">{selected.body}</p>
            <div className="notifications-detail-footer">
              {target && <Link className="notifications-detail-link" to={target}>{t("notifications.openRelated")}<ArrowUpRight size={17} aria-hidden="true" /></Link>}
              {!selected.isRead && <Button variant="secondary" size="sm" disabled={busy} isLoading={readingId === selected.id} onClick={() => void openNotification(selected)}><Check size={16} />{t("notifications.markRead")}</Button>}
            </div>
          </> : <div className="notifications-detail-placeholder"><span className="notifications-page-symbol"><Bell size={28} aria-hidden="true" /></span><h2>{t("notifications.selectTitle")}</h2><p>{t("notifications.selectHint")}</p></div>}
        </section>
      </div>
    </div>
  );
}
