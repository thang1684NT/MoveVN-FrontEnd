import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import useDialogFocus from "@/hooks/useDialogFocus";
import OperationsField from "@/components/operations/OperationsField";
import OperationsHero from "@/components/operations/OperationsHero";
import { useEffect, useRef, useState, Fragment } from "react";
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
import { getWithdrawalAuditLog, getFinanceOverview, type WithdrawalAuditLogItem } from "@/features/finance/services/financeService";
import { financePeriodRange, vietnamToday } from "@/features/finance/financePeriod";
import type { WithdrawalRequestDto, WithdrawalListRequest } from "@/features/wallets/types";
import Card from "@/components/ui/Card";
import Button from "@/components/common/Button";
import Pagination from "@/components/common/Pagination";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Alert from "@/components/common/Alert";
import UserAvatar from "@/components/common/UserAvatar";
import StatusBadge from "@/components/dashboard/StatusBadge";
import TableNote from "@/components/common/TableNote";
import TableTimestamp from "@/components/common/TableTimestamp";
import { showToast } from "@/components/common/toastStore";
import { makeVietQRContent } from "@/lib/vietqr";
import { QRCodeSVG } from "qrcode.react";
import { downloadCsv, csvDateTime } from "@/features/finance/csv";
import {
  AlertTriangle,
  CheckCircle,
  Clock3,
  XCircle,
  AlertCircle,
  History,
  Copy,
  Download,
  Landmark,
  QrCode,
  ShieldAlert,
  Wallet,
  Zap
} from "lucide-react";

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);
}

type WithdrawalStats = {
  pendingCount: number;
  pendingAmount: number;
  pendingPartial: boolean;
  approvedCount: number;
  approvedAmount: number;
  approvedPartial: boolean;
  manualCount: number;
  paidThisMonth: number;
  urgentCount: number;
  oldestPendingHours: number | null;
  counts: Record<string, number>;
};

