import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsFilterField from "@/components/operations/OperationsFilterField";
import OperationsField from "@/components/operations/OperationsField";
import OperationsHero from "@/components/operations/OperationsHero";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import {
  getAdminWallets,
  getAdminWalletDetail,
  adjustWalletBalance
} from "@/features/wallets/services/walletService";
import type { AdminWalletListItem, AdminWalletDetail } from "@/features/wallets/types";
import WalletBalanceChart from "@/features/wallets/components/WalletBalanceChart";
import Card from "@/components/ui/Card";
import Button from "@/components/common/Button";
import Pagination from "@/components/common/Pagination";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Alert from "@/components/common/Alert";
import UserAvatar from "@/components/common/UserAvatar";
import TableTimestamp from "@/components/common/TableTimestamp";
import { showToast } from "@/components/common/toastStore";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import {
  ArrowDownLeft,
  ArrowUpDown,
  ArrowUpRight,
  Edit3,
  ExternalLink,
  Info,
  Search,
  TrendingDown,
  TrendingUp,
  Wallet,
  X
} from "lucide-react";

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);
}

const INCOME_TX_TYPES = new Set([
  "TopUp",
  "BookingEarning",
  "Refund",
  "PayoutReversal",
  "DisputeCompensation",
  "PlatformFeeRevenue",
]);

function isIncomeTx(type: string) {
  return INCOME_TX_TYPES.has(type);
}

type TxDirectionFilter = "" | "in" | "out";

type WalletStats = {
  balance: number;
  earned: number;
  spent: number;
  count: number;
  partial: boolean;
};

