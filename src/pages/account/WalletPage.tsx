import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { 
  ArrowDownLeft, 
  ArrowUpRight, 
  CheckCircle2, 
  History, 
  Plus, 
  Wallet as WalletIcon, 
  XCircle, 
  CreditCard, 
  ChevronRight, 
  Building2, 
  UserCheck, 
  Clock, 
  AlertTriangle, 
  Send 
} from "lucide-react";
import { 
  getMyWallet, 
  getMyTransactions, 
  getBankAccountDetails, 
  requestBankAccountOtp, 
  verifyBankAccountOtp, 
  createWithdrawal, 
  getMyWithdrawals,
  cancelWithdrawal
} from "@/features/wallets/services/walletService";
import type { 
  WalletDto, 
  WalletTransactionDto, 
  OwnerBankDetailsDto, 
  WithdrawalRequestDto 
} from "@/features/wallets/types";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { formatTransactionType } from "@/features/admin/auditLogLabels";
import { usePaymentStatusPolling } from "@/features/payments/hooks/usePaymentStatusPolling";
import PayOsQrModal from "@/features/payments/components/PayOsQrModal";
import type { CreatePaymentLinkResponse } from "@/features/payments/services/paymentService";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Card from "@/components/ui/Card";
import { showToast } from "@/components/common/toastStore";
import { useSearchParams } from "react-router-dom";
import { VIETNAM_BANKS } from "@/features/owner/data/banks";
import { getWithdrawalLimits } from "@/features/systemConfig/configService";

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);
}

function isCreditTransaction(type: string) {
  return ["TopUp", "BookingEarning", "Refund", "PayoutReversal", "DisputeCompensation", "PlatformFeeRevenue"].includes(type);
}

function getTransactionIcon(type: string) {
  if (isCreditTransaction(type)) {
    return <ArrowDownLeft className="h-5 w-5 text-emerald-500" />;
  }
  return <ArrowUpRight className="h-5 w-5 text-rose-500" />;
}

function getTransactionLabel(type: string) {
  const map: Record<string, string> = {
    TopUp: "Nạp tiền",
    BookingEarning: "Thu nhập cho thuê",
    Refund: "Hoàn tiền",
    PayoutReversal: "Hủy rút tiền",
    DisputeCompensation: "Bồi thường tranh chấp",
    PlatformFeeRevenue: "Doanh thu phí nền tảng",
    AdminAdjust: "Điều chỉnh hệ thống",
    BookingPayment: "Thanh toán cọc",
    Withdrawal: "Rút tiền",
    Penalty: "Phí phạt",
    PlatformFee: "Phí nền tảng",
    BookingEarningReversal: "Thu hồi khoản giải ngân trùng",
  };
  return map[type] ?? formatTransactionType(type);
}

function getStatusBadgeClass(status: string) {
  switch (status) {
    case "Pending":
    case "NeedsManualReview":
      return "bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300";
    case "Approved":
      return "bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300";
    case "Completed":
      return "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-300";
    case "Rejected":
      return "bg-rose-100 dark:bg-rose-900/30 text-rose-800 dark:text-rose-300";
    default:
      return "bg-surface-subtle dark:bg-surface-elevated text-text-primary dark:text-text-secondary";
  }
}

function getStatusText(status: string) {
  switch (status) {
    case "Pending": return "Chờ xử lý";
    case "NeedsManualReview": return "Đang đối soát chuyển tiền";
    case "Approved": return "Đã duyệt";
    case "Completed": return "Thành công";
    case "Rejected": return "Đã từ chối";
    default: return status;
  }
}