function ageHours(createdAt: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 3600000));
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
  const [exporting, setExporting] = useState(false);
  const [stats, setStats] = useState<WithdrawalStats | null>(null);
  const [statsVersion, setStatsVersion] = useState(0);
  const qrBoxRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    if (linkedWithdrawalId > 0) {
      setStats(null);
      return;
    }
    let active = true;
    void Promise.all([
      getAllWithdrawals({ page: 1, pageSize: 100, status: "Pending" }),
      getAllWithdrawals({ page: 1, pageSize: 100, status: "Approved" }),
      getFinanceOverview(financePeriodRange("month", vietnamToday())).catch(() => null),
      getAllWithdrawals({ page: 1, pageSize: 1, status: "NeedsManualReview" }),
      getAllWithdrawals({ page: 1, pageSize: 1, status: "Completed" }),
      getAllWithdrawals({ page: 1, pageSize: 1, status: "Rejected" }),
      getAllWithdrawals({ page: 1, pageSize: 1 }),
    ]).then(([pending, approved, overview, manual, completed, rejected, all]) => {
      if (!active) return;
      const pendingHours = pending.items.map((request) => ageHours(request.createdAt));
      setStats({
        pendingCount: pending.totalCount,
        pendingAmount: pending.items.reduce((sum, request) => sum + request.amount, 0),
        pendingPartial: pending.totalCount > pending.items.length,
        approvedCount: approved.totalCount,
        approvedAmount: approved.items.reduce((sum, request) => sum + request.amount, 0),
        approvedPartial: approved.totalCount > approved.items.length,
        manualCount: manual.totalCount,
        paidThisMonth: overview?.paidOutAmount ?? 0,
        urgentCount: pendingHours.filter((hours) => hours >= 24).length,
        oldestPendingHours: pendingHours.length ? Math.max(...pendingHours) : null,
        counts: {
          "": all.totalCount,
          Pending: pending.totalCount,
          Approved: approved.totalCount,
          NeedsManualReview: manual.totalCount,
          Completed: completed.totalCount,
          Rejected: rejected.totalCount,
        },
      });
    }).catch(() => { if (active) setStats(null); });
    return () => { active = false; };
  }, [linkedWithdrawalId, statsVersion]);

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
      setStatsVersion(value => value + 1);
    } catch (err: any) {
      const errMsg = err.response?.data?.message || t("withdrawals.actionError");
      showToast({ type: "error", title: t("withdrawals.error"), message: errMsg });
      await fetchWithdrawals();
    } finally {
      setIsSubmitting(false);
    }
  };

  const channelLabel = (request: WithdrawalRequestDto) =>
    request.isPayoutAutomated === false ? t("withdrawals.channelManual")
      : request.isPayoutAutomated === true ? t("withdrawals.channelAutomated")
        : t("withdrawals.channelUnknown");

  async function exportWithdrawals() {
    setExporting(true);
    try {
      let items: WithdrawalRequestDto[] = [];
      if (linkedWithdrawalId > 0) {
        items = withdrawals;
      } else {
        for (let exportPage = 1; exportPage <= 10; exportPage += 1) {
          const res = await getAllWithdrawals({ page: exportPage, pageSize: 100, status: status || undefined });
          items = items.concat(res.items);
          if (res.items.length < 100 || items.length >= res.totalCount) break;
        }
      }
      const rows: (string | number | null)[][] = [[
        t("withdrawals.exportHeaders.request"), t("withdrawals.exportHeaders.requester"), t("withdrawals.exportHeaders.email"),
        t("withdrawals.exportHeaders.amount"), t("withdrawals.exportHeaders.bank"), t("withdrawals.exportHeaders.accountNumber"),
        t("withdrawals.exportHeaders.accountHolder"), t("withdrawals.exportHeaders.channel"), t("withdrawals.exportHeaders.status"),
        t("withdrawals.exportHeaders.externalRef"), t("withdrawals.exportHeaders.processedBy"), t("withdrawals.exportHeaders.processedAt"),
        t("withdrawals.exportHeaders.note"), t("withdrawals.exportHeaders.createdAt"),
      ]];
      rows.push(...items.map(w => [
        w.id, w.userFullName ?? "", w.userEmail ?? "", w.amount, w.bankName, w.bankAccountNumber,
        w.bankAccountHolderName, channelLabel(w), t(`withdrawals.statuses.${w.status}`, { defaultValue: w.status }),
        w.externalTransactionRef ?? "", w.processedByName ?? "", csvDateTime(w.processedAt),
        w.processNote ?? "", csvDateTime(w.createdAt),
      ]));
      downloadCsv(`rut-tien-${status || "tat-ca"}-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    } catch {
      showToast({ type: "error", title: t("withdrawals.error"), message: t("withdrawals.exportError") });
    } finally {
      setExporting(false);
    }
  }

  async function copyAccount(account: string) {
    try {
      await navigator.clipboard.writeText(account);
      showToast({ type: "success", title: t("withdrawals.success"), message: t("withdrawals.copiedAccount") });
    } catch {
      showToast({ type: "error", title: t("withdrawals.error"), message: t("withdrawals.copyAccountFailed") });
    }
  }

  async function copyTransferInfo() {
    if (!selectedRequest) return;
    const text = t("withdrawals.transferInfoTemplate", {
      bank: selectedRequest.bankName,
      account: selectedRequest.bankAccountNumber,
      holder: selectedRequest.bankAccountHolderName,
      amount: formatCurrency(selectedRequest.amount),
      description: `Rut tien ${selectedRequest.id}`,
    });
    try {
      await navigator.clipboard.writeText(text);
      showToast({ type: "success", title: t("withdrawals.success"), message: t("withdrawals.copiedInfo") });
    } catch {
      showToast({ type: "error", title: t("withdrawals.error"), message: t("withdrawals.copyFailed") });
    }
  }

  function downloadQr() {
    const svg = qrBoxRef.current?.querySelector("svg");
    if (!svg || !selectedRequest) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `qr-rut-tien-${selectedRequest.id}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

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
    <div className="reports-compact space-y-5 text-text-primary">
      <OperationsHero>
<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary dark:text-white">{t("withdrawals.title")}</h1>
          <p className="text-text-muted dark:text-text-muted mt-1">{t("withdrawals.description")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {linkedWithdrawalId > 0 && (
            <Button variant="secondary" onClick={() => {
              setPage(1); setStatus(""); setExpandedAuditId(null);
              setSearchParams((params) => { params.delete("withdrawalId"); return params; }, { replace: true });
            }}>{t("withdrawals.viewAll")}</Button>
          )}
          <Button variant="secondary" isLoading={exporting} disabled={loading} title={t("withdrawals.exportHint")} onClick={() => void exportWithdrawals()}>
            <Download className="h-4 w-4" />{t("withdrawals.exportCsv")}
          </Button>
        </div>
      </div>
      <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-text-muted dark:text-text-secondary">
        <QrCode className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {t("withdrawals.manualFlowNote")}
      </p>
      </OperationsHero>

      {stats && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              key: "pending",
              label: t("withdrawals.kpi.pending"),
              value: `${stats.pendingPartial ? "≥ " : ""}${formatCurrency(stats.pendingAmount)}`,
              meta: t("withdrawals.kpi.requestCount", { count: stats.pendingCount }),
              note: stats.oldestPendingHours != null ? t("withdrawals.kpi.oldestPending", { hours: stats.oldestPendingHours }) : null,
              badge: stats.urgentCount > 0 ? t("withdrawals.kpi.urgentBadge", { count: stats.urgentCount }) : null,
              icon: Clock3,
              tone: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
              accent: "text-amber-700 dark:text-amber-300",
            },
            {
              key: "approved",
              label: t("withdrawals.kpi.approved"),
              value: `${stats.approvedPartial ? "≥ " : ""}${formatCurrency(stats.approvedAmount)}`,
              meta: t("withdrawals.kpi.requestCount", { count: stats.approvedCount }),
              note: null,
              badge: null,
              icon: Landmark,
              tone: "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300",
              accent: "text-sky-700 dark:text-sky-300",
            },
            {
              key: "manual",
              label: t("withdrawals.kpi.manual"),
              value: stats.manualCount.toLocaleString("vi-VN"),
              meta: t("withdrawals.kpi.manualMeta"),
              note: null,
              badge: null,
              icon: ShieldAlert,
              tone: "bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300",
              accent: "text-violet-700 dark:text-violet-300",
            },
            {
              key: "paid",
              label: t("withdrawals.kpi.paidMonth"),
              value: formatCurrency(stats.paidThisMonth),
              meta: t("withdrawals.kpi.paidMonthMeta"),
              note: null,
              badge: null,
              icon: Wallet,
              tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
              accent: "text-emerald-700 dark:text-emerald-300",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.key} className="rounded-xl border border-ui-border bg-surface-card p-3.5 shadow-xs dark:bg-surface-elevated">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-text-secondary">{card.label}</p>
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${card.tone}`}><Icon className="h-3.5 w-3.5" /></span>
                </div>
                <p className={`mt-2 text-lg font-bold tabular-nums ${card.accent}`}>{card.value}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <p className="text-[11px] text-text-muted">{card.meta}</p>
                  {card.note && <span className="text-[10px] text-text-muted">· {card.note}</span>}
                  {card.badge && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-inset ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300">
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />{card.badge}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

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
              className={`inline-flex min-h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${status === f.value ? 'border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-700 dark:bg-brand-950/50 dark:text-brand-200' : 'border-ui-border bg-surface-card text-text-secondary hover:border-brand-200 hover:bg-brand-50 dark:hover:border-brand-800 dark:hover:bg-brand-950/30'}`}
            >
              {f.label}
              {stats?.counts[f.value] != null && (
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${status === f.value ? "bg-brand-600 text-white" : "bg-surface-subtle text-text-muted dark:bg-surface-base"}`}>
                  {stats.counts[f.value].toLocaleString("vi-VN")}
                </span>
              )}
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
                  <th scope="col" className="px-3 py-2.5 text-center">{t("withdrawals.request")}</th>
                  <th scope="col" className="px-3 py-2.5">{t("withdrawals.requester")}</th>
                  <th scope="col" className="px-3 py-2.5 text-right">{t("withdrawals.amount")}</th>
                  <th scope="col" className="px-3 py-2.5">{t("withdrawals.recipient")}</th>
                  <th scope="col" className="px-3 py-2.5 text-center">{t("withdrawals.status")}</th>
                  <th scope="col" className="px-3 py-2.5 text-center">{t("withdrawals.processingNote")}</th>
                  <th scope="col" className="px-3 py-2.5 text-center">{t("withdrawals.actions")}</th>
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
                  withdrawals.map((w) => {
                    const age = ageHours(w.createdAt);
                    const needsAttention = (w.status === "Pending" || w.status === "Approved" || w.status === "NeedsManualReview") && age >= 24;
                    return (
                    <Fragment key={w.id}>
                    <tr className="transition-colors hover:bg-surface-base/50 dark:hover:bg-surface-elevated/30">
                      <td className={`border-l-2 px-3 py-2.5 text-center ${needsAttention ? "border-rose-400 dark:border-rose-500" : w.status === "Pending" || w.status === "NeedsManualReview" ? "border-amber-400 dark:border-amber-500" : "border-transparent"}`}>
                        <span className="font-bold text-text-primary dark:text-white">#{w.id}</span>
                        <div className="mt-2 text-xs"><TableTimestamp value={w.createdAt} /></div>
                        {w.isPayoutAutomated !== undefined && (
                          <span className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${w.isPayoutAutomated === false ? "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300" : "bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-300"}`}>
                            {w.isPayoutAutomated === false ? <QrCode className="h-3 w-3" aria-hidden="true" /> : <Zap className="h-3 w-3" aria-hidden="true" />}
                            {channelLabel(w)}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <UserAvatar fullName={w.userFullName} className="h-7 w-7 text-[11px]" alt="" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-text-primary dark:text-white" title={w.userFullName || undefined}>{w.userFullName || t("withdrawals.unnamed")}</p>
                            <p className="mt-0.5 truncate text-[11px] text-text-secondary" title={w.userEmail}>{w.userEmail}</p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-bold tabular-nums text-text-primary dark:text-white">
                        {formatCurrency(w.amount)}
                      </td>
                      <td className="px-3 py-2.5 text-xs">
                        <p className="flex items-center gap-1 font-semibold text-text-primary dark:text-text-primary">
                          <Landmark className="h-3 w-3 shrink-0 text-text-muted" aria-hidden="true" />
                          {w.bankName}
                        </p>
                        <div className="mt-1 flex items-center gap-1">
                          <span className="font-mono tracking-wide text-text-primary dark:text-white">{w.bankAccountNumber}</span>
                          <button
                            type="button"
                            onClick={() => void copyAccount(w.bankAccountNumber)}
                            title={t("withdrawals.copyAccount")}
                            aria-label={t("withdrawals.copyAccount")}
                            className="rounded p-0.5 text-text-muted transition-colors hover:bg-surface-subtle hover:text-brand-700 dark:hover:bg-surface-base dark:hover:text-brand-300"
                          >
                            <Copy className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                        <p className="mt-1 uppercase text-text-secondary">{w.bankAccountHolderName}</p>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {getStatusBadge(w.status)}
                        {["Pending", "Approved", "NeedsManualReview"].includes(w.status) && (
                          <div className="mt-2">
                            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${age >= 24 ? "bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300" : "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300"}`}>
                              {age >= 24 ? <AlertTriangle className="h-3 w-3" aria-hidden="true" /> : <Clock3 className="h-3 w-3" aria-hidden="true" />}
                              {t("withdrawals.ageHours", { hours: age })}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center text-xs">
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
                      <td className="px-3 py-2.5 text-center">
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
                        <td colSpan={7} className="px-3 py-8">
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
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </Card>
      )}

      {!loading && (
        <p className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs leading-5 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/20 dark:text-sky-200">
          <History className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t("withdrawals.auditNote")}
        </p>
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
                <p className="flex justify-between">
                  <span className="text-text-muted dark:text-text-muted">{t("withdrawals.channel")}:</span>
                  <span className="font-semibold text-text-primary dark:text-white">{channelLabel(selectedRequest)}</span>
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
                            <div ref={qrBoxRef} className="hidden" aria-hidden="true">
                              <QRCodeSVG value={qrValue} size={512} />
                            </div>
                            <div className="flex flex-wrap justify-center gap-2">
                              <Button type="button" variant="secondary" size="sm" onClick={() => void copyTransferInfo()}>
                                <Copy className="h-3.5 w-3.5" />{t("withdrawals.copyTransferInfo")}
                              </Button>
                              <Button type="button" variant="secondary" size="sm" onClick={downloadQr}>
                                <Download className="h-3.5 w-3.5" />{t("withdrawals.downloadQr")}
                              </Button>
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