export default function AdminWalletsPage() {
  const { t } = useTranslation("finance");
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedUserId = Number(searchParams.get("userId"));
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.roles?.includes("Admin") ?? false;
  const basePath = isAdmin ? "/admin" : "/staff";

  const [wallets, setWallets] = useState<AdminWalletListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<WalletStats | null>(null);
  const [statsVersion, setStatsVersion] = useState(0);

  // Search/Filters
  const [keyword, setKeyword] = useState("");
  const [appliedKeyword, setAppliedKeyword] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Selected wallet detail
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [detail, setDetail] = useState<AdminWalletDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Adjustment state
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [adjustAmount, setAdjustAmount] = useState<number | "">("");
  const [adjustNote, setAdjustNote] = useState("");
  const [adjustmentKey, setAdjustmentKey] = useState<string | null>(null);
  const [isSubmittingAdjustment, setIsSubmittingAdjustment] = useState(false);

  // Thu/Chi filter + pagination for the transaction list
  const [txDirectionFilter, setTxDirectionFilter] = useState<TxDirectionFilter>("");
  const [txPage, setTxPage] = useState(1);
  const txPageSize = 10;

  const fetchWallets = async (searchKeyword: string, targetPage: number) => {
    try {
      setLoading(true);
      setError(null);
      const res = await getAdminWallets({
        page: targetPage,
        pageSize,
        keyword: searchKeyword || undefined
      });
      setWallets(res.items);
      setTotalCount(res.totalCount);
    } catch (err: any) {
      console.error("Error loading wallets:", err);
      setError(t("wallets.loadError"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchWallets(appliedKeyword, page);
  }, [appliedKeyword, page]);

  useEffect(() => {
    let active = true;
    void getAdminWallets({ page: 1, pageSize: 100, keyword: appliedKeyword || undefined })
      .then((res) => {
        if (!active) return;
        setStats({
          balance: res.items.reduce((sum, item) => sum + item.balance, 0),
          earned: res.items.reduce((sum, item) => sum + item.totalEarned, 0),
          spent: res.items.reduce((sum, item) => sum + item.totalSpent, 0),
          count: res.totalCount,
          partial: res.totalCount > res.items.length,
        });
      })
      .catch(() => { if (active) setStats(null); });
    return () => { active = false; };
  }, [appliedKeyword, statsVersion]);

  useEffect(() => {
    if (!selectedUserId) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [selectedUserId]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedKeyword(keyword.trim());
  };

  const fetchDetail = async (userId: number) => {
    setSelectedUserId(userId);
    setTxPage(1);
    try {
      setLoadingDetail(true);
      const res = await getAdminWalletDetail(userId, { txPage: 1, txPageSize: 100 });
      setDetail(res);
    } catch (err: any) {
      showToast({ type: "error", title: t("wallets.error"), message: t("wallets.detailError") });
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeDetail = () => {
    setSelectedUserId(null);
    setDetail(null);
    setIsAdjusting(false);
    setAdjustmentKey(null);
    if (searchParams.has("userId")) setSearchParams((params) => { params.delete("userId"); return params; }, { replace: true });
  };

  const handleAdjustWalletBalance = async () => {
    if (!selectedUserId || !adjustAmount || !adjustNote.trim()) {
      showToast({ type: "error", title: t("wallets.error"), message: t("wallets.adjustRequired") });
      return;
    }

    try {
      setIsSubmittingAdjustment(true);
      const requestKey = adjustmentKey ?? crypto.randomUUID();
      setAdjustmentKey(requestKey);
      await adjustWalletBalance(selectedUserId, {
        amount: Number(adjustAmount),
        note: adjustNote,
        idempotencyKey: requestKey
      });
      showToast({ type: "success", title: t("wallets.success"), message: t("wallets.adjustSuccess") });
      setIsAdjusting(false);
      setAdjustAmount("");
      setAdjustNote("");
      setAdjustmentKey(null);
      await fetchDetail(selectedUserId);
      await fetchWallets(appliedKeyword, page);
      setStatsVersion((value) => value + 1);
    } catch (err: any) {
      const errMsg = err.response?.data?.message || t("wallets.adjustError");
      showToast({ type: "error", title: t("wallets.error"), message: errMsg });
    } finally {
      setIsSubmittingAdjustment(false);
    }
  };

  useEffect(() => {
    if (Number.isSafeInteger(linkedUserId) && linkedUserId > 0) void fetchDetail(linkedUserId);
  }, [linkedUserId]);

  const totalPages = Math.ceil(totalCount / pageSize);

  const loadedTransactions = detail?.transactions ?? [];
  const visibleTransactions = loadedTransactions.filter((tx) => {
    if (txDirectionFilter === "in") return isIncomeTx(tx.type);
    if (txDirectionFilter === "out") return !isIncomeTx(tx.type);
    return true;
  });
  const txTotalPages = Math.max(1, Math.ceil(visibleTransactions.length / txPageSize));
  const pagedTransactions = visibleTransactions.slice((txPage - 1) * txPageSize, txPage * txPageSize);
  const chartPoints = [...loadedTransactions]
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map((tx) => ({ at: tx.createdAt, value: tx.balanceAfter }));
  const inflow = loadedTransactions.filter((tx) => isIncomeTx(tx.type)).reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
  const outflow = loadedTransactions.filter((tx) => !isIncomeTx(tx.type)).reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
  const net = (detail?.wallet.totalEarned ?? 0) - (detail?.wallet.totalSpent ?? 0);

  return (
    <div className="reports-compact space-y-5">
      <OperationsHero>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-text-primary dark:text-white">{t("wallets.title")}</h1>
            <p className="mt-1 text-sm text-text-muted">{isAdmin ? t("wallets.descriptionAdmin") : t("wallets.descriptionStaff")}</p>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300">
            <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
            {t("wallets.countChip", { count: totalCount.toLocaleString("vi-VN") })}
          </span>
        </div>
      </OperationsHero>

      {stats && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { key: "balance", label: t("wallets.kpi.balance"), value: stats.balance, icon: Wallet, tone: "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300", meta: t("wallets.kpi.balanceMeta") },
            { key: "earned", label: t("wallets.kpi.earned"), value: stats.earned, icon: TrendingUp, tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300", meta: t("wallets.kpi.earnedMeta") },
            { key: "spent", label: t("wallets.kpi.spent"), value: stats.spent, icon: TrendingDown, tone: "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300", meta: t("wallets.kpi.spentMeta") },
            { key: "count", label: t("wallets.kpi.count"), value: null, icon: Info, tone: "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300", meta: t("wallets.kpi.countMeta") },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.key} className="rounded-xl border border-ui-border bg-surface-card p-3.5 shadow-xs dark:bg-surface-elevated">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-text-secondary">{card.label}</p>
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${card.tone}`}><Icon className="h-3.5 w-3.5" /></span>
                </div>
                <p className="mt-2 text-lg font-bold tabular-nums text-text-primary">
                  {card.value === null ? stats.count.toLocaleString("vi-VN") : <>{stats.partial ? "≥ " : ""}{formatCurrency(card.value)}</>}
                </p>
                <p className="mt-1 text-[11px] text-text-muted">{card.key === "count" ? card.meta : stats.partial ? t("wallets.kpi.partialMeta") : card.meta}</p>
              </div>
            );
          })}
        </div>
      )}

      <OperationsFilterPanel title={t("wallets.searchTitle")}>
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-end gap-3">
          <OperationsFilterField label={t("wallets.keyword")}>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <input
                type="text"
                placeholder={t("wallets.placeholder")}
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="w-full rounded-lg border border-ui-border bg-surface-base py-2 pl-9 pr-3 text-sm text-text-primary outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 dark:border-ui-border dark:bg-surface-elevated dark:text-white"
              />
            </div>
          </OperationsFilterField>
          <Button type="submit" className="bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700">
            {t("wallets.search")}
          </Button>
        </form>
      </OperationsFilterPanel>

      {error && <Alert variant="error" title={t("wallets.error")}>{error}</Alert>}

      {loading ? (
        <LoadingSpinner />
      ) : (
        <Card className="border-ui-border bg-surface-card shadow-sm dark:border-ui-border dark:bg-surface-elevated overflow-hidden !p-0">
          <div className="ops-table-scroll overflow-x-auto">
            <table className="ops-data-table w-full min-w-[880px] text-left">
              <thead>
                <tr className="border-b border-ui-border bg-surface-base text-xs font-bold uppercase tracking-wider text-text-muted dark:border-ui-border dark:bg-surface-elevated/20 dark:text-text-muted">
                  <th className="px-4 py-3">{t("wallets.walletId")}</th>
                  <th className="px-4 py-3">{t("wallets.owner")}</th>
                  <th className="px-4 py-3 text-right">{t("wallets.balance")}</th>
                  <th className="px-4 py-3 text-right">{t("wallets.earned")}</th>
                  <th className="px-4 py-3 text-right">{t("wallets.spent")}</th>
                  <th className="px-4 py-3 text-center">{t("wallets.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border text-sm text-text-secondary dark:divide-ui-border dark:text-text-secondary">
                {wallets.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-12 text-center text-text-muted">{t("wallets.empty")}</td>
                  </tr>
                ) : (
                  wallets.map((item) => (
                    <tr key={item.walletId} className="transition-colors hover:bg-surface-base/60 dark:hover:bg-surface-elevated/30">
                      <td className="px-4 py-3 align-middle">
                        <p className="font-mono text-xs font-bold text-text-primary dark:text-white">#W{item.walletId}</p>
                        <p className="mt-1 text-[10px] text-text-muted"><TableTimestamp value={item.updatedAt} /></p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar fullName={item.userFullName} className="h-8 w-8 text-xs" alt="" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-text-primary dark:text-white">{item.userFullName || "N/A"}</p>
                            <p className="truncate text-xs text-text-muted">{item.userEmail}</p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-bold tabular-nums text-text-primary dark:text-white">
                        {formatCurrency(item.balance)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(item.totalEarned)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-semibold tabular-nums text-text-secondary dark:text-text-muted">
                        {formatCurrency(item.totalSpent)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void fetchDetail(item.userId)}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-800 transition-colors hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-950/40 dark:text-brand-200 dark:hover:bg-brand-900/60"
                          >
                            <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {t("wallets.viewDetail")}
                          </button>
                          <a
                            href={`${basePath}/users/${item.userId}`}
                            title={t("wallets.viewUser")}
                            aria-label={t("wallets.viewUser")}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-ui-border text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-secondary dark:border-ui-border"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </Card>
      )}

      {/* Wallet detail modal */}
      {selectedUserId && createPortal(
        <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-slate-900/55 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={t("wallets.detailTitle")}>
          <Card className="my-4 w-full max-w-5xl border-ui-border bg-surface-card shadow-xl dark:border-ui-border dark:bg-surface-elevated !p-0">
            <div className="flex items-start justify-between gap-3 rounded-t-2xl border-b border-ui-border bg-surface-card p-4 sm:p-5 dark:border-ui-border dark:bg-surface-elevated">
              <div className="flex min-w-0 items-center gap-3">
                <UserAvatar fullName={detail?.userFullName} className="h-10 w-10 text-sm" alt="" />
                <div className="min-w-0">
                  <h3 className="flex flex-wrap items-center gap-2 text-base font-bold text-text-primary dark:text-white">
                    <span className="truncate">{detail?.userFullName || t("wallets.walletOwner")}</span>
                    {selectedUserId && <span className="rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-[10px] font-semibold text-text-secondary dark:bg-surface-base">#W{detail?.wallet.id ?? selectedUserId}</span>}
                  </h3>
                  <p className="truncate text-xs text-text-muted">{detail?.userEmail}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {isAdmin && !isAdjusting && (
                  <Button onClick={() => setIsAdjusting(true)} className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-700">
                    <Edit3 className="h-3.5 w-3.5" />
                    {t("wallets.adjust")}
                  </Button>
                )}
                <a
                  href={`${basePath}/users/${selectedUserId}`}
                  className="hidden items-center gap-1 rounded-lg border border-ui-border px-2.5 py-1.5 text-xs font-semibold text-text-secondary transition-colors hover:bg-surface-subtle sm:inline-flex dark:border-ui-border"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("wallets.viewUser")}
                </a>
                <button type="button" aria-label={t("wallets.close")} onClick={closeDetail} className="rounded-lg p-1 text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-secondary">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {loadingDetail || !detail ? (
              <div className="flex min-h-72 items-center justify-center"><LoadingSpinner /></div>
            ) : (
              <div className="space-y-4 p-4 sm:p-5">
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                  <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-3.5 dark:border-brand-900/40 dark:bg-brand-950/20">
                    <p className="text-[11px] font-semibold text-brand-700 dark:text-brand-300">{t("wallets.available")}</p>
                    <p className="mt-1 text-lg font-bold tabular-nums text-brand-800 dark:text-brand-200">{formatCurrency(detail.wallet.balance)}</p>
                  </div>
                  <div className="rounded-xl border border-ui-border bg-surface-base/60 p-3.5 dark:border-ui-border dark:bg-surface-elevated">
                    <p className="text-[11px] font-semibold text-text-secondary">{t("wallets.earned")}</p>
                    <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{formatCurrency(detail.wallet.totalEarned)}</p>
                  </div>
                  <div className="rounded-xl border border-ui-border bg-surface-base/60 p-3.5 dark:border-ui-border dark:bg-surface-elevated">
                    <p className="text-[11px] font-semibold text-text-secondary">{t("wallets.withdrawnSpent")}</p>
                    <p className="mt-1 text-lg font-bold tabular-nums text-text-primary dark:text-text-secondary">{formatCurrency(detail.wallet.totalSpent)}</p>
                  </div>
                  <div className="rounded-xl border border-ui-border bg-surface-base/60 p-3.5 dark:border-ui-border dark:bg-surface-elevated">
                    <p className="text-[11px] font-semibold text-text-secondary">{t("wallets.net")}</p>
                    <p className={`mt-1 text-lg font-bold tabular-nums ${net >= 0 ? "text-sky-600 dark:text-sky-400" : "text-rose-600 dark:text-rose-400"}`}>{formatCurrency(net)}</p>
                  </div>
                </div>

                <div className="rounded-xl border border-ui-border bg-surface-card p-4 dark:border-ui-border dark:bg-surface-elevated">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-text-primary dark:text-white">{t("wallets.chartTitle")}</h4>
                      <p className="mt-0.5 text-[11px] text-text-muted">{t("wallets.chartDescription", { count: loadedTransactions.length })}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                      <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-700 ring-1 ring-inset ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300">
                        {t("wallets.chartIn")}: +{new Intl.NumberFormat("vi-VN").format(inflow)}đ
                      </span>
                      <span className="rounded-full bg-rose-50 px-2 py-1 text-rose-700 ring-1 ring-inset ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300">
                        {t("wallets.chartOut")}: −{new Intl.NumberFormat("vi-VN").format(outflow)}đ
                      </span>
                    </div>
                  </div>
                  <div className="mt-2">
                    <WalletBalanceChart points={chartPoints} ariaLabel={t("wallets.chartAria")} emptyLabel={t("wallets.chartEmpty")} />
                  </div>
                </div>

                {isAdmin && isAdjusting && (
                  <div className="space-y-3 rounded-xl border border-brand-200 bg-brand-50/20 p-4 dark:border-brand-900/30 dark:bg-brand-950/10">
                    <h4 className="flex items-center gap-1.5 text-sm font-bold text-text-primary dark:text-white">
                      <Edit3 className="h-4 w-4 text-brand-600" />
                      {t("wallets.adjustTitle")}
                    </h4>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <OperationsField>
                        <label className="mb-1 block text-xs font-semibold text-text-secondary dark:text-text-secondary">{t("wallets.amount")}</label>
                        <input
                          type="number"
                          placeholder={t("wallets.amountPlaceholder")}
                          value={adjustAmount}
                          onChange={(e) => { setAdjustAmount(e.target.value ? Number(e.target.value) : ""); setAdjustmentKey(null); }}
                          className="w-full rounded-lg border border-ui-border bg-surface-card px-3 py-2 text-sm text-text-primary outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 dark:border-ui-border dark:bg-surface-elevated dark:text-white"
                        />
                      </OperationsField>
                      <OperationsField>
                        <label className="mb-1 block text-xs font-semibold text-text-secondary dark:text-text-secondary">{t("wallets.reason")}</label>
                        <input
                          type="text"
                          placeholder={t("wallets.reasonPlaceholder")}
                          value={adjustNote}
                          onChange={(e) => { setAdjustNote(e.target.value); setAdjustmentKey(null); }}
                          className="w-full rounded-lg border border-ui-border bg-surface-card px-3 py-2 text-sm text-text-primary outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 dark:border-ui-border dark:bg-surface-elevated dark:text-white"
                        />
                      </OperationsField>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" onClick={() => { setIsAdjusting(false); setAdjustmentKey(null); }} className="border border-ui-border px-3 py-1.5 text-xs text-text-secondary dark:border-ui-border">
                        {t("wallets.cancel")}
                      </Button>
                      <Button onClick={handleAdjustWalletBalance} isLoading={isSubmittingAdjustment} disabled={!adjustAmount || !adjustNote.trim()} className="rounded-lg bg-brand-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-brand-700">
                        {t("wallets.save")}
                      </Button>
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="flex items-center gap-1.5 text-sm font-bold text-text-primary dark:text-white">
                        <ArrowUpDown className="h-4 w-4 text-text-muted" />
                        {t("wallets.recent")}
                      </h4>
                      <p className="mt-0.5 text-[11px] text-text-muted">
                        {t("wallets.loadedOf", { loaded: loadedTransactions.length, total: detail.transactionTotalCount })}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {([
                        { value: "", label: t("wallets.all") },
                        { value: "in", label: t("wallets.income") },
                        { value: "out", label: t("wallets.expense") },
                      ] as { value: TxDirectionFilter; label: string }[]).map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => { setTxDirectionFilter(option.value); setTxPage(1); }}
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                            txDirectionFilter === option.value
                              ? "bg-brand-600 text-white"
                              : "bg-surface-subtle text-text-secondary hover:bg-surface-subtle dark:bg-surface-base dark:text-text-secondary"
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="divide-y divide-ui-border/70 dark:divide-ui-border">
                    {visibleTransactions.length === 0 ? (
                      <div className="p-8 text-center text-xs text-text-muted">
                        {loadedTransactions.length === 0 ? t("wallets.noTransactions") : t("wallets.noMatchingTransactions")}
                      </div>
                    ) : (
                      pagedTransactions.map((tx) => {
                        const isPositive = isIncomeTx(tx.type);
                        return (
                          <div key={tx.id} className="flex items-start gap-3 px-1 py-2.5 transition-colors hover:bg-surface-base/50 dark:hover:bg-surface-elevated/10">
                            <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${isPositive ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300" : "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300"}`}>
                              {isPositive ? <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" /> : <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold text-text-primary dark:text-white">{t(`wallets.types.${tx.type}`, { defaultValue: tx.type || "—" })}</span>
                                <span className="font-mono text-[10px] text-text-muted">#{tx.id}</span>
                                {tx.status && tx.status !== "Completed" && (
                                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${tx.status === "Pending" ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300" : "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"}`}>
                                    {t(`wallets.statuses.${tx.status}`, { defaultValue: tx.status })}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-text-muted">
                                <span>{new Date(tx.createdAt).toLocaleString("vi-VN")}</span>
                                <span className="text-slate-300">•</span>
                                <span>{t("wallets.balanceAfter")}: <strong className="font-semibold text-text-secondary dark:text-text-secondary">{formatCurrency(tx.balanceAfter)}</strong></span>
                                {tx.referenceId && <><span className="text-slate-300">•</span><span>Ref #{tx.referenceId}</span></>}
                              </p>
                              {tx.note && <p className="mt-0.5 truncate text-[11px] italic text-text-muted" title={tx.note}>{tx.note}</p>}
                            </div>
                            <p className={`shrink-0 pt-0.5 text-sm font-bold tabular-nums ${isPositive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                              {isPositive ? "+" : "−"}{new Intl.NumberFormat("vi-VN").format(Math.abs(tx.amount))}đ
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>
                  <Pagination page={txPage} totalPages={txTotalPages} onPageChange={setTxPage} />
                </div>
              </div>
            )}
          </Card>
        </div>,
        document.body,
      )}
    </div>
  );
}
