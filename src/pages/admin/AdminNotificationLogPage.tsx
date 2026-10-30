import OperationsFilterField from "@/components/operations/OperationsFilterField";
import { useCallback, useEffect, useState } from "react";
import { Bell, Eye, Mail, RefreshCw, Search } from "lucide-react";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Pagination from "@/components/common/Pagination";
import TableTimestamp from "@/components/common/TableTimestamp";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import Card from "@/components/ui/Card";
import {
  getEmailNotificationLogDetail,
  revealEmailNotificationContent,
  getEmailNotificationLogs,
  getInAppNotificationLogs,
  type EmailNotificationLog,
  type EmailNotificationLogDetail,
  type InAppNotificationLog,
} from "@/features/admin/services/notificationLogService";
import { getApiErrorMessage } from "@/services/apiClient";

type LogTab = "email" | "in-app";

const emailStatusLabels: Record<string, string> = {
  Pending: "Đang chờ",
  Processing: "Đang gửi",
  Retry: "Chờ thử lại",
  Sent: "Đã gửi",
  Failed: "Thất bại",
  Skipped: "Bỏ qua",
};

const emailStatusTones: Record<string, string> = {
  Pending: "bg-surface-subtle text-text-secondary dark:bg-surface-elevated dark:text-text-secondary",
  Processing: "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  Retry: "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  Sent: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  Failed: "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
  Skipped: "bg-surface-subtle text-text-secondary dark:bg-surface-elevated dark:text-text-secondary",
};

const emailTypeLabels: Record<string, string> = {
  Otp: "OTP",
  Notification: "Thông báo",
  DepositRequest: "Yêu cầu đặt cọc",
};

const pageSize = 10;

function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    dateStyle: "short",
    timeStyle: "short",
  });
}