export default function WalletPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeRole = useAuthStore((state) => state.activeRole);
  const isOwner = activeRole === "Owner";

  const [wallet, setWallet] = useState<WalletDto | null>(null);
  const [transactions, setTransactions] = useState<WalletTransactionDto[]>([]);
  const [txTotalCount, setTxTotalCount] = useState(0);
  const [txPage, setTxPage] = useState(1);
  const [txIsLoading, setTxIsLoading] = useState(false);
  const [bankDetails, setBankDetails] = useState<OwnerBankDetailsDto | null>(null);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequestDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tabs
  const [activeTab, setActiveTab] = useState<"transactions" | "withdrawals">("transactions");

  useEffect(() => {
    setActiveTab(searchParams.get("tab") === "withdrawals" && isOwner ? "withdrawals" : "transactions");
  }, [searchParams, isOwner]);

  // Top Up Modal
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState<number | "">("");
  const [isSubmittingTopUp, setIsSubmittingTopUp] = useState(false);
  const [payOsModal, setPayOsModal] = useState<{ payment: CreatePaymentLinkResponse; amount: number; description: string } | null>(null);

  // Withdrawal Modal
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState<number | "">("");
  const [isSubmittingWithdraw, setIsSubmittingWithdraw] = useState(false);
  const [withdrawLimits, setWithdrawLimits] = useState({ min: 5000, max: 100_000_000 });

  useEffect(() => {
    void getWithdrawalLimits().then(setWithdrawLimits).catch(() => {});
  }, []);

  // Bank Account Modal
  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [bankName, setBankName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountHolderName, setBankAccountHolderName] = useState("");
  const [bankBin, setBankBin] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isSavingBank, setIsSavingBank] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [walletData, txData] = await Promise.all([
        getMyWallet(),
        getMyTransactions({ page: 1, pageSize: 20 })
      ]);
      setWallet(walletData);
      setTransactions(txData.items);
      setTxTotalCount(txData.totalCount);
      setTxPage(1);

      if (isOwner) {
        try {
          const bankData = await getBankAccountDetails();
          setBankDetails(bankData);
        } catch (bankErr: any) {
          console.warn("Bank details not available:", bankErr?.response?.data?.message || bankErr);
          setBankDetails(null);
        }

        const wData = await getMyWithdrawals({ page: 1, pageSize: 20 });
        setWithdrawals(wData.items);
      }
    } catch (err: any) {
      console.error("Wallet error:", err);
      setError("Không thể tải thông tin ví. Vui lòng thử lại sau.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [isOwner]);

  const loadMoreTransactions = async () => {
    if (txIsLoading) return;
    setTxIsLoading(true);
    try {
      const nextPage = txPage + 1;
      const txData = await getMyTransactions({ page: nextPage, pageSize: 20 });
      setTransactions(prev => [...prev, ...txData.items]);
      setTxTotalCount(txData.totalCount);
      setTxPage(nextPage);
    } catch {
      showToast({ type: "error", title: "Lỗi", message: "Không thể tải thêm lịch sử giao dịch." });
    } finally {
      setTxIsLoading(false);
    }
  };

  usePaymentStatusPolling({
    refresh: loadData,
    successMessage: "Nạp tiền vào ví thành công!",
    checkingMessage: "Đang kiểm tra kết quả nạp tiền từ PayOS...",
  });

  const handleTopUp = async () => {
    if (!topUpAmount || Number(topUpAmount) < 10000) {
      showToast({ type: "error", title: "Lỗi", message: "Số tiền nạp tối thiểu là 10.000đ" });
      return;
    }
    try {
      setIsSubmittingTopUp(true);
      const { createTopUpPaymentLink } = await import("@/features/payments/services/paymentService");
      const res = await createTopUpPaymentLink(Number(topUpAmount), window.location.href);
      if (res.checkoutUrl) {
        setPayOsModal({ payment: res, amount: Number(topUpAmount), description: "Nạp tiền vào ví MoveVN" });
        setIsTopUpOpen(false);
      }
    } catch (err) {
      showToast({ type: "error", title: "Lỗi thanh toán", message: "Không thể tạo liên kết thanh toán lúc này." });
    } finally {
      setIsSubmittingTopUp(false);
    }
  };

  const handleWithdraw = async () => {
    if (!withdrawAmount || Number(withdrawAmount) < withdrawLimits.min) {
      showToast({ type: "error", title: "Lỗi rút tiền", message: `Số tiền rút tối thiểu là ${formatCurrency(withdrawLimits.min)}.` });
      return;
    }
    if (Number(withdrawAmount) > withdrawLimits.max) {
      showToast({ type: "error", title: "Lỗi rút tiền", message: `Số tiền rút tối đa là ${formatCurrency(withdrawLimits.max)}.` });
      return;
    }
    if (wallet && wallet.balance < Number(withdrawAmount)) {
      showToast({ type: "error", title: "Lỗi rút tiền", message: "Số dư khả dụng không đủ." });
      return;
    }
    try {
      setIsSubmittingWithdraw(true);
      await createWithdrawal(Number(withdrawAmount));
      showToast({ type: "success", title: "Thành công", message: "Yêu cầu rút tiền đã được gửi. Vui lòng chờ nhân viên duyệt." });
      setIsWithdrawOpen(false);
      setWithdrawAmount("");
      await loadData();
    } catch (err: any) {
      const errMsg = err.response?.data?.errors?.[0] || err.response?.data?.message || "Tạo yêu cầu rút tiền thất bại.";
      showToast({ type: "error", title: "Lỗi", message: errMsg });
    } finally {
      setIsSubmittingWithdraw(false);
    }
  };

  const handleCancelWithdrawal = async (id: number) => {
    if (!window.confirm("Bạn có chắc muốn hủy yêu cầu rút tiền này?")) return;
    try {
      await cancelWithdrawal(id);
      showToast({ type: "success", title: "Thành công", message: "Đã hủy yêu cầu rút tiền." });
      await loadData();
    } catch (err: any) {
      const errMsg = err.response?.data?.errors?.[0] || err.response?.data?.message || "Hủy yêu cầu thất bại.";
      showToast({ type: "error", title: "Lỗi", message: errMsg });
    }
  };

  const handleSendOtp = async () => {
    if (!bankName || !bankAccountNumber || !bankAccountHolderName) {
      showToast({ type: "error", title: "Lỗi", message: "Vui lòng nhập đầy đủ thông tin tài khoản ngân hàng." });
      return;
    }
    try {
      setIsSendingOtp(true);
      await requestBankAccountOtp();
      setOtpSent(true);
      showToast({ type: "success", title: "Đã gửi OTP", message: "Mã OTP đã được gửi về email của bạn." });
    } catch (err: any) {
      showToast({ type: "error", title: "Lỗi gửi OTP", message: "Không thể gửi OTP. Vui lòng thử lại." });
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleSaveBank = async () => {
    if (!otp) {
      showToast({ type: "error", title: "Lỗi", message: "Vui lòng nhập mã OTP." });
      return;
    }
    try {
      setIsSavingBank(true);
      await verifyBankAccountOtp({
        otp,
        bankName,
        bankAccountNumber,
        bankAccountHolderName,
        bankBin: bankBin || undefined
      });
      showToast({ type: "success", title: "Thành công", message: "Đã cập nhật thông tin tài khoản nhận tiền." });
      setIsBankModalOpen(false);
      setOtp("");
      setOtpSent(false);
      await loadData();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || "Xác thực OTP thất bại.";
      showToast({ type: "error", title: "Lỗi", message: errMsg });
    } finally {
      setIsSavingBank(false);
    }
  };

  const openBankModal = () => {
    if (bankDetails) {
      setBankName(bankDetails.bankName || "");
      setBankAccountNumber(bankDetails.bankAccountNumber || "");
      setBankAccountHolderName(bankDetails.bankAccountHolderName || "");
      setBankBin(bankDetails.bankBin || "");
    }
    setOtp("");
    setOtpSent(false);
    setIsBankModalOpen(true);
  };

  if (loading) return <LoadingSpinner />;
  
  if (error) {
    return (
      <div className="mx-auto max-w-lg pt-10">
        <Alert variant="error" title="Lỗi">{error}</Alert>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="member-page-banner member-page-banner--stacked">
        <h1 className="text-2xl font-bold tracking-tight text-text-primary dark:text-white">Ví của tôi</h1>
        <p className="text-text-muted dark:text-text-muted mt-1">Quản lý số dư, thực hiện nạp rút và quản lý tài khoản ngân hàng liên kết.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-2 relative overflow-hidden !bg-brand-600 !border-none !p-0">
          <div className="absolute top-0 right-0 p-8 opacity-10">
            <WalletIcon className="w-48 h-48 text-white -rotate-12" />
          </div>
          <div className="relative z-10 p-8 flex flex-col h-full justify-between">
            <div>
              <p className="text-brand-100 font-medium text-sm mb-1">Số dư khả dụng</p>
              <h2 className="text-4xl font-bold text-white tracking-tight">
                {formatCurrency(wallet?.balance || 0)}
              </h2>
            </div>
            <div className="flex gap-4 mt-8">
              <Button 
                onClick={() => setIsTopUpOpen(true)} 
                variant="secondary"
                className="!bg-white !text-brand-700 hover:!bg-brand-50 border-none font-bold px-6 py-2.5 rounded-xl shadow-sm transition-all hover:scale-105"
              >
                <Plus className="w-4 h-4 mr-2" />
                Nạp tiền
              </Button>
              {isOwner && (
                <div className="relative group">
                  <Button 
                    onClick={() => setIsWithdrawOpen(true)} 
                    disabled={!bankDetails?.bankAccountNumber}
                    className="bg-transparent text-white border border-white/30 hover:bg-white/10 font-bold px-6 py-2.5 rounded-xl transition-all disabled:opacity-50"
                  >
                    <CreditCard className="w-4 h-4 mr-2" />
                    Rút tiền
                  </Button>
                  {!bankDetails?.bankAccountNumber && (
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-slate-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-50 shadow-lg">
                      Bạn cần liên kết tài khoản ngân hàng trước khi rút tiền
                      <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </Card>

        <Card className="flex flex-col justify-center gap-6 p-8 bg-surface-card dark:bg-surface-elevated shadow-sm border-ui-border dark:border-ui-border">
          <div>
            <p className="text-sm font-medium text-text-muted dark:text-text-muted">Tổng đã rút / đã tiêu</p>
            <p className="text-2xl font-bold text-text-primary dark:text-white mt-1">{formatCurrency(wallet?.totalSpent || 0)}</p>
          </div>
          <div className="h-px bg-surface-subtle dark:bg-surface-elevated" />
          <div>
            <p className="text-sm font-medium text-text-muted dark:text-text-muted">Tổng doanh thu nhận được</p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{formatCurrency(wallet?.totalEarned || 0)}</p>
          </div>
        </Card>
      </div>

      {isOwner && (
        <Card className="p-6 bg-surface-card dark:bg-surface-elevated shadow-sm border-ui-border dark:border-ui-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-brand-50 dark:bg-brand-900/30 flex items-center justify-center shrink-0">
                <Building2 className="w-6 h-6 text-brand-600" />
              </div>
              <div>
                <h4 className="font-bold text-text-primary dark:text-white text-lg">Tài khoản ngân hàng liên kết</h4>
                {bankDetails?.bankAccountNumber ? (
                  <div className="mt-1 text-text-secondary dark:text-text-secondary space-y-0.5">
                    <p className="font-medium text-text-primary dark:text-text-secondary">
                      Ngân hàng: <span className="font-bold uppercase">{bankDetails.bankName}</span>
                    </p>
                    <p className="text-sm text-text-muted dark:text-text-muted">
                      Số tài khoản: <span className="font-mono text-text-primary dark:text-white font-bold">{bankDetails.bankAccountNumber}</span>
                    </p>
                    <p className="text-sm text-text-muted dark:text-text-muted">
                      Chủ tài khoản: <span className="uppercase font-semibold text-text-primary dark:text-text-secondary">{bankDetails.bankAccountHolderName}</span>
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-rose-500 mt-1 flex items-center gap-1">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    Chưa thiết lập tài khoản nhận tiền. Bạn cần cập nhật để rút tiền về.
                  </p>
                )}
              </div>
            </div>
            <Button 
              onClick={openBankModal} 
              variant="secondary"
              className="shrink-0 !bg-slate-100 hover:!bg-slate-200 !text-slate-700 dark:!bg-slate-800 dark:hover:!bg-slate-700 dark:!text-slate-200 font-semibold px-4 py-2 rounded-xl border-none"
            >
              {bankDetails?.bankAccountNumber ? "Cập nhật ngân hàng" : "Thiết lập ngay"}
            </Button>
          </div>
        </Card>
      )}

      {/* Tabs / lists */}
      <div className="space-y-4">
        {isOwner && (
          <div className="flex border-b border-ui-border dark:border-ui-border">
            <button 
              onClick={() => setSearchParams({ tab: "transactions" })}
              className={`pb-3 px-4 font-bold text-sm transition-all border-b-2 -mb-[2px] ${activeTab === "transactions" ? "border-brand-600 text-brand-600" : "border-transparent text-text-muted hover:text-text-primary dark:hover:text-text-secondary"}`}
            >
              Lịch sử giao dịch
            </button>
            <button 
              onClick={() => setSearchParams({ tab: "withdrawals" })}
              className={`pb-3 px-4 font-bold text-sm transition-all border-b-2 -mb-[2px] ${activeTab === "withdrawals" ? "border-brand-600 text-brand-600" : "border-transparent text-text-muted hover:text-text-primary dark:hover:text-text-secondary"}`}
            >
              Yêu cầu rút tiền
            </button>
          </div>
        )}

        {activeTab === "transactions" ? (
          <Card className="bg-surface-card dark:bg-surface-elevated shadow-sm border-ui-border dark:border-ui-border overflow-hidden !p-0">
            <div className="p-6 border-b border-ui-border dark:border-ui-border flex justify-between items-center bg-surface-base/50 dark:bg-surface-elevated/20">
              <h3 className="font-bold text-text-primary dark:text-white flex items-center gap-2">
                <History className="w-5 h-5 text-brand-600" />
                Lịch sử giao dịch ví
              </h3>
              <span className="text-xs font-semibold text-text-muted dark:text-text-muted">{txTotalCount} giao dịch</span>
            </div>

            <div className="divide-y divide-ui-border dark:divide-ui-border">
              {transactions.length === 0 ? (
                <div className="p-12 text-center text-text-muted dark:text-text-muted">
                  <History className="w-12 h-12 mx-auto mb-3 opacity-20" />
                  <p>Chưa có giao dịch nào.</p>
                </div>
              ) : (
                transactions.map((tx) => {
                  const isPositive = isCreditTransaction(tx.type);
                  return (
                    <div key={tx.id} className="p-4 sm:p-6 flex items-center justify-between hover:bg-surface-base dark:hover:bg-surface-elevated/50 transition-colors">
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${isPositive ? 'bg-emerald-100 dark:bg-emerald-900/30' : 'bg-rose-100 dark:bg-rose-900/30'}`}>
                          {getTransactionIcon(tx.type)}
                        </div>
                        <div>
                          <p className="font-semibold text-text-primary dark:text-white text-[15px]">
                            {getTransactionLabel(tx.type)}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-text-muted dark:text-text-muted">
                              {new Date(tx.createdAt).toLocaleString('vi-VN')}
                            </span>
                            {tx.note && (
                              <>
                                <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-surface-subtle" />
                                <span className="text-xs text-text-muted dark:text-text-muted line-clamp-1">{tx.note}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className={`font-bold text-[15px] ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-text-primary dark:text-white'}`}>
                          {isPositive ? '+' : '-'}{formatCurrency(tx.amount)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            {transactions.length < txTotalCount && (
              <div className="p-4 border-t border-ui-border dark:border-ui-border text-center">
                <Button variant="ghost" size="sm" onClick={loadMoreTransactions} isLoading={txIsLoading}>
                  Xem thêm
                </Button>
              </div>
            )}
          </Card>
        ) : (
          <Card className="bg-surface-card dark:bg-surface-elevated shadow-sm border-ui-border dark:border-ui-border overflow-hidden !p-0">
            <div className="p-6 border-b border-ui-border dark:border-ui-border flex justify-between items-center bg-surface-base/50 dark:bg-surface-elevated/20">
              <h3 className="font-bold text-text-primary dark:text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-brand-600" />
                Lịch sử yêu cầu rút tiền
              </h3>
            </div>

            <div className="divide-y divide-ui-border dark:divide-ui-border">
              {withdrawals.length === 0 ? (
                <div className="p-12 text-center text-text-muted dark:text-text-muted">
                  <CreditCard className="w-12 h-12 mx-auto mb-3 opacity-20" />
                  <p>Chưa có yêu cầu rút tiền nào.</p>
                </div>
              ) : (
                withdrawals.map((w) => (
                  <div key={w.id} className="p-4 sm:p-6 hover:bg-surface-base dark:hover:bg-surface-elevated/50 transition-colors space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-text-primary dark:text-white">#{w.id}</span>
                        <span className="text-xs text-text-muted">•</span>
                        <span className="text-xs text-text-muted dark:text-text-muted">
                          Yêu cầu lúc: {new Date(w.createdAt).toLocaleString('vi-VN')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${getStatusBadgeClass(w.status)}`}>
                          {getStatusText(w.status)}
                        </span>
                        {w.status === "Pending" && !w.externalTransactionRef && (
                          <button
                            onClick={() => handleCancelWithdrawal(w.id)}
                            className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700 hover:bg-red-200 transition-colors"
                          >
                            Hủy
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                      <div>
                        <p className="text-text-secondary dark:text-text-secondary text-sm">
                          Đến tài khoản: <span className="font-bold">{w.bankAccountNumber}</span> ({w.bankName})
                        </p>
                        {w.processNote && (
                          <p className="text-xs text-text-muted dark:text-text-muted mt-1 italic">
                            Ghi chú: {w.processNote}
                          </p>
                        )}
                        {w.externalTransactionRef && (
                          <p className="text-xs text-text-secondary dark:text-text-secondary mt-0.5">
                            Mã giao dịch ngân hàng: <span className="font-mono font-semibold">{w.externalTransactionRef}</span>
                          </p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-bold text-text-primary dark:text-white text-lg">
                          -{formatCurrency(w.amount)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        )}
      </div>

      {/* TopUp Modal */}
      <PayOsQrModal
        isOpen={payOsModal !== null}
        onClose={() => setPayOsModal(null)}
        payment={payOsModal?.payment ?? null}
        amount={payOsModal?.amount ?? 0}
        description={payOsModal?.description ?? ""}
        onPaid={() => void loadData()}
      />
      {isTopUpOpen && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <Card className="w-full max-w-md bg-surface-card dark:bg-surface-elevated shadow-xl border-ui-border dark:border-ui-border">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-text-primary dark:text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-brand-600" />
                Nạp tiền vào ví
              </h3>
              <button onClick={() => setIsTopUpOpen(false)} className="text-text-muted hover:text-text-secondary dark:hover:text-text-secondary">
                <XCircle className="w-6 h-6" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="text-sm font-semibold text-text-secondary dark:text-text-secondary mb-1.5 block">Số tiền cần nạp (VNĐ)</label>
                <input 
                  type="number" 
                  placeholder="VD: 500000" 
                  value={topUpAmount}
                  onChange={(e) => setTopUpAmount(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-ui-border dark:border-ui-border bg-surface-base dark:bg-surface-elevated px-4 py-3 text-text-primary dark:text-white outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[100000, 200000, 500000].map(amt => (
                  <button 
                    key={amt} 
                    onClick={() => setTopUpAmount(amt)}
                    className="py-2 text-sm font-medium rounded-lg border border-ui-border dark:border-ui-border text-text-secondary dark:text-text-secondary hover:border-brand-500 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/30 transition-colors"
                  >
                    {formatCurrency(amt)}
                  </button>
                ))}
              </div>
              
              <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-300 text-sm p-3 rounded-lg flex gap-2">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                <span>Thanh toán an toàn qua cổng PayOS bằng tính năng quét mã QR của mọi ứng dụng ngân hàng.</span>
              </div>
              
              <Button 
                onClick={handleTopUp}
                isLoading={isSubmittingTopUp}
                disabled={!topUpAmount || Number(topUpAmount) < 10000}
                className="w-full h-12 rounded-xl text-[15px] font-bold mt-4 shadow-md"
              >
                Tiếp tục thanh toán
              </Button>
            </div>
          </Card>
        </div>,
        document.body
      )}

      {/* Withdraw Modal */}
      {isWithdrawOpen && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <Card className="w-full max-w-md bg-surface-card dark:bg-surface-elevated shadow-xl border-ui-border dark:border-ui-border">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-text-primary dark:text-white flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-brand-600" />
                Yêu cầu rút tiền
              </h3>
              <button onClick={() => setIsWithdrawOpen(false)} className="text-text-muted hover:text-text-secondary dark:hover:text-text-secondary">
                <XCircle className="w-6 h-6" />
              </button>
            </div>
            
            <div className="space-y-4">
              {bankDetails?.bankAccountNumber && (
                <div className="bg-surface-base dark:bg-surface-elevated p-4 rounded-xl space-y-2 border border-ui-border dark:border-ui-border text-sm">
                  <p className="font-semibold text-text-primary dark:text-text-secondary mb-1">Rút về tài khoản nhận tiền:</p>
                  <p>Ngân hàng: <span className="font-bold uppercase text-text-primary dark:text-white">{bankDetails.bankName}</span></p>
                  <p>Số tài khoản: <span className="font-mono font-bold text-text-primary dark:text-white">{bankDetails.bankAccountNumber}</span></p>
                  <p>Chủ tài khoản: <span className="uppercase text-text-primary dark:text-white">{bankDetails.bankAccountHolderName}</span></p>
                </div>
              )}

              <div>
                <label className="text-sm font-semibold text-text-secondary dark:text-text-secondary mb-1.5 block">Số tiền rút (VNĐ)</label>
                <input
                  type="number"
                  placeholder={`Số tiền cần rút, tối thiểu ${formatCurrency(withdrawLimits.min)}`}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-ui-border dark:border-ui-border bg-surface-base dark:bg-surface-elevated px-4 py-3 text-text-primary dark:text-white outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                />
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="text-text-muted dark:text-text-muted">Số dư khả dụng:</span>
                <span className="font-bold text-text-primary dark:text-white">{formatCurrency(wallet?.balance || 0)}</span>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {[5000, 50000, 100000, 200000, 500000].map(amt => (
                  <button 
                    key={amt} 
                    onClick={() => setWithdrawAmount(amt)}
                    disabled={amt > (wallet?.balance || 0)}
                    className={`py-2 text-sm font-medium rounded-lg border transition-colors ${
                      amt > (wallet?.balance || 0)
                        ? "border-ui-border dark:border-ui-border text-slate-300 dark:text-text-muted cursor-not-allowed"
                        : "border-ui-border dark:border-ui-border text-text-secondary dark:text-text-secondary hover:border-brand-500 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/30"
                    }`}
                  >
                    {formatCurrency(amt)}
                  </button>
                ))}
              </div>

              {!withdrawAmount && (
                <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  Vui lòng nhập số tiền cần rút (tối thiểu {formatCurrency(withdrawLimits.min)}, tối đa {formatCurrency(withdrawLimits.max)})
                </p>
              )}
              {withdrawAmount && Number(withdrawAmount) < withdrawLimits.min && (
                <p className="text-xs text-rose-500 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  Số tiền rút tối thiểu là {formatCurrency(withdrawLimits.min)}
                </p>
              )}
              {withdrawAmount && Number(withdrawAmount) >= withdrawLimits.min && (wallet?.balance || 0) < Number(withdrawAmount) && (
                <p className="text-xs text-rose-500 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  Số dư không đủ. Còn thiếu {formatCurrency(Number(withdrawAmount) - (wallet?.balance || 0))}
                </p>
              )}

              <Button
                onClick={handleWithdraw}
                isLoading={isSubmittingWithdraw}
                disabled={!withdrawAmount || Number(withdrawAmount) < withdrawLimits.min || (wallet?.balance || 0) < Number(withdrawAmount)}
                className="w-full h-12 rounded-xl text-[15px] font-bold shadow-md"
              >
                Gửi yêu cầu rút tiền
              </Button>
            </div>
          </Card>
        </div>,
        document.body
      )}

      {/* Bank Info Modal */}
      {isBankModalOpen && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <Card className="w-full max-w-md bg-surface-card dark:bg-surface-elevated shadow-xl border-ui-border dark:border-ui-border">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-text-primary dark:text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-brand-600" />
                Cập nhật tài khoản nhận tiền
              </h3>
              <button onClick={() => setIsBankModalOpen(false)} className="text-text-muted hover:text-text-secondary dark:hover:text-text-secondary">
                <XCircle className="w-6 h-6" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="text-sm font-semibold text-text-secondary dark:text-text-secondary mb-1.5 block">Tên ngân hàng</label>
                <select 
                  value={bankName}
                  onChange={(e) => {
                    setBankName(e.target.value);
                    const bank = VIETNAM_BANKS.find(b => b.name === e.target.value);
                    if (bank) setBankBin(bank.bin);
                  }}
                  disabled={otpSent}
                  className="w-full rounded-xl border border-ui-border dark:border-ui-border bg-surface-base dark:bg-surface-elevated px-4 py-3 text-text-primary dark:text-white outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 disabled:opacity-60"
                >
                  <option value="">Chọn ngân hàng</option>
                  {VIETNAM_BANKS.map(bank => (
                    <option key={bank.code} value={bank.name}>{bank.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-sm font-semibold text-text-secondary dark:text-text-secondary mb-1.5 block">Số tài khoản</label>
                <input 
                  type="text" 
                  placeholder="Nhập số tài khoản ngân hàng" 
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value)}
                  disabled={otpSent}
                  className="w-full rounded-xl border border-ui-border dark:border-ui-border bg-surface-base dark:bg-surface-elevated px-4 py-3 text-text-primary dark:text-white outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="text-sm font-semibold text-text-secondary dark:text-text-secondary mb-1.5 block">Tên chủ tài khoản (Không dấu)</label>
                <input 
                  type="text" 
                  placeholder="VD: NGUYEN VAN A" 
                  value={bankAccountHolderName}
                  onChange={(e) => setBankAccountHolderName(e.target.value)}
                  disabled={otpSent}
                  className="w-full rounded-xl border border-ui-border dark:border-ui-border bg-surface-base dark:bg-surface-elevated px-4 py-3 text-text-primary dark:text-white outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="text-sm font-semibold text-text-secondary dark:text-text-secondary mb-1.5 block">Mã BIN ngân hàng (Tùy chọn)</label>
                <input 
                  type="text" 
                  placeholder="VD: 970422" 
                  value={bankBin}
                  onChange={(e) => setBankBin(e.target.value)}
                  disabled={otpSent}
                  className="w-full rounded-xl border border-ui-border dark:border-ui-border bg-surface-base dark:bg-surface-elevated px-4 py-3 text-text-primary dark:text-white outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 disabled:opacity-60"
                />
              </div>

              {!otpSent ? (
                <Button 
                  onClick={handleSendOtp}
                  isLoading={isSendingOtp}
                  disabled={!bankName || !bankAccountNumber || !bankAccountHolderName}
                  className="w-full h-12 rounded-xl text-[15px] font-bold mt-4 shadow-md flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  Gửi mã OTP xác thực
                </Button>
              ) : (
                <div className="space-y-4 pt-2 border-t border-ui-border dark:border-ui-border">
                  <div className="bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 text-sm p-3 rounded-lg flex gap-2">
                    <UserCheck className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>Hệ thống đã gửi một mã OTP gồm 6 chữ số vào email của bạn. Vui lòng kiểm tra và nhập bên dưới để hoàn tất cập nhật.</span>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-text-secondary dark:text-text-secondary mb-1.5 block">Mã xác thực OTP</label>
                    <input 
                      type="text" 
                      maxLength={6}
                      placeholder="Nhập mã OTP 6 số" 
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      className="w-full rounded-xl border border-ui-border dark:border-ui-border bg-surface-base dark:bg-surface-elevated px-4 py-3 text-center tracking-[0.5em] font-mono text-xl text-text-primary dark:text-white outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                    />
                  </div>

                  <div className="flex gap-3">
                    <Button 
                      variant="ghost"
                      onClick={() => setOtpSent(false)}
                      className="flex-1 h-12 rounded-xl text-text-secondary dark:text-text-secondary border border-ui-border dark:border-ui-border"
                    >
                      Quay lại
                    </Button>
                    <Button 
                      onClick={handleSaveBank}
                      isLoading={isSavingBank}
                      disabled={!otp || otp.length < 4}
                      className="flex-1 h-12 rounded-xl text-[15px] font-bold"
                    >
                      Xác nhận lưu
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>,
        document.body
      )}
    </div>
  );
}
