import { useEffect, useState } from "react";
import PayOsQrModal, { type PayOsQrPayment } from "@/features/payments/components/PayOsQrModal";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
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
import { formatWalletNote } from "@/features/wallets/walletNoteDisplay";
import { usePaymentStatusPolling } from "@/features/payments/hooks/usePaymentStatusPolling";
import { getFormatLocale } from "@/i18n/formatLocale";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Card from "@/components/ui/Card";
import { showToast } from "@/components/common/toastStore";
import { useSearchParams } from "react-router-dom";
import { findVietnamBank } from "@/features/owner/data/banks";
import BankLogo from "@/features/wallets/components/BankLogo";
import BankSelect from "@/features/wallets/components/BankSelect";
import { getWithdrawalLimits } from "@/features/systemConfig/configService";

function formatCurrency(amount: number) {
  return new Intl.NumberFormat(getFormatLocale(), { style: "currency", currency: "VND" }).format(amount);
}

function getTransactionIcon(isPositive: boolean) {
  return isPositive
    ? <ArrowDownLeft className="h-5 w-5 text-emerald-500" />
    : <ArrowUpRight className="h-5 w-5 text-rose-500" />;
}

function getTransactionLabel(type: string, t: Translate) {
  const map: Record<string, string> = {
    TopUp: "types.TopUp",
    BookingEarning: "types.BookingEarning",
    Refund: "types.Refund",
    PayoutReversal: "types.PayoutReversal",
    DisputeCompensation: "types.DisputeCompensation",
    PlatformFeeRevenue: "types.PlatformFeeRevenue",
    AdminAdjust: "types.AdminAdjust",
    BookingPayment: "types.BookingPayment",
    Withdrawal: "types.Withdrawal",
    Penalty: "types.Penalty",
    PlatformFee: "types.PlatformFee",
    BookingEarningReversal: "types.BookingEarningReversal",
  };
  const key = map[type];
  return key ? t(key) : formatTransactionType(type);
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

function getStatusText(status: string, t: Translate) {
  switch (status) {
    case "Pending": return t("status.Pending");
    case "NeedsManualReview": return t("status.NeedsManualReview");
    case "Approved": return t("status.Approved");
    case "Completed": return t("status.Completed");
    case "Rejected": return t("status.Rejected");
    case "Cancelled": return t("status.Cancelled");
    case "Failed": return t("status.Failed");
    default: return status;
  }
}

type Translate = ReturnType<typeof useTranslation>["t"];

export default function WalletPage() {
  const { t } = useTranslation("accountWallet");
  const [searchParams, setSearchParams] = useSearchParams();
  const activeRole = useAuthStore((state) => state.activeRole);
  const isOwner = activeRole === "Owner";

  const [wallet, setWallet] = useState<WalletDto | null>(null);
  const [transactions, setTransactions] = useState<WalletTransactionDto[]>([]);
  const [txTotalCount, setTxTotalCount] = useState(0);
  const [txPage, setTxPage] = useState(1);
  const [txIsLoading, setTxIsLoading] = useState(false);
  const [txDirection, setTxDirection] = useState<"all" | "credit" | "debit">("all");
  const [bankDetails, setBankDetails] = useState<OwnerBankDetailsDto | null>(null);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequestDto[]>([]);
  const [withdrawalPage, setWithdrawalPage] = useState(1);
  const [withdrawalTotal, setWithdrawalTotal] = useState(0);
  const [withdrawalLoading, setWithdrawalLoading] = useState(false);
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
  const [qrPayment, setQrPayment] = useState<PayOsQrPayment | null>(null);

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
  const [bankIdentity, setBankIdentity] = useState({ name: "", bin: "" });
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountHolderName, setBankAccountHolderName] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isSavingBank, setIsSavingBank] = useState(false);
  const selectedBank = findVietnamBank(bankIdentity.bin, bankIdentity.name);
  const savedBank = findVietnamBank(bankDetails?.bankBin, bankDetails?.bankName);
  const savedBankName = savedBank?.shortName ?? bankDetails?.bankName;

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [walletData, txData] = await Promise.all([
        getMyWallet(),
        getMyTransactions({ page: 1, pageSize: 20, direction: undefined })
      ]);
      setWallet(walletData);
      setTransactions(txData.items);
      setTxTotalCount(txData.totalCount);
      setTxPage(1);
      setTxDirection("all");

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
        setWithdrawalPage(1);
        setWithdrawalTotal(wData.totalCount);
      }
    } catch (err: any) {
      console.error("Wallet error:", err);
      setError(t("error"));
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
      const txData = await getMyTransactions({
        page: nextPage,
        pageSize: 20,
        direction: txDirection === "all" ? undefined : txDirection,
      });
      setTransactions(prev => [...prev, ...txData.items]);
      setTxTotalCount(txData.totalCount);
      setTxPage(nextPage);
    } catch {
      showToast({ type: "error", title: t("toasts.errorTitle"), message: t("loadMoreError") });
    } finally {
      setTxIsLoading(false);
    }
  };

  const loadMoreWithdrawals = async () => {
    if (withdrawalLoading) return;
    setWithdrawalLoading(true);
    try {
      const result = await getMyWithdrawals({ page: withdrawalPage + 1, pageSize: 20 });
      setWithdrawals(previous => [...new Map([...previous, ...result.items].map(item => [item.id, item])).values()]);
      setWithdrawalPage(withdrawalPage + 1);
      setWithdrawalTotal(result.totalCount);
    } catch { showToast({ type: "error", title: t("toasts.errorTitle"), message: t("loadMoreError") }); }
    finally { setWithdrawalLoading(false); }
  };

  const handleDirectionChange = async (direction: "all" | "credit" | "debit") => {
    if (direction === txDirection || txIsLoading) return;
    const previousDirection = txDirection;
    setTxDirection(direction);
    setTxIsLoading(true);
    try {
      const txData = await getMyTransactions({
        page: 1,
        pageSize: 20,
        direction: direction === "all" ? undefined : direction,
      });
      setTransactions(txData.items);
      setTxTotalCount(txData.totalCount);
      setTxPage(1);
    } catch {
      setTxDirection(previousDirection);
      showToast({ type: "error", title: t("toasts.errorTitle"), message: t("loadMoreError") });
    } finally {
      setTxIsLoading(false);
    }
  };

  usePaymentStatusPolling({
    refresh: loadData,
    successMessage: t("topUpSuccess"),
    checkingMessage: t("topUpChecking"),
  });

  const handleTopUp = async () => {
    if (isSubmittingTopUp) return;
    if (!topUpAmount || Number(topUpAmount) < 10000) {
      showToast({ type: "error", title: t("toasts.errorTitle"), message: t("topUpMinAmount") });
      return;
    }
    try {
      setIsSubmittingTopUp(true);
      const { createTopUpPaymentLink } = await import("@/features/payments/services/paymentService");
      const res = await createTopUpPaymentLink(Number(topUpAmount), window.location.href);
      setIsTopUpOpen(false);
      setQrPayment({ ...res, title: t("payments:qr.topUpTitle") });
    } catch (err) {
      showToast({ type: "error", title: t("paymentErrorTitle"), message: t("paymentErrorMessage") });
    } finally {
      setIsSubmittingTopUp(false);
    }
  };

  const handleWithdraw = async () => {
    if (!withdrawAmount || Number(withdrawAmount) < withdrawLimits.min) {
      showToast({ type: "error", title: t("toasts.withdrawErrorTitle"), message: t("toasts.wrongMin", { min: formatCurrency(withdrawLimits.min) }) });
      return;
    }
    if (Number(withdrawAmount) > withdrawLimits.max) {
      showToast({ type: "error", title: t("toasts.withdrawErrorTitle"), message: t("toasts.wrongMax", { max: formatCurrency(withdrawLimits.max) }) });
      return;
    }
    if (wallet && wallet.balance < Number(withdrawAmount)) {
      showToast({ type: "error", title: t("toasts.withdrawErrorTitle"), message: t("toasts.insufficient") });
      return;
    }
    try {
      setIsSubmittingWithdraw(true);
      await createWithdrawal(Number(withdrawAmount));
      showToast({ type: "success", title: t("toasts.successTitle"), message: t("toasts.withdrawSuccessMessage") });
      setIsWithdrawOpen(false);
      setWithdrawAmount("");
      await loadData();
    } catch (err: any) {
      const errMsg = err.response?.data?.errors?.[0] || err.response?.data?.message || t("toasts.withdrawError");
      showToast({ type: "error", title: t("toasts.errorTitle"), message: errMsg });
    } finally {
      setIsSubmittingWithdraw(false);
    }
  };

  const handleCancelWithdrawal = async (id: number) => {
    if (!window.confirm(t("toasts.cancelConfirm"))) return;
    try {
      await cancelWithdrawal(id);
      showToast({ type: "success", title: t("toasts.successTitle"), message: t("toasts.cancelSuccess") });
      await loadData();
    } catch (err: any) {
      const errMsg = err.response?.data?.errors?.[0] || err.response?.data?.message || t("toasts.cancelError");
      showToast({ type: "error", title: t("toasts.errorTitle"), message: errMsg });
    }
  };

  const handleSendOtp = async () => {
    if (!selectedBank || !bankAccountNumber.trim() || !bankAccountHolderName.trim()) {
      showToast({ type: "error", title: t("toasts.errorTitle"), message: t("toasts.bankMissing") });
      return;
    }
    try {
      setIsSendingOtp(true);
      await requestBankAccountOtp();
      setOtpSent(true);
      showToast({ type: "success", title: t("toasts.otpSentTitle"), message: t("toasts.otpSentMessage") });
    } catch (err: any) {
      showToast({ type: "error", title: t("toasts.errorTitle"), message: t("toasts.otpSendError") });
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleSaveBank = async () => {
    if (!selectedBank) {
      showToast({ type: "error", title: t("toasts.errorTitle"), message: t("toasts.bankMissing") });
      return;
    }
    if (!otp) {
      showToast({ type: "error", title: t("toasts.errorTitle"), message: t("toasts.otpMissing") });
      return;
    }
    try {
      setIsSavingBank(true);
      await verifyBankAccountOtp({
        otp,
        bankName: selectedBank.name,
        bankAccountNumber,
        bankAccountHolderName,
        bankBin: selectedBank.bin
      });
      showToast({ type: "success", title: t("toasts.successTitle"), message: t("toasts.bankSaved") });
      setIsBankModalOpen(false);
      setOtp("");
      setOtpSent(false);
      await loadData();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || t("toasts.otpVerifyError");
      showToast({ type: "error", title: t("toasts.errorTitle"), message: errMsg });
    } finally {
      setIsSavingBank(false);
    }
  };

  const openBankModal = () => {
    setBankIdentity({ name: bankDetails?.bankName ?? "", bin: bankDetails?.bankBin ?? "" });
    setBankAccountNumber(bankDetails?.bankAccountNumber ?? "");
    setBankAccountHolderName(bankDetails?.bankAccountHolderName ?? "");
    setOtp("");
    setOtpSent(false);
    setIsBankModalOpen(true);
  };

  if (loading) return <LoadingSpinner />;
  
  if (error) {
    return (
      <div className="mx-auto max-w-lg pt-10">
        <Alert variant="error" title={t("toasts.errorTitle")}>{error}</Alert>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <PayOsQrModal payment={qrPayment} onClose={() => setQrPayment(null)} onSettled={() => { setQrPayment(null); setTopUpAmount(""); void loadData(); }} />
      <div className="member-page-banner member-page-banner--stacked">
        <h1 className="text-2xl font-bold tracking-tight text-text-primary dark:text-white">{t("title")}</h1>
        <p className="text-text-muted dark:text-text-muted mt-1">{t("subtitle")}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-2 relative overflow-hidden !bg-brand-600 !border-none !p-0">
          <div className="absolute top-0 right-0 p-8 opacity-10">
            <WalletIcon className="w-48 h-48 text-white -rotate-12" />
          </div>
          <div className="relative z-10 p-8 flex flex-col h-full justify-between">
            <div>
              <p className="text-brand-100 font-medium text-sm mb-1">{t("availableBalance")}</p>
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
                {t("topUp")}
              </Button>
              {isOwner && (
                <div className="relative group">
                  <Button 
                    onClick={() => setIsWithdrawOpen(true)} 
                    disabled={!bankDetails?.bankAccountNumber}
                    className="bg-transparent text-white border border-white/30 hover:bg-white/10 font-bold px-6 py-2.5 rounded-xl transition-all disabled:opacity-50"
                  >
                    <CreditCard className="w-4 h-4 mr-2" />
                    {t("withdraw")}
                  </Button>
                  {!bankDetails?.bankAccountNumber && (
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-slate-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-50 shadow-lg">
                      {t("withdrawNeedBank")}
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
            <p className="text-sm font-medium text-text-muted dark:text-text-muted">{t("totalSpent")}</p>
            <p className="text-2xl font-bold text-text-primary dark:text-white mt-1">{formatCurrency(wallet?.totalSpent || 0)}</p>
          </div>
          <div className="h-px bg-surface-subtle dark:bg-surface-elevated" />
          <div>
            <p className="text-sm font-medium text-text-muted dark:text-text-muted">{t("totalEarned")}</p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{formatCurrency(wallet?.totalEarned || 0)}</p>
          </div>
          <p className="text-xs leading-5 text-text-secondary">{t("totalsNote")}</p>
        </Card>
      </div>

      {isOwner && (
        <Card className="p-6 bg-surface-card dark:bg-surface-elevated shadow-sm border-ui-border dark:border-ui-border">
          <dl className="mb-5 grid gap-4 border-b border-ui-border pb-5 sm:grid-cols-3">{[
            ["pendingWithdrawal", wallet?.pendingWithdrawalAmount], ["completedWithdrawal", wallet?.completedWithdrawalAmount], ["rentalIncome", wallet?.rentalIncome],
          ].map(([label, value]) => <div key={label}><dt className="text-xs text-text-secondary">{t(String(label))}</dt><dd className="mt-2 text-lg font-bold tabular-nums">{typeof value === "number" ? formatCurrency(value) : "—"}</dd></div>)}</dl>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <BankLogo bin={bankDetails?.bankBin} name={bankDetails?.bankName} className="h-12 w-16 rounded-xl" />
              <div>
                <h4 className="font-bold text-text-primary dark:text-white text-lg">{t("bankCard.title")}</h4>
                {bankDetails?.bankAccountNumber ? (
                  <div className="mt-1 text-text-secondary dark:text-text-secondary space-y-0.5">
                    <p className="font-medium text-text-primary dark:text-text-secondary">
                      {t("bankCard.bank")} <span className="font-bold uppercase">{savedBankName}</span>
                    </p>
                    <p className="text-sm text-text-muted dark:text-text-muted">
                      {t("bankCard.accountNumber")} <span className="font-mono text-text-primary dark:text-white font-bold">{bankDetails.bankAccountNumber}</span>
                    </p>
                    <p className="text-sm text-text-muted dark:text-text-muted">
                      {t("bankCard.holder")} <span className="uppercase font-semibold text-text-primary dark:text-text-secondary">{bankDetails.bankAccountHolderName}</span>
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-rose-500 mt-1 flex items-center gap-1">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {t("bankCard.notSet")}
                  </p>
                )}
              </div>
            </div>
            <Button 
              onClick={openBankModal} 
              variant="secondary"
              className="shrink-0 !bg-slate-100 hover:!bg-slate-200 !text-slate-700 dark:!bg-slate-800 dark:hover:!bg-slate-700 dark:!text-slate-200 font-semibold px-4 py-2 rounded-xl border-none"
            >
              {bankDetails?.bankAccountNumber ? t("bankCard.update") : t("bankCard.setup")}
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
              {t("tabs.transactions")}
            </button>
            <button 
              onClick={() => setSearchParams({ tab: "withdrawals" })}
              className={`pb-3 px-4 font-bold text-sm transition-all border-b-2 -mb-[2px] ${activeTab === "withdrawals" ? "border-brand-600 text-brand-600" : "border-transparent text-text-muted hover:text-text-primary dark:hover:text-text-secondary"}`}
            >
              {t("tabs.withdrawals")}
            </button>
          </div>
        )}

        {activeTab === "transactions" ? (
          <Card className="bg-surface-card dark:bg-surface-elevated shadow-sm border-ui-border dark:border-ui-border overflow-hidden !p-0">
            <div className="p-6 border-b border-ui-border dark:border-ui-border flex justify-between items-center bg-surface-base/50 dark:bg-surface-elevated/20">
              <h3 className="font-bold text-text-primary dark:text-white flex items-center gap-2">
                <History className="w-5 h-5 text-brand-600" />
                {t("tx.title")}
              </h3>
              <span className="text-xs font-semibold text-text-muted dark:text-text-muted">{t("tx.count", { count: txTotalCount })}</span>
            </div>

            <div className="px-6 py-3 border-b border-ui-border dark:border-ui-border flex flex-wrap items-center gap-2 bg-surface-base/30 dark:bg-surface-elevated/10">
              {(["all", "credit", "debit"] as const).map((dir) => {
                const active = txDirection === dir;
                const activeClass = dir === "credit"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : dir === "debit"
                    ? "bg-rose-600 text-white border-rose-600"
                    : "bg-brand-600 text-white border-brand-600";
                return (
                  <button
                    key={dir}
                    onClick={() => void handleDirectionChange(dir)}
                    disabled={txIsLoading && !active}
                    className={`rounded-full border px-3.5 py-1 text-xs font-bold transition-colors ${active ? activeClass : "border-ui-border bg-surface-card text-text-secondary hover:bg-surface-base dark:bg-surface-elevated dark:text-text-secondary disabled:opacity-50"}`}
                  >
                    {t(`tx.filter.${dir}`)}
                  </button>
                );
              })}
            </div>

            <div className="divide-y divide-ui-border dark:divide-ui-border">
              {transactions.length === 0 ? (
                <div className="p-12 text-center text-text-muted dark:text-text-muted">
                  <History className="w-12 h-12 mx-auto mb-3 opacity-20" />
                  <p>{t("tx.empty")}</p>
                </div>
              ) : (
                transactions.map((tx) => {
                  const isPositive = tx.amount >= 0;
                  return (
                    <div key={tx.id} className="p-4 sm:p-6 flex items-start sm:items-center justify-between gap-4 hover:bg-surface-base dark:hover:bg-surface-elevated/50 transition-colors">
                      <div className="flex items-start gap-4 min-w-0">
                        <div className={`mt-0.5 w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${isPositive ? 'bg-emerald-100 dark:bg-emerald-900/30' : 'bg-rose-100 dark:bg-rose-900/30'}`}>
                          {getTransactionIcon(isPositive)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-text-primary dark:text-white text-[15px]">
                              {getTransactionLabel(tx.type, t)}
                            </p>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${isPositive ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'}`}>
                              {isPositive ? t("tx.income") : t("tx.expense")}
                            </span>
                            {tx.status && <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${getStatusBadgeClass(tx.status)}`}>{getStatusText(tx.status, t)}</span>}
                          </div>
                          {tx.note && (
                            <p className="text-xs text-text-secondary dark:text-text-secondary mt-1 break-words">{formatWalletNote(tx.note, t)}</p>
                          )}
                          <p className="text-[11px] text-text-muted dark:text-text-muted mt-0.5">
                            {new Date(tx.createdAt).toLocaleString(getFormatLocale())}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className={`font-bold text-[15px] ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                          {isPositive ? '+' : ''}{formatCurrency(tx.amount)}
                        </p>
                        <p className="text-[11px] text-text-muted dark:text-text-muted mt-0.5">
                          {t("tx.balanceAfter", { amount: formatCurrency(tx.balanceAfter) })}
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
                  {t("tx.loadMore")}
                </Button>
              </div>
            )}
          </Card>
        ) : (
          <Card className="bg-surface-card dark:bg-surface-elevated shadow-sm border-ui-border dark:border-ui-border overflow-hidden !p-0">
            <div className="p-6 border-b border-ui-border dark:border-ui-border flex justify-between items-center bg-surface-base/50 dark:bg-surface-elevated/20">
              <h3 className="font-bold text-text-primary dark:text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-brand-600" />
                {t("withdrawals.title")}
              </h3>
            </div>

            <div className="divide-y divide-ui-border dark:divide-ui-border">
              {withdrawals.length === 0 ? (
                <div className="p-12 text-center text-text-muted dark:text-text-muted">
                  <CreditCard className="w-12 h-12 mx-auto mb-3 opacity-20" />
                  <p>{t("withdrawals.empty")}</p>
                </div>
              ) : (
                withdrawals.map((w) => (
                  <div key={w.id} className="p-4 sm:p-6 hover:bg-surface-base dark:hover:bg-surface-elevated/50 transition-colors space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-text-primary dark:text-white">#{w.id}</span>
                        <span className="text-xs text-text-muted">•</span>
                        <span className="text-xs text-text-muted dark:text-text-muted">
                          {t("withdrawals.requestedAt", { date: new Date(w.createdAt).toLocaleString(getFormatLocale()) })}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${getStatusBadgeClass(w.status)}`}>
                          {getStatusText(w.status, t)}
                        </span>
                        {w.status === "Pending" && !w.externalTransactionRef && (
                          <button
                            onClick={() => handleCancelWithdrawal(w.id)}
                            className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700 hover:bg-red-200 transition-colors"
                          >
                            {t("withdrawals.cancel")}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                      <div>
                        <p className="text-text-secondary dark:text-text-secondary text-sm">
                          {t("withdrawals.toAccount")} <span className="font-bold">{w.bankAccountNumber}</span> ({w.bankName})
                        </p>
                        {w.processNote && (
                          <p className="text-xs text-text-muted dark:text-text-muted mt-1 italic">
                            {t("withdrawals.note", { note: w.processNote })}
                          </p>
                        )}
                        {w.externalTransactionRef && (
                          <p className="text-xs text-text-secondary dark:text-text-secondary mt-0.5">
                            {t("withdrawals.bankRef")} <span className="font-mono font-semibold">{w.externalTransactionRef}</span>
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
            {withdrawals.length < withdrawalTotal && <div className="border-t border-ui-border p-4 text-center"><Button variant="ghost" size="sm" isLoading={withdrawalLoading} onClick={loadMoreWithdrawals}>{t("tx.loadMore")}</Button></div>}
          </Card>
        )}
      </div>

      {/* TopUp Modal */}
      {isTopUpOpen && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <Card className="w-full max-w-md bg-surface-card dark:bg-surface-elevated shadow-xl border-ui-border dark:border-ui-border">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-text-primary dark:text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-brand-600" />
                {t("topUpModal.title")}
              </h3>
              <button onClick={() => setIsTopUpOpen(false)} className="text-text-muted hover:text-text-secondary dark:hover:text-text-secondary">
                <XCircle className="w-6 h-6" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="text-sm font-semibold text-text-secondary dark:text-text-secondary mb-1.5 block">{t("topUpModal.amountLabel")}</label>
                <input 
                  type="number" 
                  placeholder={t("topUpModal.placeholder")} 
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
                <span>{t("topUpModal.secureNote")}</span>
              </div>
              
              <Button 
                onClick={handleTopUp}
                isLoading={isSubmittingTopUp}
                disabled={!topUpAmount || Number(topUpAmount) < 10000}
                className="w-full h-12 rounded-xl text-[15px] font-bold mt-4 shadow-md"
              >
                {t("topUpModal.submit")}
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
                {t("withdrawModal.title")}
              </h3>
              <button onClick={() => setIsWithdrawOpen(false)} className="text-text-muted hover:text-text-secondary dark:hover:text-text-secondary">
                <XCircle className="w-6 h-6" />
              </button>
            </div>
            
            <div className="space-y-4">
              {bankDetails?.bankAccountNumber && (
                <div className="bg-surface-base dark:bg-surface-elevated p-4 rounded-xl space-y-2 border border-ui-border dark:border-ui-border text-sm">
                  <div className="mb-1 flex items-center gap-3">
                    <BankLogo bin={bankDetails.bankBin} name={bankDetails.bankName} />
                    <p className="font-semibold text-text-primary dark:text-text-secondary">{t("withdrawModal.toAccount")}</p>
                  </div>
                  <p>{t("withdrawModal.bank")} <span className="font-bold uppercase text-text-primary dark:text-white">{savedBankName}</span></p>
                  <p>{t("withdrawModal.accountNumber")} <span className="font-mono font-bold text-text-primary dark:text-white">{bankDetails.bankAccountNumber}</span></p>
                  <p>{t("withdrawModal.holder")} <span className="uppercase text-text-primary dark:text-white">{bankDetails.bankAccountHolderName}</span></p>
                </div>
              )}

              <div>
                <label className="text-sm font-semibold text-text-secondary dark:text-text-secondary mb-1.5 block">{t("withdrawModal.amountLabel")}</label>
                <input
                  type="number"
                  placeholder={t("withdrawModal.placeholder", { min: formatCurrency(withdrawLimits.min) })}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-ui-border dark:border-ui-border bg-surface-base dark:bg-surface-elevated px-4 py-3 text-text-primary dark:text-white outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                />
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="text-text-muted dark:text-text-muted">{t("withdrawModal.available")}</span>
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
                  {t("withdrawModal.hintEnter", { min: formatCurrency(withdrawLimits.min), max: formatCurrency(withdrawLimits.max) })}
                </p>
              )}
              {withdrawAmount && Number(withdrawAmount) < withdrawLimits.min && (
                <p className="text-xs text-rose-500 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {t("withdrawModal.hintMin", { min: formatCurrency(withdrawLimits.min) })}
                </p>
              )}
              {withdrawAmount && Number(withdrawAmount) >= withdrawLimits.min && (wallet?.balance || 0) < Number(withdrawAmount) && (
                <p className="text-xs text-rose-500 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {t("withdrawModal.hintInsufficient", { missing: formatCurrency(Number(withdrawAmount) - (wallet?.balance || 0)) })}
                </p>
              )}

              <Button
                onClick={handleWithdraw}
                isLoading={isSubmittingWithdraw}
                disabled={!withdrawAmount || Number(withdrawAmount) < withdrawLimits.min || (wallet?.balance || 0) < Number(withdrawAmount)}
                className="w-full h-12 rounded-xl text-[15px] font-bold shadow-md"
              >
                {t("withdrawModal.submit")}
              </Button>
            </div>
          </Card>
        </div>,
        document.body
      )}

      {/* Bank Info Modal */}
      {isBankModalOpen && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <Card role="dialog" aria-modal="true" aria-labelledby="wallet-bank-title" className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto bg-surface-card dark:bg-surface-elevated shadow-xl border-ui-border dark:border-ui-border">
            <div className="flex items-center justify-between mb-6">
              <h3 id="wallet-bank-title" className="text-xl font-bold text-text-primary dark:text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-brand-600" />
                {t("bankModal.title")}
              </h3>
              <button onClick={() => setIsBankModalOpen(false)} className="text-text-muted hover:text-text-secondary dark:hover:text-text-secondary">
                <XCircle className="w-6 h-6" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label htmlFor="wallet-bank" className="text-sm font-semibold text-text-secondary dark:text-text-secondary mb-1.5 block">{t("bankModal.bankName")}</label>
                <BankSelect
                  id="wallet-bank"
                  name={selectedBank?.name ?? bankIdentity.name}
                  bin={selectedBank?.bin ?? bankIdentity.bin}
                  onChange={(bank) => {
                    setBankIdentity({ name: bank.name, bin: bank.bin });
                  }}
                  disabled={otpSent}
                />
              </div>

              <div>
                <label className="text-sm font-semibold text-text-secondary dark:text-text-secondary mb-1.5 block">{t("bankModal.accountNumber")}</label>
                <input 
                  type="text" 
                  placeholder={t("bankModal.accountPlaceholder")} 
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value)}
                  disabled={otpSent}
                  className="w-full rounded-xl border border-ui-border dark:border-ui-border bg-surface-base dark:bg-surface-elevated px-4 py-3 text-text-primary dark:text-white outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="text-sm font-semibold text-text-secondary dark:text-text-secondary mb-1.5 block">{t("bankModal.holder")}</label>
                <input 
                  type="text" 
                  placeholder={t("bankModal.holderPlaceholder")} 
                  value={bankAccountHolderName}
                  onChange={(e) => setBankAccountHolderName(e.target.value)}
                  disabled={otpSent}
                  className="w-full rounded-xl border border-ui-border dark:border-ui-border bg-surface-base dark:bg-surface-elevated px-4 py-3 text-text-primary dark:text-white outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 disabled:opacity-60"
                />
              </div>

              <div>
                <label htmlFor="wallet-bank-bin" className="text-sm font-semibold text-text-secondary dark:text-text-secondary mb-1.5 block">{t("bankModal.bin")}</label>
                <input 
                  id="wallet-bank-bin"
                  type="text" 
                  placeholder={t("bankModal.binPlaceholder")} 
                  value={selectedBank?.bin ?? bankIdentity.bin}
                  readOnly
                  aria-describedby="wallet-bank-bin-hint"
                  disabled={otpSent}
                  className="w-full rounded-xl border border-ui-border bg-surface-base px-4 py-3 font-mono text-text-muted outline-none dark:bg-surface-elevated disabled:opacity-60"
                />
                <p id="wallet-bank-bin-hint" className="mt-1.5 text-xs text-text-muted">{t("bankModal.binHint")}</p>
              </div>

              {!otpSent ? (
                <Button 
                  onClick={handleSendOtp}
                  isLoading={isSendingOtp}
                  disabled={!selectedBank || !bankAccountNumber.trim() || !bankAccountHolderName.trim()}
                  className="w-full h-12 rounded-xl text-[15px] font-bold mt-4 shadow-md flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  {t("bankModal.sendOtp")}
                </Button>
              ) : (
                <div className="space-y-4 pt-2 border-t border-ui-border dark:border-ui-border">
                  <div className="bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 text-sm p-3 rounded-lg flex gap-2">
                    <UserCheck className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{t("bankModal.otpNote")}</span>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-text-secondary dark:text-text-secondary mb-1.5 block">{t("bankModal.otpLabel")}</label>
                    <input 
                      type="text" 
                      maxLength={6}
                      placeholder={t("bankModal.otpPlaceholder")} 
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
                      {t("bankModal.back")}
                    </Button>
                    <Button 
                      onClick={handleSaveBank}
                      isLoading={isSavingBank}
                      disabled={!otp || otp.length < 4}
                      className="flex-1 h-12 rounded-xl text-[15px] font-bold"
                    >
                      {t("bankModal.confirm")}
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
