import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import useDialogFocus from "@/hooks/useDialogFocus";
import OperationsField from "@/components/operations/OperationsField";
import OperationsHero from "@/components/operations/OperationsHero";
import { useEffect, useState, Fragment } from "react";
import { useTranslation } from "react-i18next";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import {
  getAllWithdrawals,
  getWithdrawalById,
  approveWithdrawal,
  completeWithdrawal,
  rejectWithdrawal
} from "@/features/wallets/services/walletService";
import { getWithdrawalAuditLog, type WithdrawalAuditLogItem } from "@/features/finance/services/financeService";
import type { WithdrawalRequestDto, WithdrawalListRequest } from "@/features/wallets/types";
import Card from "@/components/ui/Card";
import Button from "@/components/common/Button";
import Pagination from "@/components/common/Pagination";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Alert from "@/components/common/Alert";
import StatusBadge from "@/components/dashboard/StatusBadge";
import TableNote from "@/components/common/TableNote";
import TableTimestamp from "@/components/common/TableTimestamp";
import { showToast } from "@/components/common/toastStore";
import { makeVietQRContent } from "@/lib/vietqr";
import { QRCodeSVG } from "qrcode.react";
import {
  CheckCircle,
  XCircle,
  AlertCircle,
  History
} from "lucide-react";

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);
}

// Bản đồ BIN dự phòng khi hồ sơ ngân hàng chưa có BankBin hợp lệ.
function resolveBankBin(bankBin: string | undefined, bankName: string): string {
  const bankBinMap: Record<string, string> = {
    "VCB": "970436", "Vietcombank": "970436",
    "BIDV": "970418",
    "ICB": "970415", "VietinBank": "970415", "CTG": "970415",
    "VBA": "970405", "Agribank": "970405",
    "MB": "970422", "MB Bank": "970422",
    "TCB": "970407", "Techcombank": "970407",
    "ACB": "970416",
    "VPB": "970432", "VPBank": "970432",
    "TPB": "970423", "TPBank": "970423",
    "STB": "970403", "Sacombank": "970403",
    "HDB": "970437", "HDBank": "970437",
    "SHB": "970443",
    "VIB": "970441",
    "LPB": "970449",
    "MSB": "970426",
    "SCB": "970429",
    "OCB": "970448",
    "SSB": "970440", "SeABank": "970440",
    "KLB": "970452", "KienlongBank": "970452",
    "ABB": "970425", "ABBANK": "970425",
    "NAB": "970428",
    "PVCB": "970412",
    "EIB": "970431", "Eximbank": "970431",
    "BVB": "970438",
    "NCB": "970419",
    "VIB Bank": "970441"
  };

  if (bankName) {
    const upperName = bankName.toUpperCase();
    const sortedKeys = Object.keys(bankBinMap).sort((a, b) => b.length - a.length);
    for (const key of sortedKeys) {
      if (upperName.includes(key.toUpperCase())) return bankBinMap[key];
    }
  }

  if (bankBin && /^\d{6}$/.test(bankBin)) return bankBin;

  if (bankBin) {
    const upperBin = bankBin.toUpperCase();
    for (const [key, bin] of Object.entries(bankBinMap)) {
      if (upperBin === key.toUpperCase()) return bin;
    }
  }

  return "";
}

