import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, Download, Landmark, Wallet } from "lucide-react";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Pagination from "@/components/common/Pagination";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { getApiErrorMessage } from "@/services/apiClient";
import TableTimestamp from "@/components/common/TableTimestamp";
import TableNote from "@/components/common/TableNote";
import { getFormatLocale } from "@/i18n/formatLocale";
import { getFinanceDetails, type FinanceDetails, type FinanceDetailKind } from "../services/financeService";
import { HeldReleaseCountdown } from "./HeldReleaseCountdown";
import { csvDateTime, downloadCsv } from "../csv";

const financeDetailKinds: FinanceDetailKind[] = ["fees", "held", "payouts", "transactions", "cancellations", "surcharges", "owner-earnings", "refunds"];
const financeTransactionTypes = [
  "TopUp", "BookingEarning", "BookingPayment", "Refund", "Withdrawal", "AutoPayout", "Penalty",
  "DisputeCompensation", "PlatformFeeRevenue", "PlatformFee", "PayoutReversal", "AdminAdjust", "BookingEarningReversal",
];
const money = (value: number) => `${new Intl.NumberFormat(getFormatLocale()).format(value)}đ`;
const stamp = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const day = date.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" });
  const time = date.toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return `${day} · ${time}`;
};
const linkClass = "rounded-sm font-medium text-text-primary transition-colors hover:text-brand-700 hover:underline hover:underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-text-secondary dark:hover:text-brand-300";
const statusTones: Record<string, string> = {
  Completed: "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300",
  Held: "bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300",
  Refunded: "bg-sky-50 text-sky-700 ring-sky-600/15 dark:bg-sky-500/10 dark:text-sky-300",
  PartiallyForfeited: "bg-orange-50 text-orange-700 ring-orange-600/15 dark:bg-orange-500/10 dark:text-orange-300",
  Forfeited: "bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300",
  Charged: "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300",
  PaidExternal: "bg-sky-50 text-sky-700 ring-sky-600/15 dark:bg-sky-500/10 dark:text-sky-300",
  ExternalPending: "bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300",
  PendingConfirmation: "bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300",
  Unpaid: "bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300",
  None: "bg-surface-subtle text-text-secondary ring-slate-500/10 dark:bg-surface-elevated dark:text-text-secondary",
};

