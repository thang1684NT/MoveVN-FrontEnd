import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsFilterField from "@/components/operations/OperationsFilterField";
import OperationsField from "@/components/operations/OperationsField";
import OperationsHero from "@/components/operations/OperationsHero";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  getAdminWallets,
  getAdminWalletDetail,
  adjustWalletBalance
} from "@/features/wallets/services/walletService";
import type {
  AdminWalletListItem,
  AdminWalletDetail,
  WalletTransactionDto
} from "@/features/wallets/types";
import Card from "@/components/ui/Card";
import Button from "@/components/common/Button";
import Pagination from "@/components/common/Pagination";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Alert from "@/components/common/Alert";
import { showToast } from "@/components/common/toastStore";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { formatTransactionType } from "@/features/admin/auditLogLabels";
import {
  Search,
  Wallet,
  TrendingUp,
  TrendingDown,
  ArrowUpDown,
  Calendar,
  FileText,
  Info,
  Edit3,
  X
} from "lucide-react";

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);
}

function getTransactionLabel(type: string) {  const map: Record<string, string> = {
    TopUp: "Nạp tiền",
    BookingEarning: "Thu nhập cho thuê",
    Refund: "Hoàn tiền",
    PayoutReversal: "Hủy rút tiền",
    AdminAdjust: "Điều chỉnh hệ thống",
    BookingPayment: "Thanh toán cọc",
    Withdrawal: "Rút tiền",
    Penalty: "Phí phạt",
    PlatformFee: "Phí nền tảng",
    PlatformFeeRevenue: "Doanh thu phí nền tảng",
    BookingEarningReversal: "Thu hồi khoản giải ngân trùng",
  };
  return map[type] ?? formatTransactionType(type);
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

export default function AdminWalletsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedUserId = Number(searchParams.get("userId"));
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.roles?.includes("Admin") ?? false;
  const [wallets, setWallets] = useState<AdminWalletListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search/Filters
  const [searchTerm, setSearchTerm] = useState("");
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

  // Thu/Chi filter for the transaction list
  const [txDirectionFilter, setTxDirectionFilter] = useState<TxDirectionFilter>("");

  const fetchWallets = async () => {
    try {
      setLoading(true);
      const res = await getAdminWallets({
        page,
        pageSize,
        keyword: searchTerm || undefined
      });
      setWallets(res.items);
      setTotalCount(res.totalCount);
    } catch (err: any) {
      console.error("Error loading wallets:", err);
      setError("Không thể tải danh sách ví của hệ thống.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWallets();
  }, [page]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchWallets();
  };

  const fetchDetail = async (userId: number) => {
    try {
      setLoadingDetail(true);
      const res = await getAdminWalletDetail(userId, { txPage: 1, txPageSize: 20 });
      setDetail(res);
      setSelectedUserId(userId);
    } catch (err: any) {
      showToast({ type: "error", title: "Lỗi", message: "Không thể tải chi tiết ví." });
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleAdjustWalletBalance = async () => {
    if (!selectedUserId || !adjustAmount || !adjustNote.trim()) {
      showToast({ type: "error", title: "Lỗi", message: "Vui lòng điền đầy đủ số tiền điều chỉnh và lý do." });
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
      showToast({ type: "success", title: "Thành công", message: "Điều chỉnh số dư ví thành công." });
      setIsAdjusting(false);
      setAdjustAmount("");
      setAdjustNote("");
      setAdjustmentKey(null);
      // Reload detail and list
      await fetchDetail(selectedUserId);
      await fetchWallets();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || "Điều chỉnh số dư thất bại.";
      showToast({ type: "error", title: "Lỗi", message: errMsg });
    } finally {
      setIsSubmittingAdjustment(false);
    }
  };

  useEffect(() => {
    if (Number.isSafeInteger(linkedUserId) && linkedUserId > 0) void fetchDetail(linkedUserId);
  }, [linkedUserId]);

  const totalPages = Math.ceil(totalCount / pageSize);

  const visibleTransactions = (detail?.transactions ?? []).filter((tx) => {
    if (txDirectionFilter === "in") return isIncomeTx(tx.type);
    if (txDirectionFilter === "out") return !isIncomeTx(tx.type);
    return true;
  });

  return (
    <div className="space-y-6">
      <OperationsHero>
<div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary dark:text-white">Quản lý ví tài khoản</h1>
        <p className="text-text-muted dark:text-text-muted mt-1">
          {isAdmin
            ? "Theo dõi số dư ví, xem lịch sử giao dịch và thực hiện điều chỉnh số dư của người dùng hệ thống."
            : "Theo dõi số dư ví và xem lịch sử giao dịch của người dùng hệ thống."}
        </p>
      </div>
      </OperationsHero>

      <OperationsFilterPanel title="Tìm ví tài khoản">
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-end gap-3">
          <OperationsFilterField label="Từ khóa"><div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-5 w-5 text-text-muted" />
            <input
              type="text"
              placeholder="Tìm theo tên hoặc email chủ ví..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 rounded-xl border border-ui-border dark:border-ui-border bg-surface-base dark:bg-surface-elevated px-4 py-2.5 text-text-primary dark:text-white outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 text-sm"
            />
          </div></OperationsFilterField>
          <Button type="submit" className="bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-xl px-5 text-sm">
            Tìm kiếm
          </Button>
        </form>
      </OperationsFilterPanel>

      {error && <Alert variant="error" title="Lỗi">{error}</Alert>}

      {loading ? (
        <LoadingSpinner />
      ) : (
        <Card className="bg-surface-card dark:bg-surface-elevated shadow-sm border-ui-border dark:border-ui-border overflow-hidden !p-0">
          <div className="ops-table-scroll overflow-x-auto">
            <table className="min-w-[640px] ops-data-table w-full text-center border-collapse">
              <thead>
                <tr className="border-b border-ui-border dark:border-ui-border bg-surface-base dark:bg-surface-elevated/20 text-text-muted dark:text-text-muted text-xs font-bold uppercase tracking-wider">
                  <th className="p-4">Ví ID</th>
                  <th className="p-4">Chủ sở hữu</th>
                  <th className="p-4">Số dư hiện tại</th>
                  <th className="p-4">Tổng thu nhập</th>
                  <th className="p-4">Tổng chi tiêu</th>
                  <th className="p-4">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border dark:divide-ui-border text-text-secondary dark:text-text-secondary text-sm">
                {wallets.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-12 text-center text-text-muted">
                      Không tìm thấy ví nào phù hợp.
                    </td>
                  </tr>
                ) : (
                  wallets.map((item) => (
                    <tr key={item.walletId} className="hover:bg-surface-base/50 dark:hover:bg-surface-elevated/30 transition-colors">
                      <td className="p-4 font-mono font-bold text-text-primary dark:text-white">
                        #{item.walletId}
                      </td>
                      <td className="p-4">
                        <p className="font-semibold text-text-primary dark:text-white">{item.userFullName || "N/A"}</p>
                        <p className="text-xs text-text-muted">{item.userEmail}</p>
                      </td>
                      <td className="p-4 font-bold text-text-primary dark:text-white tabular-nums whitespace-nowrap">
                        {formatCurrency(item.balance)}
                      </td>
                      <td className="p-4 text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums whitespace-nowrap">
                        {formatCurrency(item.totalEarned)}
                      </td>
                      <td className="p-4 text-text-secondary dark:text-text-muted font-semibold tabular-nums whitespace-nowrap">
                        {formatCurrency(item.totalSpent)}
                      </td>
                      <td className="p-4">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => fetchDetail(item.userId)}
                          className="whitespace-nowrap rounded-xl border-brand-200 bg-brand-50 px-3 text-xs font-semibold text-brand-800 hover:border-brand-300 hover:bg-brand-100 hover:text-brand-900 dark:border-brand-800 dark:bg-brand-950/40 dark:text-brand-200 dark:hover:bg-brand-900/60 dark:hover:text-brand-100"
                        >
                          <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          Chi tiết & Giao dịch
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </Card>
      )}

      {/* Wallet detail modal */}
      {selectedUserId && detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <Card className="w-full max-w-4xl bg-surface-card dark:bg-surface-elevated shadow-xl border-ui-border dark:border-ui-border my-8">
            <div className="flex items-center justify-between p-6 border-b border-ui-border dark:border-ui-border">
              <div>
                <h3 className="text-xl font-bold text-text-primary dark:text-white flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-brand-600" />
                  Chi tiết ví #{detail.wallet.id}
                </h3>
                <p className="text-xs text-text-muted dark:text-text-muted mt-1">
                  Chủ ví: <span className="font-semibold text-text-primary dark:text-text-secondary">{detail.userFullName}</span> ({detail.userEmail})
                </p>
              </div>
              <button aria-label="Đóng"
                onClick={() => {
                  setSelectedUserId(null); setDetail(null); setIsAdjusting(false);
                  if (searchParams.has("userId")) setSearchParams((params) => { params.delete("userId"); return params; }, { replace: true });
                }}
                className="text-text-muted hover:text-text-secondary dark:hover:text-text-secondary"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-surface-base dark:bg-surface-elevated p-4 rounded-xl">
                  <p className="text-xs text-text-muted dark:text-text-muted font-semibold">Số dư khả dụng</p>
                  <p className="text-xl font-bold text-text-primary dark:text-white mt-1">
                    {formatCurrency(detail.wallet.balance)}
                  </p>
                </div>
                <div className="bg-surface-base dark:bg-surface-elevated p-4 rounded-xl">
                  <p className="text-xs text-text-muted dark:text-text-muted font-semibold font-medium">Tổng thu nhập</p>
                  <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                    {formatCurrency(detail.wallet.totalEarned)}
                  </p>
                </div>
                <div className="bg-surface-base dark:bg-surface-elevated p-4 rounded-xl">
                  <p className="text-xs text-text-muted dark:text-text-muted font-semibold">Tổng đã rút / chi tiêu</p>
                  <p className="text-xl font-bold text-text-primary dark:text-text-secondary mt-1">
                    {formatCurrency(detail.wallet.totalSpent)}
                  </p>
                </div>
              </div>

              {/* Adjust Balance section (Admin only) */}
              {isAdmin && (isAdjusting ? (
                <div className="p-4 rounded-xl border border-brand-200 dark:border-brand-900/30 bg-brand-50/20 dark:bg-brand-950/10 space-y-4">
                  <h4 className="font-bold text-text-primary dark:text-white flex items-center gap-1.5 text-sm">
                    <Edit3 className="w-4 h-4 text-brand-600" />
                    Điều chỉnh số dư ví
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <OperationsField>
                      <label className="text-xs font-semibold text-text-secondary dark:text-text-secondary mb-1 block">
                        Số tiền thay đổi (Cộng/trừ số dư) *
                      </label>
                      <input
                        type="number"
                        placeholder="VD: 100000 (cộng) hoặc -50000 (trừ)"
                        value={adjustAmount}
                        onChange={(e) => { setAdjustAmount(e.target.value ? Number(e.target.value) : ""); setAdjustmentKey(null); }}
                        className="w-full rounded-xl border border-ui-border dark:border-ui-border bg-surface-card dark:bg-surface-elevated px-4 py-2.5 text-sm text-text-primary dark:text-white outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                      />
                    </OperationsField>
                    <OperationsField>
                      <label className="text-xs font-semibold text-text-secondary dark:text-text-secondary mb-1 block">
                        Lý do điều chỉnh (Audit Log) *
                      </label>
                      <input
                        type="text"
                        placeholder="VD: Điều chỉnh do giao dịch hoàn tiền bị lỗi..."
                        value={adjustNote}
                        onChange={(e) => { setAdjustNote(e.target.value); setAdjustmentKey(null); }}
                        className="w-full rounded-xl border border-ui-border dark:border-ui-border bg-surface-card dark:bg-surface-elevated px-4 py-2.5 text-sm text-text-primary dark:text-white outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                      />
                    </OperationsField>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      variant="ghost"
                      onClick={() => { setIsAdjusting(false); setAdjustmentKey(null); }}
                      className="px-3 py-1.5 text-xs text-text-secondary dark:text-text-muted border border-ui-border dark:border-ui-border"
                    >
                      Hủy bỏ
                    </Button>
                    <Button
                      onClick={handleAdjustWalletBalance}
                      isLoading={isSubmittingAdjustment}
                      disabled={!adjustAmount || !adjustNote.trim()}
                      className="px-4 py-1.5 text-xs font-bold bg-brand-600 hover:bg-brand-700 text-white rounded-lg"
                    >
                      Lưu thay đổi
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-end">
                  <Button
                    onClick={() => setIsAdjusting(true)}
                    className="bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Điều chỉnh số dư
                  </Button>
                </div>
              )
              )}

              {/* Transactions list */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-text-primary dark:text-white text-sm flex items-center gap-1">
                    <ArrowUpDown className="w-4 h-4 text-text-muted" />
                    Giao dịch ví gần đây
                  </h4>
                  <div className="flex items-center gap-1.5">
                    {([
                      { value: "", label: "Tất cả" },
                      { value: "in", label: "Thu" },
                      { value: "out", label: "Chi" },
                    ] as { value: TxDirectionFilter; label: string }[]).map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setTxDirectionFilter(option.value)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                          txDirectionFilter === option.value
                            ? "bg-brand-600 text-white"
                            : "bg-surface-subtle text-text-secondary hover:bg-surface-subtle dark:bg-surface-elevated dark:text-text-secondary dark:hover:bg-surface-subtle"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="border border-ui-border dark:border-ui-border rounded-xl divide-y divide-ui-border dark:divide-ui-border max-h-80 overflow-y-auto">
                  {visibleTransactions.length === 0 ? (
                    <div className="p-8 text-center text-text-muted text-sm">
                      {detail.transactions.length === 0
                        ? "Chưa có giao dịch nào được ghi nhận."
                        : "Không có giao dịch thu/chi nào phù hợp bộ lọc."}
                    </div>
                  ) : (
                    visibleTransactions.map((tx) => {
                      const isPositive = isIncomeTx(tx.type);
                      return (
                        <div key={tx.id} className="p-4 hover:bg-surface-base/50 dark:hover:bg-surface-elevated/10 transition-colors text-xs sm:text-sm">
                          <div className="flex justify-between items-start">
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`inline-block rounded-full px-2 py-0.5 text-caption font-bold ${isPositive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                                  {isPositive ? 'THU' : 'CHI'}
                                </span>
                                <span className="font-bold text-text-primary dark:text-white">{getTransactionLabel(tx.type)}</span>
                                <span className="text-caption text-text-muted">•</span>
                                <span className="text-caption text-text-muted dark:text-text-muted font-mono">#{tx.id}</span>
                              </div>
                              <div className="flex items-center gap-2 text-text-muted text-caption flex-wrap">
                                <Calendar className="w-3 h-3 shrink-0" />
                                <span>{new Date(tx.createdAt).toLocaleString('vi-VN')}</span>
                                <span className="text-slate-300">|</span>
                                <span className="text-text-muted">SD sau: <strong className="text-text-secondary">{formatCurrency(tx.balanceAfter)}</strong></span>
                                {tx.referenceId && (
                                  <>
                                    <span className="text-slate-300">|</span>
                                    <span className="text-text-muted">Ref: <strong className="text-text-secondary">#{tx.referenceId}</strong></span>
                                  </>
                                )}
                                {tx.status && tx.status !== "Completed" && (
                                  <>
                                    <span className="text-slate-300">|</span>
                                    <span className={`font-bold ${tx.status === "Pending" ? "text-amber-600" : "text-rose-600"}`}>{tx.status}</span>
                                  </>
                                )}
                                {tx.note && (
                                  <>
                                    <span className="text-slate-300">|</span>
                                    <span className="italic text-text-muted truncate max-w-[200px]" title={tx.note}>{tx.note}</span>
                                  </>
                                )}
                              </div>
                            </div>
                            <div className="text-right shrink-0 ml-4">
                              <p className={`font-bold text-caption ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-text-primary dark:text-white'}`}>
                                {isPositive ? '+' : '-'}{formatCurrency(Math.abs(tx.amount))}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