export default function AdminWithdrawalsPage() {
  const { t } = useTranslation("finance");
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedWithdrawalId = Number(searchParams.get("withdrawalId"));
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequestDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [status, setStatus] = useState<string>("");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Actions state
  const [selectedRequest, setSelectedRequest] = useState<WithdrawalRequestDto | null>(null);
  const [actionType, setActionType] = useState<"approve" | "complete" | "reject" | null>(null);
  const actionRef = useDialogFocus(!!selectedRequest && !!actionType, () => { setSelectedRequest(null); setActionType(null); });
  const [note, setNote] = useState("");
  const [externalRef, setExternalRef] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Audit timeline state (who handled each request, from MongoDB)
  const [expandedAuditId, setExpandedAuditId] = useState<number | null>(null);
  const [auditItems, setAuditItems] = useState<Record<number, WithdrawalAuditLogItem[]>>({});
  const [loadingAuditId, setLoadingAuditId] = useState<number | null>(null);

  const toggleAudit = async (request: WithdrawalRequestDto) => {
    if (expandedAuditId === request.id) {
      setExpandedAuditId(null);
      return;
    }
    setExpandedAuditId(request.id);
    if (auditItems[request.id]) return;
    setLoadingAuditId(request.id);
    try {
      const items = await getWithdrawalAuditLog(request.id);
      setAuditItems((prev) => ({ ...prev, [request.id]: items }));
    } catch {
      setAuditItems((prev) => ({ ...prev, [request.id]: [] }));
    } finally {
      setLoadingAuditId(null);
    }
  };

  const fetchWithdrawals = async () => {
    try {
      setLoading(true);
      setError(null);
      if (Number.isSafeInteger(linkedWithdrawalId) && linkedWithdrawalId > 0) {
        const request = await getWithdrawalById(linkedWithdrawalId);
        setWithdrawals([request]);
        setTotalCount(1);
        setExpandedAuditId(request.id);
        setLoadingAuditId(request.id);
        const history = await getWithdrawalAuditLog(request.id).catch(() => []);
        setAuditItems((prev) => ({ ...prev, [request.id]: history }));
        setLoadingAuditId(null);
        return;
      }
      const params: WithdrawalListRequest = {
        page,
        pageSize,
        status: status || undefined
      };
      const res = await getAllWithdrawals(params);
      setWithdrawals(res.items);
      setTotalCount(res.totalCount);
    } catch (err: any) {
      setWithdrawals([]);
      setTotalCount(0);
      console.error("Error loading withdrawals:", err);
      setError(t("withdrawals.loadError"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWithdrawals();
  }, [page, status, linkedWithdrawalId]);

  const handleActionSubmit = async () => {
    if (!selectedRequest || !actionType) return;
    if (actionType === "reject" && !note.trim()) {
      showToast({ type: "error", title: t("withdrawals.error"), message: t("withdrawals.reasonRequired") });
      return;
    }
    if (actionType === "complete" && selectedRequest.isPayoutAutomated === false && !externalRef.trim()) {
      showToast({ type: "error", title: t("withdrawals.error"), message: t("withdrawals.referenceRequired") });
      return;
    }


    try {
      setIsSubmitting(true);
      if (actionType === "approve") {
        await approveWithdrawal(selectedRequest.id, { note });
        showToast({ type: "success", title: t("withdrawals.success"), message: t("withdrawals.approved", { id: selectedRequest.id }) });
      } else if (actionType === "complete") {
        await completeWithdrawal(selectedRequest.id, { note, externalTransactionRef: externalRef.trim() || undefined });
        showToast({ type: "success", title: t("withdrawals.success"), message: t("withdrawals.completed", { id: selectedRequest.id }) });
      } else if (actionType === "reject") {
        await rejectWithdrawal(selectedRequest.id, { reason: note });
        showToast({ type: "success", title: t("withdrawals.success"), message: t("withdrawals.rejected", { id: selectedRequest.id }) });
      }
      setSelectedRequest(null);
      setActionType(null);
      setNote("");
      setExternalRef("");
      await fetchWithdrawals();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || t("withdrawals.actionError");
      showToast({ type: "error", title: t("withdrawals.error"), message: errMsg });
      await fetchWithdrawals();
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "NeedsManualReview":
        return <StatusBadge tone="amber">{t("withdrawals.statuses.NeedsManualReview")}</StatusBadge>;
      case "Pending":
        return <StatusBadge tone="amber">{t("withdrawals.statuses.Pending")}</StatusBadge>;
      case "Approved":
        return <StatusBadge tone="blue">{t("withdrawals.statuses.Approved")}</StatusBadge>;
      case "Completed":
        return <StatusBadge tone="emerald">{t("withdrawals.statuses.Completed")}</StatusBadge>;
      case "Rejected":
        return <StatusBadge tone="rose">{t("withdrawals.statuses.Rejected")}</StatusBadge>;
      default:
        return <StatusBadge>{status}</StatusBadge>;
    }
  };

  const totalPages = Math.ceil(totalCount / pageSize);

  return (
    <div className="space-y-6">
      <OperationsHero>
<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary dark:text-white">{t("withdrawals.title")}</h1>
          <p className="text-text-muted dark:text-text-muted mt-1">{t("withdrawals.description")}</p>
        </div>
        {linkedWithdrawalId > 0 && (
          <Button variant="secondary" onClick={() => {
            setPage(1); setStatus(""); setExpandedAuditId(null);
            setSearchParams((params) => { params.delete("withdrawalId"); return params; }, { replace: true });
          }}>{t("withdrawals.viewAll")}</Button>
        )}
      </div>
      </OperationsHero>

      <OperationsFilterPanel title={t("withdrawals.statusTitle")} action={<span role="status" className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300">{loading ? t("withdrawals.loading") : t("withdrawals.count", { value: totalCount.toLocaleString("vi-VN") })}</span>}>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("withdrawals.filterAria")}>
          {[
            { value: "", label: t("withdrawals.all") },
            { value: "Pending", label: t("withdrawals.statuses.Pending") },
            { value: "Approved", label: t("withdrawals.statuses.Approved") },
            { value: "NeedsManualReview", label: t("withdrawals.statuses.NeedsManualReview") },
            { value: "Completed", label: t("withdrawals.statuses.Completed") },
            { value: "Rejected", label: t("withdrawals.statuses.Rejected") }
          ].map(f => (
            <button
              key={f.value}
              type="button"
              aria-pressed={status === f.value}
              onClick={() => { setStatus(f.value); setPage(1); }}
              className={`inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-xl border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${status === f.value ? 'border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-700 dark:bg-brand-950/50 dark:text-brand-200' : 'border-ui-border bg-surface-card text-text-secondary hover:border-brand-200 hover:bg-brand-50 dark:hover:border-brand-800 dark:hover:bg-brand-950/30'}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </OperationsFilterPanel>

      {error && <Alert variant="error" title={t("withdrawals.error")}>{error}</Alert>}

      {loading ? (
        <LoadingSpinner />
      ) : (
        <Card className="bg-surface-card dark:bg-surface-elevated shadow-sm border-ui-border dark:border-ui-border overflow-hidden !p-0">
          <div className="ops-table-scroll overflow-x-auto">
            <table className="min-w-[1160px] ops-data-table w-full table-fixed text-left border-collapse">
              <caption className="sr-only">{t("withdrawals.caption")}</caption>
              <colgroup><col className="w-[10%]" /><col className="w-[17%]" /><col className="w-[10%]" /><col className="w-[20%]" /><col className="w-[12%]" /><col className="w-[11%]" /><col className="w-[20%]" /></colgroup>
              <thead>
                <tr className="border-b border-ui-border dark:border-ui-border bg-surface-base dark:bg-surface-elevated/20 text-text-muted dark:text-text-muted text-xs font-bold uppercase tracking-wider">
                  <th scope="col" className="p-4 text-center">{t("withdrawals.request")}</th>
                  <th scope="col" className="p-4">{t("withdrawals.requester")}</th>
                  <th scope="col" className="p-4 text-right">{t("withdrawals.amount")}</th>
                  <th scope="col" className="p-4">{t("withdrawals.recipient")}</th>
                  <th scope="col" className="p-4 text-center">{t("withdrawals.status")}</th>
                  <th scope="col" className="p-4 text-center">{t("withdrawals.processingNote")}</th>
                  <th scope="col" className="p-4 text-center">{t("withdrawals.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border dark:divide-ui-border text-text-secondary dark:text-text-secondary text-sm">
                {withdrawals.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-12 text-center text-text-muted">
                      {t("withdrawals.empty")}
                    </td>
                  </tr>
                ) : (
                  withdrawals.map((w) => (
                    <Fragment key={w.id}>
                    <tr className="hover:bg-surface-base/50 dark:hover:bg-surface-elevated/30 transition-colors">
                      <td className="p-4 text-center">
                        <span className="font-bold text-text-primary dark:text-white">#{w.id}</span>
                        <div className="mt-2 text-xs"><TableTimestamp value={w.createdAt} /></div>
                      </td>
                      <td className="p-4">
                        <p className="truncate font-semibold text-text-primary dark:text-white" title={w.userFullName || undefined}>{w.userFullName || t("withdrawals.unnamed")}</p>
                        <p className="mt-1 truncate text-xs text-text-secondary" title={w.userEmail}>{w.userEmail}</p>
                      </td>
                      <td className="p-4 font-bold text-text-primary dark:text-white text-right tabular-nums whitespace-nowrap">
                        {formatCurrency(w.amount)}
                      </td>
                      <td className="p-4 text-xs space-y-1.5">
                        <p className="font-semibold text-text-primary dark:text-text-primary">{w.bankName}</p>
                        <p className="font-mono tracking-wide text-text-primary dark:text-white">{w.bankAccountNumber}</p>
                        <p className="uppercase text-text-secondary">{w.bankAccountHolderName}</p>
                      </td>
                      <td className="p-4 text-center">{getStatusBadge(w.status)}</td>
                      <td className="p-4 text-center text-xs">
                        {w.processedByName ? (
                          <>
                            <p className="truncate font-semibold" title={w.processedByName}>{w.processedByName}</p>
                            {w.processedAt && (
                              <div className="mt-2"><TableTimestamp value={w.processedAt} /></div>
                            )}
                          </>
                        ) : (
                          <span className="text-text-muted">{t("withdrawals.unprocessed")}</span>
                        )}
                        {w.processNote && <div className="mt-3 rounded-lg bg-surface-base p-2 text-left"><TableNote text={w.processNote} /></div>}
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex flex-wrap items-center justify-center gap-2 [&>button]:inline-flex [&>button]:min-h-9 [&>button]:items-center [&>button]:justify-center [&>button]:whitespace-nowrap [&>button]:border [&>button]:border-ui-border [&>button]:font-semibold">
                          <button
                            onClick={() => void toggleAudit(w)}
                            aria-expanded={expandedAuditId === w.id}
                            className="gap-1.5 rounded-xl bg-brand-50 px-3 py-1.5 text-xs text-brand-800 transition-colors hover:bg-brand-100 dark:bg-brand-950/40 dark:text-brand-200 dark:hover:bg-brand-900/40"
                          >
                            <History className="h-3.5 w-3.5" />
                            {expandedAuditId === w.id ? t("withdrawals.hideHistory") : t("withdrawals.history")}
                          </button>
                          {w.status === "Pending" && (
                            <>
                              <button
                                onClick={() => { setSelectedRequest(w); setActionType("approve"); }}
                                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400 transition-colors"
                              >
                                {t("withdrawals.approve")}
                              </button>
                              <button
                                onClick={() => { setSelectedRequest(w); setActionType("reject"); }}
                                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-900/20 dark:text-rose-400 transition-colors"
                              >
                                {t("withdrawals.reject")}
                              </button>
                            </>
                          )}
                          {(w.status === "Approved" || w.status === "NeedsManualReview") && (
                            <>
                              <button
                                onClick={() => { setSelectedRequest(w); setActionType("complete"); setExternalRef(w.externalTransactionRef ?? ""); }}
                                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 transition-colors"
                              >
                                {w.isPayoutAutomated === false ? t("withdrawals.transferred") : t("withdrawals.reconcile")}
                              </button>
                              <button
                                onClick={() => { setSelectedRequest(w); setActionType("reject"); }}
                                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-900/20 dark:text-rose-400 transition-colors"
                              >
                                {w.isPayoutAutomated === false ? t("withdrawals.rejectRefund") : t("withdrawals.refundIfFailed")}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                    {expandedAuditId === w.id && (
                      <tr className="bg-surface-base/70 dark:bg-surface-elevated/20">
                        <td colSpan={7} className="p-4">
                          <p className="text-xs font-bold uppercase tracking-wider text-text-muted dark:text-text-muted mb-2">
                            {t("withdrawals.historyTitle")}
                          </p>
                          {loadingAuditId === w.id ? (
                            <p className="text-xs text-text-muted">{t("withdrawals.loading")}</p>
                          ) : (auditItems[w.id] ?? []).length === 0 ? (
                            <p className="text-xs text-text-muted">{t("withdrawals.noHistory")}</p>
                          ) : (
                            <div className="space-y-2">
                              {(auditItems[w.id] ?? []).map((item, index) => (
                                <div key={`${item.timestamp}-${index}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                                  <span className="font-bold text-text-primary dark:text-white">{item.actorName}</span>
                                  <span className="rounded-full bg-brand-50 px-2 py-0.5 font-semibold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300">
                                    {t(`withdrawals.roles.${item.actorRole || "System"}`, { defaultValue: item.actorRole })}
                                  </span>
                                  <span className="text-text-secondary dark:text-text-secondary">
                                    {t(`withdrawals.auditActions.${item.action}`, { defaultValue: item.action })}
                                    {item.oldStatus && item.newStatus ? ` (${t(`withdrawals.auditStatuses.${item.oldStatus}`, { defaultValue: item.oldStatus })} → ${t(`withdrawals.auditStatuses.${item.newStatus}`, { defaultValue: item.newStatus })})` : ""}
                                  </span>
                                  {item.note && <span className="italic text-text-muted">“{item.note}”</span>}
                                  <span className="ml-auto text-text-muted">{new Date(item.timestamp).toLocaleString("vi-VN")}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </Card>
      )}

      {/* Action modal */}
      {selectedRequest && actionType && typeof document !== "undefined" && createPortal(
        <div ref={actionRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="withdrawal-action-title" className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4">
          <Card className="ops-dialog w-full max-w-md bg-surface-card dark:bg-surface-elevated shadow-xl border-ui-border dark:border-ui-border flex flex-col max-h-[90vh] !p-0 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-ui-border dark:border-ui-border shrink-0">
              <h3 id="withdrawal-action-title" className="text-lg font-bold text-text-primary dark:text-white flex items-center gap-2">
                {actionType === "approve" && <CheckCircle className="w-5 h-5 text-blue-600" />}
                {actionType === "complete" && <CheckCircle className="w-5 h-5 text-emerald-600" />}
                {actionType === "reject" && <XCircle className="w-5 h-5 text-rose-600" />}
                {actionType === "approve" && t("withdrawals.approveTitle")}
                {actionType === "complete" && t("withdrawals.completeTitle")}
                {actionType === "reject" && (selectedRequest.status === "Pending" || selectedRequest.isPayoutAutomated === false ? t("withdrawals.rejectTitle") : t("withdrawals.verifyFailureTitle"))}
              </h3>
              <button type="button" aria-label={t("withdrawals.close")}
                onClick={() => { setSelectedRequest(null); setActionType(null); }} 
                className="text-text-muted hover:text-text-secondary dark:hover:text-text-secondary transition-colors"
              >
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            {/* Modal Body (Scrollable) */}
            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              <div className="ops-card bg-surface-base dark:bg-surface-elevated/40 p-4 rounded-xl border border-ui-border dark:border-ui-border text-sm space-y-1.5">
                <p className="flex justify-between">
                  <span className="text-text-muted dark:text-text-muted">{t("withdrawals.requestId")}:</span>
                  <span className="font-bold text-text-primary dark:text-white">#{selectedRequest.id}</span>
                </p>
                <p className="flex justify-between">
                  <span className="text-text-muted dark:text-text-muted">{t("withdrawals.owner")}:</span>
                  <span className="font-semibold text-text-primary dark:text-white">{selectedRequest.userFullName}</span>
                </p>
                <p className="flex justify-between">
                  <span className="text-text-muted dark:text-text-muted">{t("withdrawals.withdrawalAmount")}:</span>
                  <span className="font-bold text-rose-500">{formatCurrency(selectedRequest.amount)}</span>
                </p>
                <div className="mt-2 pt-2 border-t border-ui-border dark:border-ui-border font-mono text-xs space-y-1">
                  <p className="flex justify-between">
                    <span className="text-text-muted dark:text-text-muted">{t("withdrawals.bank")}:</span>
                    <span className="font-semibold text-text-primary dark:text-text-secondary">{selectedRequest.bankName}</span>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-text-muted dark:text-text-muted">{t("withdrawals.accountNumber")}:</span>
                    <span className="font-bold text-text-primary dark:text-white">{selectedRequest.bankAccountNumber}</span>
                  </p>
                  {selectedRequest.bankBin && (
                    <p className="flex justify-between">
                      <span className="text-text-muted dark:text-text-muted">{t("withdrawals.bin")}:</span>
                      <span className="font-semibold text-text-primary dark:text-text-secondary">{selectedRequest.bankBin}</span>
                    </p>
                  )}
                </div>
              </div>

              {selectedRequest.isPayoutAutomated === false ? (
                <>
                  {actionType === "approve" && (() => {
                    const bin = resolveBankBin(selectedRequest.bankBin, selectedRequest.bankName);
                    const qrValue = bin && selectedRequest.bankAccountNumber
                      ? makeVietQRContent({
                          bankId: bin,
                          accountId: selectedRequest.bankAccountNumber,
                          amount: selectedRequest.amount,
                          description: `Rut tien ${selectedRequest.id}`
                        })
                      : "";
                    return (
                      <div className="space-y-3">
                        <p className="text-sm text-text-secondary dark:text-text-secondary">
                          {t("withdrawals.manualInstructions")}
                        </p>
                        {qrValue ? (
                          <div className="bg-blue-50/50 dark:bg-blue-950/20 p-4 rounded-xl border border-blue-100 dark:border-blue-900/50 text-center space-y-3">
                            <p className="text-xs font-bold text-blue-800 dark:text-blue-300 uppercase tracking-wider">{t("withdrawals.qrTitle")}</p>
                            <div className="ops-card bg-surface-card p-2 rounded-lg inline-block border border-ui-border dark:border-ui-border shadow-sm">
                              <QRCodeSVG value={qrValue} size={180} className="mx-auto rounded" aria-label={t("withdrawals.qrAria", { id: selectedRequest.id })} />
                            </div>
                            <p className="text-caption font-mono text-text-muted dark:text-text-muted">
                              {t("withdrawals.qrDetails", { bin, account: selectedRequest.bankAccountNumber, amount: formatCurrency(selectedRequest.amount) })}
                            </p>
                            <p className="text-xs text-blue-600 dark:text-blue-400">{t("withdrawals.qrHint")}</p>
                          </div>
                        ) : (
                          <div className="bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 text-xs p-3 rounded-lg flex gap-2">
                            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                            <span>{t("withdrawals.qrUnavailable")}</span>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {actionType === "complete" && (
                    <OperationsField className="space-y-1.5">
                      <label className="text-sm font-semibold text-text-secondary dark:text-text-secondary block">
                        {t("withdrawals.bankReference")}
                      </label>
                      <input
                        type="text"
                        placeholder={t("withdrawals.bankReferencePlaceholder")}
                        value={externalRef}
                        onChange={(e) => setExternalRef(e.target.value)}
                        className="w-full rounded-xl border border-ui-border dark:border-ui-border bg-surface-base dark:bg-surface-elevated px-4 py-2.5 text-sm text-text-primary dark:text-white outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 font-mono"
                      />
                    </OperationsField>
                  )}

                  {actionType === "reject" && (
                    <div className="bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 text-xs p-3 rounded-lg flex gap-2">
                      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>{t("withdrawals.manualRejectNote")}</span>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p className="text-sm text-text-secondary dark:text-text-secondary">
                    {t("withdrawals.automatedInstructions")}
                  </p>

                  {actionType === "reject" && selectedRequest.status !== "Pending" && (
                    <div className="bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 text-xs p-3 rounded-lg flex gap-2">
                      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>{t("withdrawals.automatedRejectNote")}</span>
                    </div>
                  )}

                  {actionType === "complete" && (
                    <OperationsField className="space-y-1.5">
                      <label className="text-sm font-semibold text-text-secondary dark:text-text-secondary block">
                        {t("withdrawals.payosReference")}
                      </label>
                      <input
                        type="text"
                        placeholder={t("withdrawals.payosReferencePlaceholder")}
                        value={externalRef}
                        onChange={(e) => setExternalRef(e.target.value)}
                        className="w-full rounded-xl border border-ui-border dark:border-ui-border bg-surface-base dark:bg-surface-elevated px-4 py-2.5 text-sm text-text-primary dark:text-white outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 font-mono"
                      />
                    </OperationsField>
                  )}
                </>
              )}

              <OperationsField className="space-y-1.5">
                <label className="text-sm font-semibold text-text-secondary dark:text-text-secondary block">
                  {actionType === "reject" ? t("withdrawals.rejectReason") : t("withdrawals.note")}
                </label>
                <textarea
                  placeholder={actionType === "reject" ? t("withdrawals.rejectPlaceholder") : t("withdrawals.notePlaceholder")}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full rounded-xl border border-ui-border dark:border-ui-border bg-surface-base dark:bg-surface-elevated px-4 py-2.5 text-sm text-text-primary dark:text-white outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 h-20 resize-none"
                />
              </OperationsField>

              {actionType === "complete" && (
                <div className="bg-blue-50/50 dark:bg-blue-950/20 text-blue-800 dark:text-blue-300 text-xs p-3 rounded-lg flex gap-2">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
                  <span>{t("withdrawals.completeNote")}</span>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-5 border-t border-ui-border dark:border-ui-border flex gap-3 shrink-0">
              <Button
                variant="ghost"
                onClick={() => { setSelectedRequest(null); setActionType(null); }}
                className="flex-1 h-11 rounded-xl text-text-secondary dark:text-text-secondary border border-ui-border dark:border-ui-border font-bold text-sm"
              >
                {t("withdrawals.cancel")}
              </Button>
              <Button
                onClick={handleActionSubmit}
                isLoading={isSubmitting}
                variant={actionType === "reject" ? "danger" : actionType === "complete" ? "success" : "primary"}
                className="flex-1 h-11 rounded-xl text-sm font-bold"
              >
                {t("withdrawals.confirm")}
              </Button>
            </div>
          </Card>
        </div>,
        document.body
      )}
    </div>
  );
}
