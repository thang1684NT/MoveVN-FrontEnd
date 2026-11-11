import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, Landmark, Wallet } from "lucide-react";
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

const financeDetailKinds: FinanceDetailKind[] = ["fees", "held", "payouts", "transactions", "cancellations", "owner-earnings", "refunds"];
const financeTransactionTypes = [
  "TopUp", "BookingEarning", "BookingPayment", "Refund", "Withdrawal", "AutoPayout", "Penalty",
  "DisputeCompensation", "PlatformFeeRevenue", "PlatformFee", "PayoutReversal", "AdminAdjust", "BookingEarningReversal",
];
const money = (value: number) => `${new Intl.NumberFormat(getFormatLocale()).format(value)}đ`;
const linkClass = "rounded-sm font-medium text-text-primary transition-colors hover:text-brand-700 hover:underline hover:underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-text-secondary dark:hover:text-brand-300";
const statusTones: Record<string, string> = {
  Completed: "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300",
  Held: "bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300",
  Refunded: "bg-sky-50 text-sky-700 ring-sky-600/15 dark:bg-sky-500/10 dark:text-sky-300",
  PartiallyForfeited: "bg-orange-50 text-orange-700 ring-orange-600/15 dark:bg-orange-500/10 dark:text-orange-300",
  Forfeited: "bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300",
  None: "bg-surface-subtle text-text-secondary ring-slate-500/10 dark:bg-surface-elevated dark:text-text-secondary",
};