export default function AdminNotificationLogPage() {
  const [tab, setTab] = useState<LogTab>("email");
  const [emailItems, setEmailItems] = useState<EmailNotificationLog[]>([]);
  const [inAppItems, setInAppItems] = useState<InAppNotificationLog[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [emailStatus, setEmailStatus] = useState("");
  const [emailType, setEmailType] = useState("");
  const [inAppType, setInAppType] = useState("");
  const [inAppChannel, setInAppChannel] = useState("");
  const [readFilter, setReadFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [selectedEmail, setSelectedEmail] = useState<EmailNotificationLog | null>(null);
  const [emailDetail, setEmailDetail] = useState<EmailNotificationLogDetail | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [pinCode, setPinCode] = useState("");
  const [isRevealing, setIsRevealing] = useState(false);
  const [revealError, setRevealError] = useState<string | null>(null);  const [selectedInApp, setSelectedInApp] = useState<InAppNotificationLog | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (tab === "email") {
        const result = await getEmailNotificationLogs({
          keyword: keyword || undefined,
          status: emailStatus || undefined,
          emailType: emailType || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          page,
          pageSize,
        });
        setEmailItems(result.items);
        setTotalCount(result.totalCount);
        setTotalPages(result.totalPages);
      } else {
        const result = await getInAppNotificationLogs({
          keyword: keyword || undefined,
          type: inAppType.trim() || undefined,
          channel: inAppChannel || undefined,
          isRead: readFilter === "" ? undefined : readFilter === "true",
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          page,
          pageSize,
        });
        setInAppItems(result.items);
        setTotalCount(result.totalCount);
        setTotalPages(result.totalPages);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "Không tải được nhật ký thông báo."));
      if (tab === "email") setEmailItems([]);
      else setInAppItems([]);
      setTotalCount(0);
      setTotalPages(0);
    } finally {
      setIsLoading(false);
    }
  }, [tab, keyword, emailStatus, emailType, inAppType, inAppChannel, readFilter, fromDate, toDate, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setSelectedEmail(null);
    setEmailDetail(null);
    setPinCode("");
    setRevealError(null);
    setSelectedInApp(null);
  }, [tab]);

  useEffect(() => {
    if (!selectedEmail) {
      setEmailDetail(null);
      setIsDetailLoading(false);
      setPinCode("");
      setRevealError(null);
      return;
    }

    let cancelled = false;
    setEmailDetail(null);
    setIsDetailLoading(true);
    setPinCode("");
    setRevealError(null);

    void getEmailNotificationLogDetail(selectedEmail.id)
      .then((detail) => {
        if (!cancelled) setEmailDetail(detail);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(getApiErrorMessage(err, "Không tải được chi tiết email."));
        setSelectedEmail(null);
      })
      .finally(() => {
        if (!cancelled) setIsDetailLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedEmail]);

  async function revealContent() {
    if (!selectedEmail || !pinCode.trim()) {
      setRevealError("Vui lòng nhập mã PIN.");
      return;
    }
    setIsRevealing(true);
    setRevealError(null);
    try {
      const detail = await revealEmailNotificationContent(selectedEmail.id, pinCode.trim());
      setEmailDetail(detail);
    } catch (err) {
      setRevealError(getApiErrorMessage(err, "Mã PIN không đúng hoặc chưa thiết lập."));
    } finally {
      setIsRevealing(false);
    }
  }

  function applyFilters(event: React.FormEvent) {
    event.preventDefault();
    setPage(1);
    setKeyword(keywordDraft.trim());
  }

  function changeTab(nextTab: LogTab) {
    setTab(nextTab);
    setPage(1);
    setKeyword("");
    setKeywordDraft("");
    setFromDate("");
    setToDate("");
    setEmailStatus("");
    setEmailType("");
    setInAppType("");
    setInAppChannel("");
    setReadFilter("");
  }

  const items = tab === "email" ? emailItems : inAppItems;
  const visibleCount = tab === "email" ? emailItems.length : inAppItems.length;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4">
      <DashboardHeader
        compact
        eyebrow="Nhật ký hệ thống"
        title="Nhật ký thông báo"
        description="Theo dõi email đã gửi và thông báo in-app, bao gồm trạng thái gửi và nội dung tin nhắn."
        actions={
          <Button type="button" variant="secondary" size="sm" onClick={() => void load()} isLoading={isLoading}>
            <RefreshCw className="h-4 w-4" />
            Làm mới
          </Button>
        }
      />

      <Card className="!p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ui-border px-4 pt-3 dark:border-ui-border">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => changeTab("email")}
              className={`inline-flex items-center gap-2 rounded-t-lg border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
                tab === "email"
                  ? "border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-300"
                  : "border-transparent text-text-muted hover:text-text-primary dark:text-text-muted dark:hover:text-text-primary"
              }`}
            >
              <Mail className="h-4 w-4" />
              Email
            </button>
            <button
              type="button"
              onClick={() => changeTab("in-app")}
              className={`inline-flex items-center gap-2 rounded-t-lg border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
                tab === "in-app"
                  ? "border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-300"
                  : "border-transparent text-text-muted hover:text-text-primary dark:text-text-muted dark:hover:text-text-primary"
              }`}
            >
              <Bell className="h-4 w-4" />
              In-app
            </button>
          </div>
          <span className="rounded-full bg-surface-subtle px-3 py-1 text-xs font-medium tabular-nums text-text-muted dark:bg-surface-elevated dark:text-text-secondary">
            {totalCount.toLocaleString("vi-VN")} bản ghi
          </span>
        </div>

        <form onSubmit={applyFilters} className="grid items-end gap-3 border-b border-ui-border p-4 dark:border-ui-border md:grid-cols-2 xl:grid-cols-6">
          <OperationsFilterField className="xl:col-span-2" label="Từ khóa"><div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              value={keywordDraft}
              onChange={(event) => setKeywordDraft(event.target.value)}
              placeholder={tab === "email" ? "Tiêu đề, người nhận, loại email..." : "Tiêu đề, nội dung, người nhận..."}
              className="h-11 w-full rounded-md border border-ui-border bg-surface-card pl-9 pr-3 text-sm text-text-primary outline-none focus:border-brand-500 dark:border-ui-border dark:bg-surface-card dark:text-text-primary"
              aria-label="Từ khóa"
            />
          </div></OperationsFilterField>

          {tab === "email" ? (
            <>
              <OperationsFilterField label="Trạng thái"><FormDropdown
                value={emailStatus}
                onChange={(value) => { setEmailStatus(value); setPage(1); }}
                className="!mt-0 min-w-0"
                triggerClassName="h-11 !min-h-11"
                options={[
                  { value: "", label: "Tất cả trạng thái" },
                  ...Object.entries(emailStatusLabels).map(([value, label]) => ({ value, label })),
                ]}
              /></OperationsFilterField>
              <OperationsFilterField label="Loại email"><FormDropdown
                value={emailType}
                onChange={(value) => { setEmailType(value); setPage(1); }}
                className="!mt-0 min-w-0"
                triggerClassName="h-11 !min-h-11"
                options={[
                  { value: "", label: "Tất cả loại email" },
                  ...Object.entries(emailTypeLabels).map(([value, label]) => ({ value, label })),
                ]}
              /></OperationsFilterField>
            </>
          ) : (
            <>
              <OperationsFilterField label="Loại thông báo"><input
                value={inAppType}
                onChange={(event) => setInAppType(event.target.value)}
                placeholder="Loại thông báo"
                className="h-11 w-full min-w-0 rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500 dark:border-ui-border dark:bg-surface-card dark:text-text-primary"
                aria-label="Loại thông báo"
              /></OperationsFilterField>
              <OperationsFilterField label="Kênh gửi"><FormDropdown
                value={inAppChannel}
                onChange={(value) => { setInAppChannel(value); setPage(1); }}
                className="!mt-0 min-w-0"
                triggerClassName="h-11 !min-h-11"
                options={[
                  { value: "", label: "Tất cả kênh" },
                  { value: "InApp", label: "In-app" },
                  { value: "Email", label: "Email" },
                  { value: "Both", label: "Cả hai" },
                ]}
              /></OperationsFilterField>
            </>
          )}

          <OperationsFilterField label="Từ ngày"><input
            type="date"
            value={fromDate}
            max={toDate || undefined}
            onChange={(event) => { setFromDate(event.target.value); setPage(1); }}
            className="h-11 w-full min-w-0 rounded-md border border-ui-border bg-surface-card px-2 text-sm text-text-primary dark:border-ui-border dark:bg-surface-card dark:text-text-primary"
            aria-label="Từ ngày"
          /></OperationsFilterField>
          <OperationsFilterField label="Đến ngày"><input
            type="date"
            value={toDate}
            min={fromDate || undefined}
            onChange={(event) => { setToDate(event.target.value); setPage(1); }}
            className="h-11 w-full min-w-0 rounded-md border border-ui-border bg-surface-card px-2 text-sm text-text-primary dark:border-ui-border dark:bg-surface-card dark:text-text-primary"
            aria-label="Đến ngày"
          /></OperationsFilterField>

          {tab === "in-app" && (
            <OperationsFilterField className="xl:col-span-2" label="Trạng thái đọc"><FormDropdown
              value={readFilter}
              onChange={(value) => { setReadFilter(value); setPage(1); }}
              className="!mt-0 min-w-0"
              triggerClassName="h-11 !min-h-11"
              options={[
                { value: "", label: "Tất cả trạng thái đọc" },
                { value: "false", label: "Chưa đọc" },
                { value: "true", label: "Đã đọc" },
              ]}
            /></OperationsFilterField>
          )}

          <Button type="submit" variant="primary" size="sm" className="h-11 min-w-24 md:col-start-2 md:justify-self-end md:px-6 xl:col-start-6" isLoading={isLoading}>
            <Search className="h-4 w-4" />
            Lọc
          </Button>
        </form>

        {error && <div className="p-4"><Alert variant="error" title="Lỗi">{error}</Alert></div>}

        {isLoading && items.length === 0 ? (
          <div className="flex min-h-56 items-center justify-center"><LoadingSpinner /></div>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-text-muted dark:text-text-muted">Không có bản ghi phù hợp.</p>
        ) : (
          <div className={`overflow-x-auto ${isLoading ? "opacity-60" : ""}`} aria-busy={isLoading}>
            {tab === "email" ? (
              <table className="ops-data-table w-full min-w-[900px] text-left text-sm dark:text-text-secondary">
                <caption className="sr-only">Nhật ký email</caption>
                <thead className="bg-surface-base text-caption font-semibold uppercase tracking-[0.06em] text-text-muted dark:bg-surface-elevated dark:text-text-secondary">
                  <tr>
                    <th className="px-4 py-3">Thời gian</th>
                    <th className="px-4 py-3">Người nhận</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3">Số lần thử</th>
                    <th className="px-4 py-3 text-center">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ui-border dark:divide-[#30283d]">
                  {emailItems.map((item) => (
                    <tr key={item.id} className="hover:bg-brand-50/40 dark:hover:bg-surface-card/[0.04]">
                      <td className="px-4 py-3 align-top"><TableTimestamp value={item.createdAt} /></td>
                      <td className="px-4 py-3 align-top">
                        <p className="font-semibold text-text-primary dark:text-text-primary">{item.recipientName || "—"}</p>
                        <p className="break-all text-xs text-text-muted dark:text-text-muted">{item.recipientEmail}</p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <p className="font-medium text-text-primary dark:text-text-primary">{item.subject}</p>
                        <p className="mt-0.5 text-xs text-text-muted dark:text-text-muted">{emailTypeLabels[item.emailType] ?? item.emailType}</p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-caption font-semibold ${emailStatusTones[item.status] ?? emailStatusTones.Pending}`}>
                          {emailStatusLabels[item.status] ?? item.status}
                        </span>
                        {item.lastError && <p className="mt-1.5 line-clamp-2 max-w-56 text-xs text-rose-600 dark:text-rose-400" title={item.lastError}>{item.lastError}</p>}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 align-top tabular-nums text-text-secondary dark:text-text-secondary">{item.attemptCount}/{item.maxAttempts}</td>
                      <td className="px-4 py-3 align-top text-center">
                        <button type="button" onClick={() => setSelectedEmail(item)} className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-semibold text-brand-700 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-surface-elevated">
                          <Eye className="h-3.5 w-3.5" />
                          Chi tiết
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="ops-data-table w-full min-w-[960px] text-left text-sm dark:text-text-secondary">
                <caption className="sr-only">Nhật ký thông báo in-app</caption>
                <thead className="bg-surface-base text-caption font-semibold uppercase tracking-[0.06em] text-text-muted dark:bg-surface-elevated dark:text-text-secondary">
                  <tr>
                    <th className="px-4 py-3">Thời gian</th>
                    <th className="px-4 py-3">Người nhận</th>
                    <th className="px-4 py-3">Nội dung</th>
                    <th className="px-4 py-3">Loại / kênh</th>
                    <th className="px-4 py-3">Đã đọc</th>
                    <th className="px-4 py-3 text-center">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ui-border dark:divide-[#30283d]">
                  {inAppItems.map((item) => (
                    <tr key={item.id} className="hover:bg-brand-50/40 dark:hover:bg-surface-card/[0.04]">
                      <td className="px-4 py-3 align-top"><TableTimestamp value={item.createdAt} /></td>
                      <td className="px-4 py-3 align-top">
                        <p className="font-semibold text-text-primary dark:text-text-primary">{item.recipientName || "—"}</p>
                        <p className="break-all text-xs text-text-muted dark:text-text-muted">{item.recipientEmail}</p>
                      </td>
                      <td className="max-w-md px-4 py-3 align-top">
                        <p className="line-clamp-1 font-medium text-text-primary dark:text-text-primary">{item.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-text-muted dark:text-text-muted">{item.body}</p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <p className="text-xs font-semibold text-text-secondary dark:text-text-secondary">{item.type}</p>
                        <p className="mt-0.5 text-xs text-text-muted dark:text-text-muted">{item.channel}</p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-caption font-semibold ${item.isRead ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"}`}>
                          {item.isRead ? "Đã đọc" : "Chưa đọc"}
                        </span>
                        {item.readAt && <p className="mt-1 text-xs text-text-muted">lúc {formatDateTime(item.readAt)}</p>}
                      </td>
                      <td className="px-4 py-3 align-top text-center">
                        <button type="button" onClick={() => setSelectedInApp(item)} className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-semibold text-brand-700 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-surface-elevated">
                          <Eye className="h-3.5 w-3.5" />
                          Chi tiết
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} label={`Hiển thị ${visibleCount}/${totalCount.toLocaleString("vi-VN")} bản ghi`} />
      </Card>

      {selectedEmail && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4" onMouseDown={() => setSelectedEmail(null)}>
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-surface-card p-5 shadow-2xl dark:bg-surface-card" onMouseDown={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700 dark:text-brand-300">{emailTypeLabels[selectedEmail.emailType] ?? selectedEmail.emailType}</p>
                <h3 className="mt-1 text-lg font-bold text-text-primary dark:text-white">{selectedEmail.subject}</h3>
                <p className="mt-1 text-xs text-text-muted dark:text-text-muted">{selectedEmail.recipientName || "—"} · {selectedEmail.recipientEmail}</p>
              </div>
              <button type="button" onClick={() => setSelectedEmail(null)} className="text-sm font-semibold text-text-muted hover:text-text-primary dark:text-text-muted dark:hover:text-white">Đóng</button>
            </div>

            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              <div className="rounded-lg bg-surface-base p-3 dark:bg-surface-card/[0.04]">
                <p className="text-xs text-text-muted dark:text-text-muted">Trạng thái</p>
                <p className="mt-1 font-semibold text-text-primary dark:text-text-primary">{emailStatusLabels[selectedEmail.status] ?? selectedEmail.status}</p>
              </div>
              <div className="rounded-lg bg-surface-base p-3 dark:bg-surface-card/[0.04]">
                <p className="text-xs text-text-muted dark:text-text-muted">Số lần thử</p>
                <p className="mt-1 font-semibold tabular-nums text-text-primary dark:text-text-primary">{selectedEmail.attemptCount}/{selectedEmail.maxAttempts}</p>
              </div>
              <div className="rounded-lg bg-surface-base p-3 dark:bg-surface-card/[0.04]">
                <p className="text-xs text-text-muted dark:text-text-muted">Thời gian gửi</p>
                <p className="mt-1 font-semibold text-text-primary dark:text-text-primary">{formatDateTime(selectedEmail.sentAt)}</p>
              </div>
            </div>

            <div className="mt-4">
              <h4 className="text-sm font-bold text-text-primary dark:text-text-primary">Nội dung email</h4>
              {isDetailLoading ? (
                <div className="mt-2 flex min-h-32 items-center justify-center rounded-lg border border-ui-border dark:border-ui-border"><LoadingSpinner /></div>
              ) : emailDetail?.contentPreview ? (
                <pre className="mt-2 max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-ui-border bg-surface-base p-4 font-sans text-sm leading-6 text-text-secondary dark:border-ui-border dark:bg-surface-card/[0.04] dark:text-text-secondary">{emailDetail.contentPreview}</pre>
              ) : (
                <div className="ops-card mt-2 space-y-3 rounded-lg border border-ui-border bg-surface-base p-4 dark:border-ui-border dark:bg-surface-card/[0.04]">
                  <p className="text-sm text-text-secondary dark:text-text-secondary">Nhập mã PIN của bạn để xem nội dung email.</p>
                  <div className="flex flex-wrap items-end gap-2">
                    <OperationsFilterField label="Mã PIN"><input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={pinCode}
                      onChange={(event) => setPinCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="Mã PIN 6 số"
                      className="h-10 w-40 rounded-md border border-ui-border bg-surface-card px-3 text-sm tracking-[0.3em] text-text-primary outline-none focus:border-brand-500 dark:border-ui-border dark:bg-surface-card dark:text-text-primary"
                      aria-label="Mã PIN"
                    /></OperationsFilterField>
                    <Button type="button" variant="primary" size="sm" className="h-10" isLoading={isRevealing} onClick={() => void revealContent()}>
                      Xác nhận
                    </Button>
                  </div>
                  {revealError && <p className="text-sm text-rose-600 dark:text-rose-400">{revealError}</p>}
                </div>
              )}
            </div>

            {emailDetail?.lastError && (
              <div className="mt-4">
                <h4 className="text-sm font-bold text-rose-700 dark:text-rose-400">Lỗi gần nhất</h4>
                <pre className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-rose-200 bg-rose-50 p-3 font-sans text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">{emailDetail.lastError}</pre>
              </div>
            )}
          </div>
        </div>
      )}

      {selectedInApp && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4" onMouseDown={() => setSelectedInApp(null)}>
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-surface-card p-5 shadow-2xl dark:bg-surface-card" onMouseDown={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700 dark:text-brand-300">{selectedInApp.type} · {selectedInApp.channel}</p>
                <h3 className="mt-1 text-lg font-bold text-text-primary dark:text-white">{selectedInApp.title}</h3>
                <p className="mt-1 text-xs text-text-muted dark:text-text-muted">{selectedInApp.recipientName || "—"} · {selectedInApp.recipientEmail} · User #{selectedInApp.userId}</p>
              </div>
              <button type="button" onClick={() => setSelectedInApp(null)} className="text-sm font-semibold text-text-muted hover:text-text-primary dark:text-text-muted dark:hover:text-white">Đóng</button>
            </div>
            <pre className="mt-4 whitespace-pre-wrap break-words rounded-lg bg-surface-base p-4 font-sans text-sm leading-6 text-text-secondary dark:bg-surface-card/[0.04] dark:text-text-secondary">{selectedInApp.body}</pre>
            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              <div className="rounded-lg bg-surface-base p-3 dark:bg-surface-card/[0.04]">
                <p className="text-xs text-text-muted dark:text-text-muted">Thời gian tạo</p>
                <p className="mt-1 font-semibold text-text-primary dark:text-text-primary">{formatDateTime(selectedInApp.createdAt)}</p>
              </div>
              <div className="rounded-lg bg-surface-base p-3 dark:bg-surface-card/[0.04]">
                <p className="text-xs text-text-muted dark:text-text-muted">Thời gian gửi</p>
                <p className="mt-1 font-semibold text-text-primary dark:text-text-primary">{formatDateTime(selectedInApp.sentAt)}</p>
              </div>
              <div className="rounded-lg bg-surface-base p-3 dark:bg-surface-card/[0.04]">
                <p className="text-xs text-text-muted dark:text-text-muted">Trạng thái đọc</p>
                <p className="mt-1 font-semibold text-text-primary dark:text-text-primary">{selectedInApp.isRead ? `Đã đọc lúc ${formatDateTime(selectedInApp.readAt)}` : "Chưa đọc"}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