export default function FinanceDetailPanel({ kind, from, to, basePath, onSelect }: {
  kind: FinanceDetailKind; from: string; to: string; basePath: string; onSelect: (kind: FinanceDetailKind) => void;
}) {
  const { t } = useTranslation("finance");
  const [data, setData] = useState<FinanceDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [draftKeyword, setDraftKeyword] = useState("");
  const [keyword, setKeyword] = useState("");
  const [type, setType] = useState("");
  const bookingList = kind === "held" || kind === "cancellations";
  const cancelled = kind === "cancellations";
  useEffect(() => {
    let active = true;
    setLoading(true); setError(null); setExportError(null);
    void getFinanceDetails({ kind, from, to, page, pageSize: 20, keyword: keyword || undefined, transactionType: type || undefined })
      .then(result => { if (active) setData(result); })
      .catch(err => { if (active) { setData(null); setError(getApiErrorMessage(err, t("errors.details"))); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [kind, from, to, page, keyword, type, t]);

  async function exportCsv() {
    setExporting(true); setExportError(null);
    try {
      const labels = (prefix: string, value?: string | null) => value ? t(`${prefix}.${value}`, { defaultValue: value }) : "";
      const rows: (string | number | null)[][] = [[
        t("detail.exportHeaders.time"), t("detail.exportHeaders.kind"), t("detail.exportHeaders.reference"),
        t("detail.exportHeaders.customer"), t("detail.exportHeaders.owner"), t("detail.exportHeaders.recipient"),
        t("detail.exportHeaders.type"), t("detail.exportHeaders.source"), t("detail.exportHeaders.amount"),
        t("detail.exportHeaders.platformFee"), t("detail.exportHeaders.ownerAmount"), t("detail.exportHeaders.refundAmount"),
        t("detail.exportHeaders.status"), t("detail.exportHeaders.note"),
      ]];
      for (let exportPage = 1; exportPage <= 20; exportPage += 1) {
        const batch = await getFinanceDetails({
          kind, from, to, page: exportPage, pageSize: 100,
          keyword: keyword || undefined, transactionType: type || undefined,
        });
        rows.push(...batch.items.map(item => [
          csvDateTime(item.occurredAt),
          t(`detail.labels.${kind}`),
          item.bookingCode || (item.bookingId ? `Booking #${item.bookingId}` : item.withdrawalId ? `#${item.withdrawalId}` : item.walletId ? `Wallet #${item.walletId}` : `#${item.id}`),
          item.customerName ?? "", item.ownerName ?? "", item.userName ?? "",
          item.transactionType ? labels("transactionTypes", item.transactionType) : kind === "held" ? t("detail.deposit") : kind === "surcharges" ? labels("detail.surchargeTypes", item.source) : t("detail.bankTransfer"),
          labels("detail.sources", item.source),
          item.amount, item.platformFee, item.ownerAmount, item.refundAmount,
          labels("detail.statuses", item.status), item.note ?? "",
        ]));
        if (batch.items.length < 100 || rows.length - 1 >= batch.totalCount) break;
      }
      downloadCsv(`tai-chinh-${kind}-${from}-${to}.csv`, rows);
    } catch (err) {
      setExportError(getApiErrorMessage(err, t("detail.exportError")));
    } finally {
      setExporting(false);
    }
  }

  const userLink = (id?: number | null, name?: string | null) => id
    ? <Link className={`${linkClass} block truncate`} title={name?.trim() || t("detail.user", { id })} to={`${basePath}/users/${id}`}>{name?.trim() || t("detail.user", { id })}</Link> : "—";

  return (
    <SectionPanel title={t("detail.title")} description={t(`detail.descriptions.${kind}`)} contentClassName="space-y-4"
      action={<Button variant="secondary" size="sm" isLoading={exporting} disabled={loading || !data}
        title={t("detail.exportHint")} onClick={() => void exportCsv()}>
        <Download className="h-4 w-4" />{t("detail.export")}
      </Button>}>
      <div className="flex flex-wrap gap-2" aria-label={t("detail.typeAria")}>
        {financeDetailKinds.map(value => (
          <button key={value} type="button" aria-pressed={kind === value} onClick={() => onSelect(value)}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${kind === value ? "bg-brand-600 text-white" : "bg-surface-subtle text-text-secondary dark:bg-surface-elevated dark:text-text-secondary"}`}>
            {t(`detail.labels.${value}`)}
          </button>
        ))}
      </div>
      <form className="flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); setPage(1); setKeyword(draftKeyword.trim()); }}>
        <input aria-label={t("detail.searchAria")} value={draftKeyword} onChange={event => setDraftKeyword(event.target.value)}
          placeholder={t("detail.searchPlaceholder")} className="min-w-64 flex-1 rounded-md border border-ui-border px-3 py-2 text-sm dark:border-ui-border dark:bg-surface-card" />
        {kind === "transactions" && <select aria-label={t("detail.transactionTypeAria")} value={type} onChange={event => { setPage(1); setType(event.target.value); }} className="ops-card rounded-md border border-ui-border px-3 py-2 text-sm dark:bg-surface-card">
          <option value="">{t("detail.allTypes")}</option>
          {financeTransactionTypes.map(value => <option key={value} value={value}>{t(`transactionTypes.${value}`)}</option>)}
        </select>}
        <Button type="submit" variant="secondary">{t("detail.search")}</Button>
      </form>
      {error && <Alert variant="error" title={t("detail.loadErrorTitle")}>{error}</Alert>}
      {exportError && <Alert variant="error" title={t("detail.exportErrorTitle")}>{exportError}</Alert>}
      {loading ? <div className="flex min-h-40 items-center justify-center"><LoadingSpinner /></div> : data && <>
        <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary dark:text-text-secondary">
          <span className="rounded-lg bg-surface-subtle px-3 py-2 font-medium dark:bg-surface-elevated">{t("detail.records", { count: data.totalCount })}</span>
          {kind === "surcharges" ? <>
            <span className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">{t("detail.surchargePaid")}: <strong className="ml-1 tabular-nums">{money(data.totalPaidAmount ?? 0)}</strong></span>
            <span className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">{t("detail.surchargePending")}: <strong className="ml-1 tabular-nums">{money(data.totalPendingAmount ?? 0)}</strong></span>
            <span className="rounded-lg bg-rose-50 px-3 py-2 text-rose-800 dark:bg-rose-500/10 dark:text-rose-200">{t("detail.surchargeOutstanding")}: <strong className="ml-1 tabular-nums">{money(data.totalOutstandingAmount ?? 0)}</strong></span>
          </> : <>
            <span className="rounded-lg bg-brand-50 px-3 py-2 text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">{kind === "transactions" ? t("detail.ledgerTotal") : t("detail.total")}: <strong className="ml-1 tabular-nums">{money(data.totalAmount)}</strong></span>
            {cancelled && <span className="rounded-lg bg-sky-50 px-3 py-2 text-sky-800 dark:bg-sky-500/10 dark:text-sky-200">{t("detail.customerRefund")}: <strong className="tabular-nums">{money(data.totalRefundAmount)}</strong></span>}
            {bookingList && <>
              <span className="rounded-lg bg-violet-50 px-3 py-2 text-violet-800 dark:bg-violet-500/10 dark:text-violet-200">{kind === "held" ? t("detail.plannedPlatformFee") : t("detail.platformReceived")}: <strong className="tabular-nums">{money(data.totalPlatformFee)}</strong></span>
              <span className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">{kind === "held" ? t("detail.plannedOwnerAmount") : t("detail.ownerReceived")}: <strong className="tabular-nums">{money(data.totalOwnerAmount)}</strong></span>
            </>}
          </>}
        </div>
        <div className="isolate overflow-x-auto rounded-xl border border-ui-border dark:border-ui-border" tabIndex={0} role="region" aria-label={t("detail.tableAria")}>
          {kind === "held" ? (
            <table className="w-full table-fixed min-w-[940px] text-left text-sm dark:text-text-secondary">
              <caption className="sr-only">{t(`detail.labels.${kind}`)}</caption>
              <colgroup>
                <col className="w-[188px]" /><col className="w-[224px]" /><col className="w-[112px]" />
                <col className="w-[108px]" /><col className="w-[108px]" /><col />
              </colgroup>
              <thead className="border-b border-ui-border bg-surface-base/95 text-caption font-semibold uppercase tracking-[0.06em] text-text-muted dark:border-ui-border dark:bg-surface-elevated"><tr>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.subject")}</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.parties")}</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">{t("detail.depositCollected")}</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">{t("detail.plannedPlatformFee")}</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">{t("detail.plannedOwnerAmount")}</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.releaseDue")}</th>
              </tr></thead>
              <tbody className="divide-y divide-ui-border dark:divide-ui-border">
                {data.items.length === 0 ? <tr><td colSpan={6} className="py-10 text-center text-text-muted">{t("detail.empty")}</td></tr> : data.items.map(item => {
                  const days = Math.max(0, Math.floor((Date.now() - new Date(item.occurredAt).getTime()) / 86_400_000));
                  const ageTone = days > 30 ? "text-rose-600 dark:text-rose-300" : days > 14 ? "text-orange-600 dark:text-orange-300" : "text-emerald-600 dark:text-emerald-300";
                  return <tr key={item.id} className="group transition-colors even:bg-surface-base/40 hover:bg-brand-50/40 dark:even:bg-surface-card/[0.015] dark:hover:bg-surface-card/[0.04]">
                    <td className="px-4 py-3 align-top">
                      <div className="flex items-start gap-2">
                        <CalendarDays aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 items-center gap-1">
                            <Link className={`${linkClass} truncate`} title={item.bookingCode || `Booking #${item.bookingId}`} to={`${basePath}/bookings/${item.bookingId}`}>{item.bookingCode || `Booking #${item.bookingId}`}</Link>
                            <ArrowUpRight aria-hidden="true" className="h-3 w-3 shrink-0 text-slate-300 transition-colors group-hover:text-brand-500" />
                          </div>
                          <p className="mt-0.5 truncate text-caption text-text-muted" title={stamp(item.occurredAt)}>{stamp(item.occurredAt)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="space-y-1">
                        <div className="grid grid-cols-[52px_1fr] items-baseline gap-2">
                          <span className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide text-text-muted">{t("detail.partyCustomer")}</span>
                          <div className="min-w-0">{userLink(item.customerId, item.customerName)}</div>
                        </div>
                        <div className="grid grid-cols-[52px_1fr] items-baseline gap-2">
                          <span className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide text-text-muted">{t("detail.partyOwner")}</span>
                          <div className="min-w-0">{userLink(item.ownerId, item.ownerName)}</div>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right align-top">
                      <span className="block font-semibold tabular-nums text-text-primary dark:text-text-primary">{money(item.amount)}</span>
                      <span className={`block text-caption font-medium ${ageTone}`}>{t("escrowTab.heldDays", { count: days })}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right align-top font-medium tabular-nums text-violet-700 dark:text-violet-300">{money(item.platformFee)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right align-top font-medium tabular-nums text-emerald-700 dark:text-emerald-300">{money(item.ownerAmount)}</td>
                    <td className="px-4 py-3 align-top"><HeldReleaseCountdown info={{ status: item.bookingStatus, endDate: item.bookingEndDate, holdBaseAt: item.escrowHoldBaseAt, hasCheckOutReport: item.hasCheckOutReport }} /></td>
                  </tr>;
                })}
              </tbody>
            </table>
          ) : kind === "surcharges" ? (
            <table className="w-full table-fixed min-w-[860px] text-left text-sm dark:text-text-secondary">
              <caption className="sr-only">{t(`detail.labels.${kind}`)}</caption>
              <colgroup>
                <col className="w-[188px]" /><col className="w-[216px]" /><col className="w-[152px]" />
                <col className="w-[112px]" /><col className="w-[150px]" />
              </colgroup>
              <thead className="border-b border-ui-border bg-surface-base/95 text-caption font-semibold uppercase tracking-[0.06em] text-text-muted dark:border-ui-border dark:bg-surface-elevated"><tr>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.subject")}</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.parties")}</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.surchargeType")}</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">{t("detail.amount")}</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.status")}</th>
              </tr></thead>
              <tbody className="divide-y divide-ui-border dark:divide-ui-border">
                {data.items.length === 0 ? <tr><td colSpan={5} className="py-10 text-center text-text-muted">{t("detail.empty")}</td></tr> : data.items.map(item => <tr key={item.id} className="group transition-colors even:bg-surface-base/40 hover:bg-brand-50/40 dark:even:bg-surface-card/[0.015] dark:hover:bg-surface-card/[0.04]">
                  <td className="px-4 py-3 align-top">
                    <div className="flex items-start gap-2">
                      <CalendarDays aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-1">
                          <Link className={`${linkClass} truncate`} title={item.bookingCode || `Booking #${item.bookingId}`} to={`${basePath}/bookings/${item.bookingId}`}>{item.bookingCode || `Booking #${item.bookingId}`}</Link>
                          <ArrowUpRight aria-hidden="true" className="h-3 w-3 shrink-0 text-slate-300 transition-colors group-hover:text-brand-500" />
                        </div>
                        <p className="mt-0.5 truncate text-caption text-text-muted" title={stamp(item.occurredAt)}>{stamp(item.occurredAt)}</p>
                        {item.note && <p className="mt-0.5 truncate text-caption text-text-secondary" title={item.note}>{item.note}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 align-top">
                    <div className="space-y-1">
                      <div className="grid grid-cols-[52px_1fr] items-baseline gap-2">
                        <span className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide text-text-muted">{t("detail.partyCustomer")}</span>
                        <div className="min-w-0">{userLink(item.customerId, item.customerName)}</div>
                      </div>
                      <div className="grid grid-cols-[52px_1fr] items-baseline gap-2">
                        <span className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide text-text-muted">{t("detail.partyOwner")}</span>
                        <div className="min-w-0">{userLink(item.ownerId, item.ownerName)}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 align-top leading-5">{t(`detail.surchargeTypes.${item.source ?? ""}`, { defaultValue: item.source || "—" })}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right align-top font-semibold tabular-nums text-text-primary dark:text-text-primary">{money(item.amount)}</td>
                  <td className="px-4 py-3 align-top"><span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-caption font-semibold ring-1 ring-inset ${statusTones[item.status] || statusTones.None}`}><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />{t(`detail.statuses.${item.status}`, { defaultValue: item.status })}</span></td>
                </tr>)}
              </tbody>
            </table>
          ) : (
            <table className={`w-full table-fixed text-left text-sm dark:text-text-secondary ${cancelled ? "min-w-[1812px]" : bookingList ? "min-w-[1340px]" : "min-w-[1140px]"}`}>
              <caption className="sr-only">{t(`detail.labels.${kind}`)}</caption>
              <colgroup><col className="w-[136px]" /><col className="w-[232px]" /><col className="w-[192px]" />
                {bookingList && <col className="w-[192px]" />}<col className="w-[152px]" /><col className="w-[116px]" />
                {cancelled && <col className="w-[116px]" />}
                {bookingList && <><col className="w-[116px]" /><col className="w-[116px]" /></>}
                <col className="w-[136px]" /><col /></colgroup>
              <thead className="border-b border-ui-border bg-surface-base/95 text-caption font-semibold uppercase tracking-[0.06em] text-text-muted dark:border-ui-border dark:bg-surface-elevated"><tr>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.time")}</th><th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.subject")}</th>
                {bookingList ? <><th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.customer")}</th><th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.owner")}</th></> : <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.recipient")}</th>}
                <th scope="col" className="whitespace-nowrap px-4 py-3.5">{cancelled ? t("detail.cancelSource") : t("detail.typeSource")}</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">{bookingList ? t("detail.depositCollected") : t("detail.amount")}</th>
                {cancelled && <th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">{t("detail.customerRefund")}</th>}
                {bookingList && <><th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">{t("detail.platformReceived")}</th><th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">{t("detail.ownerReceived")}</th></>}
                <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.status")}</th><th scope="col" className="px-4 py-3.5">{t("detail.note")}</th>
              </tr></thead>
              <tbody className="divide-y divide-ui-border dark:divide-ui-border">
                {data.items.length === 0 ? <tr><td colSpan={bookingList ? 11 : 7} className="py-10 text-center text-text-muted">{t("detail.empty")}</td></tr> : data.items.map(item => <tr key={item.id} className="group transition-colors even:bg-surface-base/40 hover:bg-brand-50/40 dark:even:bg-surface-card/[0.015] dark:hover:bg-surface-card/[0.04]">
                  <td className="px-4 py-4 align-top"><TableTimestamp value={item.occurredAt} /></td>
                  <td className="px-4 py-4 align-top">
                    <div className="flex items-start gap-2">
                      {item.bookingId ? <CalendarDays aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                        : item.withdrawalId ? <Landmark aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                          : <Wallet aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />}
                      <div className="min-w-0">
                        {item.bookingId ? <Link className={`${linkClass} block truncate`} title={item.bookingCode || `Booking #${item.bookingId}`} to={`${basePath}/bookings/${item.bookingId}`}>{item.bookingCode || `Booking #${item.bookingId}`}</Link>
                          : item.withdrawalId ? <Link className={linkClass} to={`${basePath}/withdrawals?withdrawalId=${item.withdrawalId}`}>{t("detail.withdrawal", { id: item.withdrawalId })}</Link>
                            : item.userId && item.walletId ? <Link className={linkClass} to={`${basePath}/wallets?userId=${item.userId}`}>{t("detail.wallet", { id: item.walletId })}</Link> : t("detail.transaction", { id: item.id })}
                        {!bookingList && <p className="mt-1 text-caption tabular-nums text-text-muted">{t("detail.transaction", { id: item.id })}</p>}
                      </div>
                      {(item.bookingId || item.withdrawalId || (item.userId && item.walletId)) && <ArrowUpRight aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300 transition-colors group-hover:text-brand-500" />}
                    </div>
                  </td>
                  {bookingList ? <><td className="px-4 py-4 align-top">{userLink(item.customerId, item.customerName)}</td><td className="px-4 py-4 align-top">{userLink(item.ownerId, item.ownerName)}</td></> : <td className="px-4 py-4 align-top">{userLink(item.userId, item.userName)}</td>}
                  <td className="px-4 py-4 align-top leading-5">{cancelled ? t(`detail.sources.${item.source ?? ""}`, { defaultValue: item.source || "—" }) : item.transactionType ? t(`transactionTypes.${item.transactionType}`, { defaultValue: item.transactionType }) : t("detail.bankTransfer")}
                    {!cancelled && item.source && <p className="mt-1 text-xs text-text-muted">{t(`detail.sources.${item.source}`, { defaultValue: item.source })}</p>}
                  </td>
                  <td className={`whitespace-nowrap px-4 py-4 text-right align-top font-semibold tabular-nums ${item.amount < 0 ? "text-rose-600" : "text-text-primary dark:text-text-primary"}`}>{money(item.amount)}</td>
                  {cancelled && <td className="whitespace-nowrap px-4 py-4 text-right align-top font-medium tabular-nums text-sky-700 dark:text-sky-300">{money(item.refundAmount)}</td>}
                  {bookingList && <><td className="whitespace-nowrap px-4 py-4 text-right align-top font-medium tabular-nums text-violet-700 dark:text-violet-300">{money(item.platformFee)}</td><td className="whitespace-nowrap px-4 py-4 text-right align-top font-medium tabular-nums text-emerald-700 dark:text-emerald-300">{money(item.ownerAmount)}</td></>}
                  <td className="px-4 py-4 align-top"><span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-caption font-semibold ring-1 ring-inset ${statusTones[item.status] || statusTones.None}`}><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />{t(`detail.statuses.${item.status}`, { defaultValue: item.status })}</span></td>
                  <td className="px-4 py-4 align-top"><TableNote text={item.note} /></td>
                </tr>)}
              </tbody>
            </table>
          )}
        </div>
        <Pagination page={page} totalPages={Math.max(1, Math.ceil(data.totalCount / 20))} onPageChange={setPage} />
      </>}
    </SectionPanel>
  );
}