export default function FinanceDetailPanel({ kind, from, to, basePath, onSelect }: {
  kind: FinanceDetailKind; from: string; to: string; basePath: string; onSelect: (kind: FinanceDetailKind) => void;
}) {
  const { t } = useTranslation("finance");
  const [data, setData] = useState<FinanceDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [draftKeyword, setDraftKeyword] = useState("");
  const [keyword, setKeyword] = useState("");
  const [type, setType] = useState("");
  const bookingList = kind === "held" || kind === "cancellations";
  const cancelled = kind === "cancellations";
  useEffect(() => {
    let active = true;
    setLoading(true); setError(null);
    void getFinanceDetails({ kind, from, to, page, pageSize: 20, keyword: keyword || undefined, transactionType: type || undefined })
      .then(result => { if (active) setData(result); })
      .catch(err => { if (active) { setData(null); setError(getApiErrorMessage(err, t("errors.details"))); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [kind, from, to, page, keyword, type, t]);

  const userLink = (id?: number | null, name?: string | null) => id
    ? <Link className={`${linkClass} block truncate`} title={name?.trim() || t("detail.user", { id })} to={`${basePath}/users/${id}`}>{name?.trim() || t("detail.user", { id })}</Link> : "—";

  return (
    <SectionPanel title={t("detail.title")} description={t(`detail.descriptions.${kind}`)} contentClassName="space-y-4">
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
      {loading ? <div className="flex min-h-40 items-center justify-center"><LoadingSpinner /></div> : data && <>
        <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary dark:text-text-secondary">
          <span className="rounded-lg bg-surface-subtle px-3 py-2 font-medium dark:bg-surface-elevated">{t("detail.records", { count: data.totalCount })}</span>
          <span className="rounded-lg bg-brand-50 px-3 py-2 text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">{kind === "transactions" ? t("detail.ledgerTotal") : t("detail.total")}: <strong className="ml-1 tabular-nums">{money(data.totalAmount)}</strong></span>
          {cancelled && <>
            <span className="rounded-lg bg-sky-50 px-3 py-2 text-sky-800 dark:bg-sky-500/10 dark:text-sky-200">{t("detail.customerRefund")}: <strong className="tabular-nums">{money(data.totalRefundAmount)}</strong></span>
            <span className="rounded-lg bg-violet-50 px-3 py-2 text-violet-800 dark:bg-violet-500/10 dark:text-violet-200">{t("detail.platformReceived")}: <strong className="tabular-nums">{money(data.totalPlatformFee)}</strong></span>
            <span className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">{t("detail.ownerReceived")}: <strong className="tabular-nums">{money(data.totalOwnerAmount)}</strong></span>
          </>}
        </div>
        <div className="isolate max-h-[560px] overflow-auto rounded-xl border border-ui-border dark:border-ui-border" tabIndex={0} role="region" aria-label={t("detail.tableAria")}>
          <table className={`w-full table-fixed text-left text-sm dark:text-text-secondary ${cancelled ? "min-w-[1696px]" : bookingList ? "min-w-[1340px]" : "min-w-[1140px]"}`}>
            <caption className="sr-only">{t(`detail.labels.${kind}`)}</caption>
            <colgroup><col className="w-[136px]" /><col className="w-[232px]" /><col className="w-[192px]" />
              {bookingList && <col className="w-[192px]" />}<col className="w-[152px]" /><col className="w-[116px]" />
              {cancelled && <><col className="w-[116px]" /><col className="w-[116px]" /><col className="w-[116px]" /></>}
              <col className="w-[136px]" /><col /></colgroup>
            <thead className="sticky top-0 z-10 border-b border-ui-border bg-surface-base/95 text-caption font-semibold uppercase tracking-[0.06em] text-text-muted backdrop-blur dark:border-ui-border dark:bg-surface-elevated"><tr>
              <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.time")}</th><th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.subject")}</th>
              {bookingList ? <><th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.customer")}</th><th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.owner")}</th></> : <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.recipient")}</th>}
              <th scope="col" className="whitespace-nowrap px-4 py-3.5">{cancelled ? t("detail.cancelSource") : t("detail.typeSource")}</th>
              <th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">{cancelled ? t("detail.depositCollected") : t("detail.amount")}</th>
              {cancelled && <><th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">{t("detail.customerRefund")}</th><th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">{t("detail.platformReceived")}</th><th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">{t("detail.ownerReceived")}</th></>}
              <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t("detail.status")}</th><th scope="col" className="px-4 py-3.5">{t("detail.note")}</th>
            </tr></thead>
            <tbody className="divide-y divide-ui-border dark:divide-ui-border">
              {data.items.length === 0 ? <tr><td colSpan={cancelled ? 11 : bookingList ? 8 : 7} className="py-10 text-center text-text-muted">{t("detail.empty")}</td></tr> : data.items.map(item => <tr key={item.id} className="group transition-colors even:bg-surface-base/40 hover:bg-brand-50/40 dark:even:bg-surface-card/[0.015] dark:hover:bg-surface-card/[0.04]">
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
                <td className="px-4 py-4 align-top leading-5">{cancelled ? t(`detail.sources.${item.source ?? ""}`, { defaultValue: item.source || "—" }) : item.transactionType ? t(`transactionTypes.${item.transactionType}`, { defaultValue: item.transactionType }) : kind === "held" ? t("detail.deposit") : t("detail.bankTransfer")}
                  {!cancelled && item.source && <p className="mt-1 text-xs text-text-muted">{t(`detail.sources.${item.source}`, { defaultValue: item.source })}</p>}
                </td>
                <td className={`whitespace-nowrap px-4 py-4 text-right align-top font-semibold tabular-nums ${item.amount < 0 ? "text-rose-600" : "text-text-primary dark:text-text-primary"}`}>{money(item.amount)}</td>
                {cancelled && <><td className="whitespace-nowrap px-4 py-4 text-right align-top font-medium tabular-nums text-sky-700 dark:text-sky-300">{money(item.refundAmount)}</td><td className="whitespace-nowrap px-4 py-4 text-right align-top font-medium tabular-nums text-violet-700 dark:text-violet-300">{money(item.platformFee)}</td><td className="whitespace-nowrap px-4 py-4 text-right align-top font-medium tabular-nums text-emerald-700 dark:text-emerald-300">{money(item.ownerAmount)}</td></>}
                <td className="px-4 py-4 align-top"><span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-caption font-semibold ring-1 ring-inset ${statusTones[item.status] || statusTones.None}`}><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />{t(`detail.statuses.${item.status}`, { defaultValue: item.status })}</span></td>
                <td className="px-4 py-4 align-top"><TableNote text={item.note} /></td>
              </tr>)}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalPages={Math.max(1, Math.ceil(data.totalCount / 20))} onPageChange={setPage} />
      </>}
    </SectionPanel>
  );
}
