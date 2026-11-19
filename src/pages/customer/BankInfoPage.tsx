import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Building, CheckCircle, CreditCard, Landmark, Mail, ShieldCheck, User } from "lucide-react";
import Button from "@/components/common/Button";
import FormField from "@/components/common/FormField";
import { Skeleton } from "@/components/common/Skeleton";
import { showToast } from "@/components/common/toastStore";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { getRefreshToken, setSession, useAuthStore } from "@/features/auth/hooks/useAuth";
import { refreshSession } from "@/features/auth/services/authService";
import { VIETNAM_BANKS } from "@/features/owner/data/banks";
import { useOwnerApplication } from "@/features/owner/hooks/useOwnerApplication";
import {
  getBankAccountDetails,
  requestBankAccountOtp,
  verifyBankAccountOtp,
} from "@/features/wallets/services/walletService";

type ApiErrorLike = {
  message?: string;
  response?: {
    data?: {
      message?: string;
    };
  };
};

function getErrorMessage(error: unknown, fallback: string) {
  const apiError = error as ApiErrorLike;
  return apiError.response?.data?.message ?? apiError.message ?? fallback;
}

const inputClassName =
  "mt-1 h-11 w-full rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm text-text-secondary outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:bg-surface-base disabled:text-text-muted";

export default function BankInfoPage() {
  const { t } = useTranslation("accountVerification");
  const navigate = useNavigate();
  const location = useLocation();
  const isOwnerWizard = location.pathname.startsWith("/become-owner/");
  const user = useAuthStore((state) => state.user);
  const isOwner = user?.roles?.includes("Owner") ?? false;

  const { application, handleBankUpdate, error: wizardError, refetch } = useOwnerApplication(isOwner ? null : "bank");

  const [selectedBank, setSelectedBank] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolderName, setAccountHolderName] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [success, setSuccess] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        if (isOwner) {
          const bankDetails = await getBankAccountDetails();
          if (bankDetails) {
            setSelectedBank(bankDetails.bankName ?? "");
            setAccountNumber(bankDetails.bankAccountNumber ?? "");
            setAccountHolderName(bankDetails.bankAccountHolderName ?? "");
          }
        } else if (application) {
          setSelectedBank(application.bankName ?? "");
          setAccountNumber(application.bankAccountNumber ?? "");
          setAccountHolderName(application.bankAccountHolderName ?? "");
        }
      } catch (err) {
        console.error("Failed to load bank info", err);
      } finally {
        setInitialLoading(false);
      }
    }

    if (isOwner || application) {
      void loadData();
    }
  }, [isOwner, application]);

  async function handleSendOtp() {
    if (!selectedBank || !accountNumber.trim() || !accountHolderName.trim()) {
      showToast({ type: "error", title: t("bank.toastMissingInfoTitle"), message: t("bank.toastMissingInfoMessage") });
      return;
    }

    try {
      setIsSendingOtp(true);
      setLocalError(null);
      await requestBankAccountOtp();
      setOtpSent(true);
      showToast({ type: "success", title: t("bank.toastOtpSentTitle"), message: t("bank.toastOtpSentMessage") });
    } catch (err) {
      const errMsg = getErrorMessage(err, t("bank.toastOtpErrorFallback"));
      setLocalError(errMsg);
      showToast({ type: "error", title: t("bank.toastOtpErrorTitle"), message: errMsg });
    } finally {
      setIsSendingOtp(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedBank || !accountNumber.trim() || !accountHolderName.trim()) return;

    if (isOwner) {
      if (!otp.trim()) {
        showToast({ type: "error", title: t("bank.toastOtpMissingTitle"), message: t("bank.toastOtpMissingMessage") });
        return;
      }

      try {
        setIsSaving(true);
        setLocalError(null);
        setSuccess(false);
        const bankBin = VIETNAM_BANKS.find((bank) => bank.name === selectedBank)?.bin || "";
        await verifyBankAccountOtp({
          bankAccountHolderName: accountHolderName.trim(),
          bankAccountNumber: accountNumber.trim(),
          bankBin: bankBin || undefined,
          bankName: selectedBank,
          otp,
        });
        setSuccess(true);
        setOtp("");
        setOtpSent(false);
        showToast({ type: "success", title: t("bank.toastSavedTitle"), message: t("bank.toastSavedOwnerMessage") });
        setTimeout(() => setSuccess(false), 3000);
      } catch (err) {
        const errMsg = getErrorMessage(err, t("bank.otpVerifyFallback"));
        setLocalError(errMsg);
        showToast({ type: "error", title: t("bank.toastSaveErrorTitle"), message: errMsg });
      } finally {
        setIsSaving(false);
      }
      return;
    }

    try {
      setIsSaving(true);
      setLocalError(null);
      setSuccess(false);
      const updated = await handleBankUpdate(selectedBank, accountNumber.trim(), accountHolderName.trim());
      await refetch();
      if (updated?.isOwner) {
        const refreshToken = getRefreshToken();
        if (refreshToken) {
          try {
            const refreshed = await refreshSession(refreshToken);
            setSession({ token: refreshed.token, user: refreshed.user });
          } catch {
            // The owner role is active on the server; the next sign-in refreshes the local session.
          }
        }
        navigate("/account", { replace: true });
        return;
      }
      if (isOwnerWizard) {
        navigate("/become-owner", { replace: true });
        return;
      }
      setSuccess(true);
      showToast({ type: "success", title: t("bank.toastSavedTitle"), message: t("bank.toastSavedCustomerMessage") });
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setLocalError(getErrorMessage(err, t("bank.customerSaveFallback")));
    } finally {
      setIsSaving(false);
    }
  }

  const isValid = Boolean(selectedBank && accountNumber.trim() && accountHolderName.trim() && (!isOwner || otp.trim()));
  const displayError = localError || (isOwner ? null : wizardError);

  if (initialLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <Skeleton className="h-32 rounded-md" />
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-28 rounded-md" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-md" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <button
        type="button"
        onClick={() => navigate("/account")}
        className="inline-flex items-center gap-2 text-sm font-semibold text-text-secondary transition hover:text-text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        {t("bank.back")}
      </button>

      <DashboardHeader
        eyebrow={t("bank.eyebrow")}
        title={t("bank.title")}
        description={t("bank.description")}
      />

      <div className="grid gap-4 md:grid-cols-3">
        {[
          { desc: t("bank.stepBankDescription"), icon: Building, label: t("bank.stepBankLabel") },
          { desc: t("bank.stepAccountDescription"), icon: CreditCard, label: t("bank.stepAccountLabel") },
          { desc: t("bank.stepHolderDescription"), icon: User, label: t("bank.stepHolderLabel") },
        ].map((step) => (
          <div key={step.label} className="rounded-md border border-ui-border bg-surface-card p-4 shadow-sm shadow-slate-950/5">
            <div className="flex items-center gap-3">
              <span className="rounded-md bg-brand-50 p-2 text-brand-700 ring-1 ring-brand-100">
                <step.icon className="h-5 w-5" />
              </span>
              <div>
                <p className="font-semibold text-text-primary">{step.label}</p>
                <p className="mt-1 text-sm text-text-muted">{step.desc}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {success ? (
        <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
          <CheckCircle className="h-4 w-4 shrink-0" />
          {t("bank.success")}
        </div>
      ) : null}

      {displayError ? <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{displayError}</div> : null}

      <SectionPanel
        title={t("bank.panelTitle")}
        description={isOwner ? t("bank.panelOwnerDescription") : t("bank.panelCustomerDescription")}
        action={<Landmark className="h-5 w-5 text-brand-700" />}
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <label htmlFor="bank" className="block text-sm font-semibold text-text-secondary">
            {t("bank.form.bankLabel")}
            <div className="relative">
              <Building className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <select
                id="bank"
                value={selectedBank}
                onChange={(event) => setSelectedBank(event.target.value)}
                className="mt-1 h-11 w-full rounded-md border border-ui-border-strong bg-surface-card pl-10 pr-3 text-sm text-text-secondary outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              >
                <option value="">{t("bank.form.selectBank")}</option>
                {VIETNAM_BANKS.map((bank) => (
                  <option key={bank.code} value={bank.name}>
                    {bank.name}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <div className="grid gap-5 md:grid-cols-2">
            <FormField
              label={t("bank.form.accountNumber")}
              name="accountNumber"
              value={accountNumber}
              onChange={(event) => setAccountNumber(event.target.value)}
              placeholder={t("bank.form.accountNumberPlaceholder")}
              leftIcon={<CreditCard className="h-4 w-4" />}
            />

            <FormField
              label={t("bank.form.holder")}
              name="accountHolderName"
              value={accountHolderName}
              onChange={(event) => setAccountHolderName(event.target.value)}
              placeholder={t("bank.form.holderPlaceholder")}
              leftIcon={<User className="h-4 w-4" />}
            />
          </div>

          {isOwner ? (
            <div className="rounded-md border border-ui-border bg-surface-base/70 p-4">
              <div className="mb-3 flex items-start gap-3">
                <span className="rounded-md bg-surface-card p-2 text-brand-700 ring-1 ring-slate-200">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-semibold text-text-primary">{t("bank.otp.title")}</p>
                  <p className="mt-1 text-sm leading-5 text-text-secondary">
                    {t("bank.otp.description")}
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                  <input
                    type="text"
                    placeholder={t("bank.otp.placeholder")}
                    value={otp}
                    onChange={(event) => setOtp(event.target.value)}
                    disabled={!otpSent}
                    className={`${inputClassName} mt-0 pl-10`}
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void handleSendOtp()}
                  isLoading={isSendingOtp}
                  disabled={!selectedBank || !accountNumber || !accountHolderName}
                  className="h-11 shrink-0"
                >
                  {otpSent ? t("bank.otp.resend") : t("bank.otp.send")}
                </Button>
              </div>
            </div>
          ) : null}

          <Button className="w-full" size="lg" disabled={!isValid} isLoading={isSaving}>
            <Landmark className="h-5 w-5" />
            {t("bank.submit")}
          </Button>
        </form>
      </SectionPanel>
    </div>
  );
}
