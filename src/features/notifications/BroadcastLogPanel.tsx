import { ChevronLeft, ChevronRight, Eye, History, RefreshCw, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import FormDropdown from "@/components/common/FormDropdown";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import {
  getBroadcastNotificationLogs,
  type BroadcastNotificationLog,
} from "@/features/notifications/broadcastService";
import { getFormatLocale } from "@/i18n/formatLocale";

export default function BroadcastLogPanel({ refreshKey }: { refreshKey: number }) {
  const { t } = useTranslation("admin");
  const [items, setItems] = useState<BroadcastNotificationLog[]>([]);
  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [channel, setChannel] = useState("");
  const [status, setStatus] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<BroadcastNotificationLog | null>(null);

  function translateCode(group: string, code: string) {
    const key = `broadcast.log.${group}.${code}`;
    const value = t(key);
    return value === key ? code : value;
  }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getBroadcastNotificationLogs({
        keyword: keyword || undefined,
        channel: channel || undefined,
        status: status || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        page,
        pageSize: 10,
      });
      setItems(result.items);
      setTotalPages(result.totalPages);
      setTotalCount(result.totalCount);
    } finally {
      setLoading(false);
    }
  }, [channel, fromDate, keyword, page, status, toDate]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  return (
    <section className="mt-10 rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary">
            <History className="h-5 w-5 text-brand-600" />
            {t("broadcast.log.title")}
          </h2>
          <p className="mt-1 text-sm text-text-muted">{t("broadcast.log.count", { value: totalCount })}</p>
        </div>
        <button type="button" onClick={() => void load()} className="inline-flex h-9 items-center gap-2 rounded-md border border-ui-border px-3 text-sm font-semibold text-text-secondary hover:bg-surface-base">
          <RefreshCw className="h-4 w-4" /> {t("broadcast.log.refresh")}
        </button>
      </div>

      <form
        className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-6"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setKeyword(keywordDraft.trim());
        }}
      >
        <div className="relative xl:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input value={keywordDraft} onChange={(event) => setKeywordDraft(event.target.value)} placeholder={t("broadcast.log.searchPlaceholder")} className="h-10 w-full rounded-md border border-ui-border pl-9 pr-3 text-sm outline-none focus:border-brand-400" />
        </div>
        <FormDropdown value={channel} onChange={(value) => { setChannel(value); setPage(1); }} className="!mt-0 min-w-0" triggerClassName="h-10 !min-h-10" options={[{ value: "", label: t("broadcast.log.allChannels") }, { value: "InApp", label: t("broadcast.log.channels.inApp") }, { value: "Email", label: t("broadcast.log.channels.email") }, { value: "Both", label: t("broadcast.log.channels.both") }]} />
        <FormDropdown value={status} onChange={(value) => { setStatus(value); setPage(1); }} className="!mt-0 min-w-0" triggerClassName="h-10 !min-h-10" options={[{ value: "", label: t("broadcast.log.allStatuses") }, { value: "Completed", label: t("broadcast.log.status.Completed") }, { value: "Partial", label: t("broadcast.log.status.Partial") }, { value: "Failed", label: t("broadcast.log.status.Failed") }]} />
        <input type="date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setPage(1); }} className="h-10 min-w-0 rounded-md border border-ui-border px-2 text-sm" aria-label={t("broadcast.log.fromDate")} />
        <input type="date" value={toDate} onChange={(event) => { setToDate(event.target.value); setPage(1); }} className="h-10 min-w-0 rounded-md border border-ui-border px-2 text-sm" aria-label={t("broadcast.log.toDate")} />
      </form>

      {loading ? (
        <div className="flex min-h-48 items-center justify-center"><LoadingSpinner /></div>
      ) : items.length === 0 ? (
        <div className="py-12 text-center text-sm text-text-muted">{t("broadcast.log.empty")}</div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-lg border border-ui-border">
          <table className="w-full table-fixed text-left text-sm">
            <colgroup>
              <col className="w-[19%]" />
              <col className="w-[14%]" />
              <col className="w-[17%]" />
              <col className="w-[9%]" />
              <col className="w-[15%]" />
              <col className="w-[18%]" />
              <col className="w-[8%]" />
            </colgroup>
            <thead className="bg-surface-base text-xs uppercase tracking-wide text-text-muted">
              <tr><th className="px-3 py-3">{t("broadcast.log.notification")}</th><th className="px-3 py-3">{t("broadcast.log.sender")}</th><th className="px-3 py-3">{t("broadcast.log.fromEmail")}</th><th className="px-3 py-3">{t("broadcast.log.channel")}</th><th className="px-3 py-3">{t("broadcast.log.result")}</th><th className="px-3 py-3">{t("broadcast.log.time")}</th><th className="px-3 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-ui-border">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-surface-base/70">
                  <td className="px-3 py-3 align-middle"><p className="truncate font-semibold text-text-primary">{item.title}</p><p className="truncate text-xs text-text-muted">{translateCode("targets", item.targetType)}</p></td>
                  <td className="px-3 py-3 align-middle"><p className="truncate font-medium" title={item.senderName}>{item.senderName}</p><p className="text-xs text-text-muted">ID {item.senderId}</p></td>
                  <td className="px-3 py-3 align-middle"><p className="truncate text-xs font-medium text-text-secondary" title={item.fromEmail ?? undefined}>{item.fromEmail ?? "—"}</p>{item.emailAccountCode ? <p className="truncate text-xs text-text-muted">{item.emailAccountCode}</p> : null}</td>
                  <td className="truncate px-3 py-3 align-middle">{item.channel}</td>
                  <td className="px-3 py-3 align-middle"><p className={item.status === "Completed" ? "font-semibold text-emerald-600" : item.status === "Failed" ? "font-semibold text-red-600" : "font-semibold text-amber-600"}>{translateCode("status", item.status)}</p><p className="truncate text-xs text-text-muted">{item.skippedCount == null ? t("broadcast.log.legacyCounts") : t("broadcast.log.successRatio", { success: item.successCount, total: item.totalTargeted })}</p></td>
                  <td className="whitespace-nowrap px-3 py-3 align-middle text-xs text-text-muted">{new Date(item.timestamp).toLocaleString(getFormatLocale(), { dateStyle: "short", timeStyle: "short" })}</td>
                  <td className="px-2 py-3 text-right align-middle"><button type="button" onClick={() => setSelected(item)} className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-semibold text-brand-700 hover:bg-brand-50"><Eye className="h-3.5 w-3.5 shrink-0" /> {t("broadcast.log.details")}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 ? (
        <div className="mt-4 flex items-center justify-end gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="grid h-9 w-9 place-items-center rounded-md border disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
          <span className="text-sm text-text-muted">{page}/{totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)} className="grid h-9 w-9 place-items-center rounded-md border disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
        </div>
      ) : null}

      {selected ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4" onMouseDown={() => setSelected(null)}>
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-surface-card p-5 shadow-2xl" onMouseDown={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4"><div><h3 className="text-lg font-bold">{selected.title}</h3><p className="mt-1 text-xs text-text-muted">{new Date(selected.timestamp).toLocaleString(getFormatLocale())} · {selected.senderName}</p></div><button type="button" onClick={() => setSelected(null)} className="text-sm font-semibold text-text-muted">{t("ui.close")}</button></div>
            <p className="mt-4 whitespace-pre-wrap rounded-lg bg-surface-base p-4 text-sm text-text-secondary">{selected.body}</p>
            {selected.skippedCount != null && <p className="mt-3 text-sm text-text-secondary">
              {t("broadcast.result.inAppCreated")}: {selected.inAppCreatedCount}
              {" · "}{t("broadcast.result.queuedCount")}: {selected.emailQueuedCount}
              {" · "}{t("broadcast.result.emailSkipped")}: {selected.emailSkippedCount}
              {" · "}{t("broadcast.result.skipped")}: {selected.skippedCount}
            </p>}
            {selected.fromEmail ? (
              <p className="mt-2 text-xs text-text-muted">
                {t("broadcast.log.fromEmail")}: <span className="font-semibold text-text-secondary">{selected.fromEmail}</span>
                {selected.emailAccountCode ? ` (${selected.emailAccountCode})` : ""}
              </p>
            ) : null}
            {selected.skippedCount == null ? <p className="mt-4 text-sm text-text-muted">{t("broadcast.log.legacyCounts")}</p>
              : <div className="mt-4 grid grid-cols-3 gap-3 text-center"><div className="rounded-lg bg-surface-base p-3"><strong>{selected.totalTargeted}</strong><p className="text-xs text-text-muted">{t("broadcast.log.total")}</p></div><div className="rounded-lg bg-emerald-50 p-3 text-emerald-700"><strong>{selected.successCount}</strong><p className="text-xs">{t("broadcast.log.success")}</p></div><div className="rounded-lg bg-red-50 p-3 text-red-700"><strong>{selected.failedCount}</strong><p className="text-xs">{t("broadcast.log.failed")}</p></div></div>}
            {selected.errors.length > 0 ? <div className="mt-4"><h4 className="text-sm font-bold text-red-700">{t("broadcast.log.errorsTitle")}</h4><ul className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-red-100 bg-red-50 p-3 text-xs text-red-700">{selected.errors.map((error, index) => <li key={`${index}-${error}`} className="py-1">{error}</li>)}</ul></div> : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
