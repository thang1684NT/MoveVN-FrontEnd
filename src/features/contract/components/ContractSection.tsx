import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { CalendarPlus, Eye, FileSignature, FileText, Paperclip, PlusCircle, Send } from "lucide-react";
import Card from "@/components/ui/Card";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { showToast } from "@/components/common/toastStore";
import { getApiErrorMessage } from "@/services/apiClient";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import type { BookingResponse } from "@/features/booking/types";
import { createContract, downloadContractPdf, extendContract, getContractContent, getContractAudit, getContractsByBooking, requestSignOtp, sendForSigning, verifySignOtp, verifyViewPin, viewContractContent, type ContractAuditLogItem } from "@/features/contract/contractService";
import type { ContractContent, ContractItem } from "@/features/contract/types";
import ContractOtpModal from "@/features/contract/components/ContractOtpModal";
import ContractDrawer from "@/features/contract/components/ContractDrawer";
import PinVerifyModal from "@/features/pin/components/PinVerifyModal";
import PinSetupModal from "@/features/pin/components/PinSetupModal";
import PinForgotModal from "@/features/pin/components/PinForgotModal";
import { getPinStatus } from "@/features/pin/services/pinService";
import { getFriendlyPinMessage } from "@/features/pin/services/pinErrorMessage";
import { AppApiError } from "@/features/auth/services/authService";
import { MAX_PIN_ATTEMPTS, type VerifyPinResult } from "@/features/pin/hooks/usePinReveal";
import ExtendContractModal from "@/features/contract/components/ExtendContractModal";
import { getFormatLocale } from "@/i18n/formatLocale";
import ExtensionRequestPanel from "@/features/contract/components/ExtensionRequestPanel";
import "./contractList.css";

const statusLabelKeys: Record<string, string> = {
  Draft: "status.Draft",
  PendingSigning: "status.PendingSigning",
  Overdue: "status.Overdue",
  Active: "status.Active",
  Completed: "status.Completed",
  Cancelled: "status.Cancelled",
  Terminated: "status.Terminated",
  Superseded: "status.Superseded",
};

const statusColors: Record<string, string> = {
  Draft: "border-ui-border bg-surface-base text-text-secondary",
  PendingSigning: "border-amber-200 bg-amber-50 text-amber-700",
  Overdue: "border-rose-200 bg-rose-50 text-rose-700",
  Active: "border-emerald-200 bg-emerald-50 text-emerald-700",
  Completed: "border-blue-200 bg-blue-50 text-blue-700",
  Cancelled: "border-ui-border bg-surface-base text-text-muted",
  Terminated: "border-rose-200 bg-rose-50 text-rose-700",
  Superseded: "border-indigo-200 bg-indigo-50 text-indigo-700",
};

function formatDateTime(dateStr?: string) {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat(getFormatLocale(), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

const liveStatuses = ["Draft", "PendingSigning", "Overdue", "Active"];
const SIGN_OTP_TTL_MS = 10 * 60 * 1000;

function signOtpCacheKey(contractId: number, userId?: number) {
  return `movevn:contract-sign-otp:${userId ?? "anonymous"}:${contractId}`;
}

function hasUnexpiredSignOtp(contractId: number, userId?: number) {
  try {
    const key = signOtpCacheKey(contractId, userId);
    const sentAt = Number(sessionStorage.getItem(key));
    if (Number.isFinite(sentAt) && sentAt > 0 && Date.now() - sentAt < SIGN_OTP_TTL_MS) return true;
    sessionStorage.removeItem(key);
  } catch {
    // Storage may be unavailable; OTP requests still work without the client-side cache.
  }
  return false;
}

function rememberSignOtp(contractId: number, userId?: number) {
  try {
    sessionStorage.setItem(signOtpCacheKey(contractId, userId), String(Date.now()));
  } catch {
    // Storage may be unavailable; OTP requests still work without the client-side cache.
  }
}

function forgetSignOtp(contractId: number, userId?: number) {
  try {
    sessionStorage.removeItem(signOtpCacheKey(contractId, userId));
  } catch {
    // Ignore storage failures.
  }
}

export default function ContractSection({ booking, refreshToken = 0, onBookingChanged, readOnly = false, onContractsLoaded }: {
  booking: BookingResponse;
  refreshToken?: number;
  onBookingChanged?: () => void;
  readOnly?: boolean;
  onContractsLoaded?: (contracts: ContractItem[]) => void;
}) {
  const { t } = useTranslation("contract");
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedContractId = Number(searchParams.get("contractId"));
  const user = useAuthStore((s) => s.user);
  const [contracts, setContracts] = useState<ContractItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [pinTarget, setPinTarget] = useState<{ purpose: "view" | "download"; contract: ContractItem } | null>(null);
  const [pinSetupMode, setPinSetupMode] = useState(false);
  const [showForgotPin, setShowForgotPin] = useState(false);
  const [pinLockoutSeconds, setPinLockoutSeconds] = useState<number | null>(null);
  const [pinRemainingAttempts, setPinRemainingAttempts] = useState<number | null>(null);
  const [signTarget, setSignTarget] = useState<ContractItem | null>(null);
  const [signingId, setSigningId] = useState<number | null>(null);
  const [extendTarget, setExtendTarget] = useState<ContractItem | null>(null);
  const [content, setContent] = useState<ContractContent | null>(null);

  const isStaffOrAdmin = Boolean(user?.roles?.some((r) => r === "Staff" || r === "Admin"));
  useEffect(() => {
    if (!isStaffOrAdmin || !Number.isSafeInteger(linkedContractId) || linkedContractId <= 0) return;
    let active = true;
    void getContractContent(linkedContractId).then((detail) => {
      if (!active) return;
      if (detail.bookingId !== booking.id) throw new Error(t("toast.notBelong"));
      setContent(detail);
    }).catch((err) => {
      if (active) showToast({ type: "error", title: t("toast.openFailedTitle"), message: getApiErrorMessage(err, t("toast.notBelong")) });
    });
    return () => { active = false; };
  }, [linkedContractId, booking.id, isStaffOrAdmin, t]);
  const isBookingOwner = user?.userId === booking.ownerId;
  const canManage = !readOnly && (isStaffOrAdmin || isBookingOwner);
  const hasLive = contracts.some((c) => liveStatuses.includes(c.status));
  const creatableStatuses = ["Approved", "DepositPaid", "Confirmed"];
  const canCreate = !booking.restrictionCode && canManage && creatableStatuses.includes(booking.status) && !hasLive;

  const loadContracts = useCallback(async () => {
    setIsLoading(true);
    setLoadFailed(false);
    try {
      const items = await getContractsByBooking(booking.id);
      setContracts(items);
      onContractsLoaded?.(items);
    } catch {
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
    }
  }, [booking.id, onContractsLoaded]);

  useEffect(() => {
    void loadContracts();
    // refreshToken: trang cha tăng sau mỗi thao tác đổi booking (duyệt/hủy/quyết toán...)
    // để danh sách hợp đồng không bị cũ (vd duyệt tự tạo nháp mà UI vẫn hiện "chưa có").
  }, [loadContracts, refreshToken]);

  async function handleSign(contract: ContractItem) {
    // Mở hộp OTP chỉ sau khi server đã tạo và xếp mail gửi mã (tránh hiện hộp
    // trong lúc request còn chạy khiến người dùng tưởng chưa gửi).
    if (signingId !== null) return;
    setSigningId(contract.id);
    try {
      // Nháp cũ chưa gửi: gửi ký trước rồi mới xin OTP (gộp 2 bước thành 1 lần bấm).
      if (contract.status === "Draft") {
        await sendForSigning(contract.id);
        await loadContracts();
      }
      // Reopening the modal must reuse the still-valid code. Only request a new one
      // after the previous 10-minute OTP has expired (or via the explicit resend button).
      if (!hasUnexpiredSignOtp(contract.id, user?.userId)) {
        await requestSignOtp(contract.id);
        rememberSignOtp(contract.id, user?.userId);
      }
      setSignTarget(contract);
    } catch (err) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(err, t("toast.otpFailed")) });
      await loadContracts();
    } finally {
      setSigningId(null);
    }
  }

  function isParty(contract: ContractItem) {
    return user?.userId === contract.ownerId || user?.userId === contract.customerId;
  }

  function canSign(contract: ContractItem) {
    if (readOnly || booking.restrictionCode) return false;
    // Nháp cũ (Draft): bấm Ký là tự gửi rồi ký tiếp nên cho hiện nút luôn.
    if ((contract.status !== "PendingSigning" && contract.status !== "Draft") || !isParty(contract)) return false;
    if (user?.userId === contract.ownerId) return contract.ownerSignStatus !== "Signed";
    if (user?.userId === contract.customerId) return contract.customerSignStatus !== "Signed";
    return false;
  }

  async function handleCreate() {
    if (isCreating) return;
    setIsCreating(true);
    try {
      const created = await createContract(booking.id);
      showToast({ type: "success", title: t("toast.successTitle"), message: t("toast.createSuccess", { number: created.contractNumber, version: created.version }) });
      await loadContracts();
    } catch (err) {
      const message = getApiErrorMessage(err, t("toast.createFailed"));
      const code = (err as { response?: { data?: { code?: string } } })?.response?.data?.code;
      const alreadyExists = code === "CONTRACT_ALREADY_EXISTS";
      showToast({
        type: alreadyExists ? "info" : "error",
        title: alreadyExists ? t("toast.alreadyExistsTitle") : t("toast.errorTitle"),
        message: alreadyExists
          ? t("toast.alreadyExistsMessage")
          : message,
      });
      // Đồng bộ lại danh sách: có thể hợp đồng đã tồn tại (tự tạo khi duyệt/bấm 2 lần)
      // nên tải lại để hiện hợp đồng hiện có thay vì vẫn báo "chưa có".
      await loadContracts();
    } finally {
      setIsCreating(false);
    }
  }

  async function handleSendForSigning(contract: ContractItem) {
    setSendingId(contract.id);
    try {
      await sendForSigning(contract.id);
      showToast({ type: "success", title: t("toast.successTitle"), message: t("toast.sentForSigning") });
      await loadContracts();
    } catch (err) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(err, t("toast.sendFailed")) });
    } finally {
      setSendingId(null);
    }
  }

  async function openPinFlow(purpose: "view" | "download", contract: ContractItem) {
    setPinTarget({ purpose, contract });
    setShowForgotPin(false);
    try {
      const status = await getPinStatus();
      setPinLockoutSeconds(status.lockoutRemainingSeconds ?? null);
      setPinRemainingAttempts(
        status.failedPinAttempts > 0 ? Math.max(0, MAX_PIN_ATTEMPTS - status.failedPinAttempts) : null,
      );
      setPinSetupMode(!status.isPinSet);
    } catch {
      setPinSetupMode(true);
      setPinLockoutSeconds(null);
      setPinRemainingAttempts(null);
    }
  }

  function closePinFlow() {
    setPinTarget(null);
    setPinSetupMode(false);
    setShowForgotPin(false);
  }

  async function handlePinVerified(pinCode: string): Promise<VerifyPinResult> {
    const target = pinTarget;
    if (!target) {
      return { ok: false, message: t("toast.sessionExpired") };
    }
    try {
      if (target.purpose === "view") {
        const detail = await verifyViewPin(target.contract.id, pinCode);
        setContent(detail);
        void loadContracts();
      } else {
        await downloadContractPdf(target.contract.id, pinCode, "pin");
        showToast({ type: "success", title: t("toast.successTitle"), message: t("toast.pdfDownloaded") });
      }
      closePinFlow();
      setPinRemainingAttempts(null);
      return { ok: true };
    } catch (error) {
      const code = error instanceof AppApiError ? error.code : undefined;
      const message = getFriendlyPinMessage(error);
      let remaining: number | null = null;
      try {
        const status = await getPinStatus();
        setPinLockoutSeconds(status.lockoutRemainingSeconds ?? null);
        remaining =
          status.failedPinAttempts > 0
            ? Math.max(0, MAX_PIN_ATTEMPTS - status.failedPinAttempts)
            : null;
        setPinRemainingAttempts(remaining);
      } catch {
        // Giữ nguyên trạng thái lockout hiện tại khi không refresh được.
      }
      return { ok: false, code, message, remainingAttempts: remaining };
    }
  }

  async function handlePinSetupDone(pinCode: string): Promise<VerifyPinResult> {
    // PIN vừa được tạo từ chính giá trị này nên xác minh luôn, khỏi bắt nhập lại.
    const result = await handlePinVerified(pinCode);
    if (!result.ok) {
      setPinSetupMode(false);
    }
    return result;
  }

  async function handleView(contract: ContractItem) {
    if (isStaffOrAdmin) {
      try {
        const detail = await getContractContent(contract.id);
        setContent(detail);
        // Tải lại danh sách để nút Ký trong drawer tính đúng trạng thái mới nhất.
        void loadContracts();
      } catch (err) {
        showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(err, t("toast.openFailed")) });
      }
      return;
    }

    // Đã xác minh trong phiên này -> xem trực tiếp, không phải nhập lại PIN.
    try {
      const detail = await viewContractContent(contract.id);
      setContent(detail);
      void loadContracts();
      return;
    } catch {
      // Chưa có phiếu xem -> nhập mã PIN (không gửi OTP qua email nữa).
    }

    await openPinFlow("view", contract);
  }

  async function handleExtend(additionalDays: number) {
    if (!extendTarget) return;
    const created = await extendContract(extendTarget.id, additionalDays);
    showToast({
      type: "success",
      title: t("toast.successTitle"),
      message: t("toast.extendSuccess", { version: created.version }),
    });
    setExtendTarget(null);
    await loadContracts();
  }

  async function handleDownloadPdf(contract: ContractItem) {
    if (isStaffOrAdmin) {
      try {
        await downloadContractPdf(contract.id);
        return;
      } catch (err) {
        showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(err, t("toast.pdfFailed")) });
        return;
      }
    }

    // Có phiếu xem trong phiên -> tải ngay không cần PIN.
    try {
      await downloadContractPdf(contract.id, undefined, "grant");
      return;
    } catch {
      // Chưa có phiếu xem -> nhập mã PIN (không gửi OTP qua email nữa).
    }

    await openPinFlow("download", contract);
  }

  const contentContract = content ? contracts.find((c) => c.id === content.id) ?? null : null;
  const [audit, setAudit] = useState<ContractAuditLogItem[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const contentId = content?.id;

  useEffect(() => {
    if (contentId == null) {
      setAudit([]);
      return;
    }
    let active = true;
    setAuditLoading(true);
    getContractAudit(contentId)
      .then((items) => { if (active) setAudit(items); })
      .catch(() => { if (active) setAudit([]); })
      .finally(() => { if (active) setAuditLoading(false); });
    return () => { active = false; };
  }, [contentId]);

  return (
    <Card className="overflow-hidden p-0 border border-ui-border shadow-sm rounded-xl">
      <div className="bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4 border-b border-ui-border flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-brand-600" />
          <h2 className="text-base font-bold text-text-primary">{t("section.title")}</h2>
        </div>
        {canCreate && (
          <Button type="button" variant="primary" size="sm" onClick={handleCreate} isLoading={isCreating}>
            <PlusCircle className="h-4 w-4" />
            {t("section.create")}
          </Button>
        )}
      </div>

      <div className="p-5">
        {!readOnly && !booking.restrictionCode && <ExtensionRequestPanel
          booking={booking}
          refreshToken={refreshToken}
          onRequestsChanged={() => void loadContracts()}
          onBookingChanged={onBookingChanged}
        />}
        {isLoading ? (
          <div className="flex justify-center py-8">
            <LoadingSpinner className="h-6 w-6" />
          </div>
        ) : loadFailed ? (
          <div className="space-y-3"><p role="alert" className="text-sm text-text-secondary">{t("disputes:documents.loadFailed")}</p><Button variant="secondary" size="sm" onClick={() => void loadContracts()}>{t("disputes:documents.retry")}</Button></div>
        ) : contracts.length === 0 ? (
          <p className="text-sm text-text-muted italic">
            {t("section.empty")}
            {canCreate ? t("section.emptyCreateSuffix") : ""}
            {!readOnly && !creatableStatuses.includes(booking.status) ? t("section.emptyNotCreatableSuffix") : ""}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="contract-list w-full text-sm">
              <thead>
                <tr className="border-b border-ui-border text-left text-xs font-bold uppercase tracking-wider text-text-muted">
                  <th className="px-3 py-2.5">{t("section.columns.version")}</th>
                  <th className="px-3 py-2.5">{t("section.columns.status")}</th>
                  <th className="px-3 py-2.5">{t("section.columns.ownerSign")}</th>
                  <th className="px-3 py-2.5">{t("section.columns.customerSign")}</th>
                  <th className="px-3 py-2.5 text-center">{t("section.columns.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border">
                {contracts.map((contract) => {
                  const ownerSigned = contract.ownerSignStatus === "Signed";
                  const customerSigned = contract.customerSignStatus === "Signed";
                  return (
                    <tr key={contract.id} className="hover:bg-surface-base/60 transition align-top">
                      <td className="px-3 py-3">
                        <p className="font-bold text-text-primary">v{contract.version}</p>
                        <p className="text-xs text-text-muted">{contract.contractNumber}</p>
                        <p className="text-xs text-text-muted mt-0.5">{formatDateTime(contract.createdAt)}</p>
                      </td>
                      <td data-label={t("section.columns.status")} className="px-3 py-3">
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusColors[contract.status] ?? "border-ui-border bg-surface-base text-text-secondary"}`}>
                          {statusLabelKeys[contract.status] ? t(statusLabelKeys[contract.status]) : contract.status}
                        </span>
                        {contract.sentAt && (
                          <p className="text-xs text-text-muted mt-1">{t("section.sentAt", { date: formatDateTime(contract.sentAt) })}</p>
                        )}
                      </td>
                      <td data-label={t("section.columns.ownerSign")} className="px-3 py-3">
                        <span className={`text-sm font-semibold ${ownerSigned ? "text-emerald-700" : "text-text-muted"}`}>
                          {ownerSigned ? t("section.signed") : t("section.unsigned")}
                        </span>
                        {ownerSigned && <p className="text-xs text-text-muted">{formatDateTime(contract.ownerSignedAt)}</p>}
                      </td>
                      <td data-label={t("section.columns.customerSign")} className="px-3 py-3">
                        <span className={`text-sm font-semibold ${customerSigned ? "text-emerald-700" : "text-text-muted"}`}>
                          {customerSigned ? t("section.signed") : t("section.unsigned")}
                        </span>
                        {customerSigned && <p className="text-xs text-text-muted">{formatDateTime(contract.customerSignedAt)}</p>}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <div className="flex flex-col gap-2 justify-center items-center">
                          {(isParty(contract) || isStaffOrAdmin) && (
                            <Button type="button" variant="secondary" size="sm" onClick={() => handleView(contract)}>
                              <Eye className="h-4 w-4" />
                              {t("section.view")}
                            </Button>
                          )}
                          {!booking.restrictionCode && canManage && contract.status === "Draft" && !canSign(contract) && (
                            <Button type="button" variant="primary" size="sm" onClick={() => handleSendForSigning(contract)} isLoading={sendingId === contract.id}>
                              <Send className="h-4 w-4" />
                              {t("section.sendForSigning")}
                            </Button>
                          )}
                          {canSign(contract) && (
                            <Button type="button" variant="warning" size="sm" onClick={() => void handleSign(contract)} isLoading={signingId === contract.id}>
                              <FileSignature className="h-4 w-4" />
                              {t("section.sign")}
                            </Button>
                          )}
                          {canManage && contracts[contracts.length - 1]?.id === contract.id && (contract.status === "Active" || contract.status === "Overdue") && (
                            <Button type="button" variant="warning" size="sm" onClick={() => setExtendTarget(contract)}>
                              <CalendarPlus className="h-4 w-4" />
                              {t("section.extend")}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!isLoading && contracts.length === 0 && !isStaffOrAdmin && canManage && !canCreate && (
          <p className="mt-3 text-xs text-text-muted flex items-center gap-1.5">
            <Paperclip className="h-3.5 w-3.5" />
            {t("section.noteOnlyApproved")}
          </p>
        )}
      </div>

      {pinSetupMode ? (
        <PinSetupModal
          documentType="CCCD"
          open={pinTarget !== null}
          onClose={closePinFlow}
          onSetupDone={handlePinSetupDone}
          description={t("section.pinSetupDescription")}
        />
      ) : (
        <PinVerifyModal
          documentType="CCCD"
          open={pinTarget !== null && !showForgotPin}
          onClose={closePinFlow}
          onVerified={handlePinVerified}
          onForgotPin={() => setShowForgotPin(true)}
          lockoutSeconds={pinLockoutSeconds}
          remainingAttempts={pinRemainingAttempts}
          description={
            pinTarget
              ? t(pinTarget.purpose === "view" ? "section.pinViewDescription" : "section.pinDownloadDescription", {
                  number: pinTarget.contract.contractNumber,
                  version: pinTarget.contract.version,
                })
              : undefined
          }
        />
      )}

      <PinForgotModal
        open={showForgotPin}
        onClose={() => setShowForgotPin(false)}
        onResetDone={async () => {
          setShowForgotPin(false);
          try {
            const status = await getPinStatus();
            setPinLockoutSeconds(status.lockoutRemainingSeconds ?? null);
            setPinRemainingAttempts(
              status.failedPinAttempts > 0 ? Math.max(0, MAX_PIN_ATTEMPTS - status.failedPinAttempts) : null,
            );
          } catch {
            // Giữ nguyên trạng thái hiện tại.
          }
        }}
      />

      <ContractOtpModal
        isOpen={signTarget !== null}
        title={t("section.otpTitle")}
        description={
          signTarget
            ? t("section.otpDescriptionWithContract", { number: signTarget.contractNumber, version: signTarget.version })
            : t("section.otpDescription")
        }
        actionLabel={t("section.confirmSign")}
        onClose={() => setSignTarget(null)}
        onResend={async () => {
          await requestSignOtp(signTarget!.id);
          rememberSignOtp(signTarget!.id, user?.userId);
        }}
        onVerify={async (otp) => {
          await verifySignOtp(signTarget!.id, otp);
          forgetSignOtp(signTarget!.id, user?.userId);
          showToast({ type: "success", title: t("toast.successTitle"), message: t("toast.signSuccess") });
          setSignTarget(null);
          // Ký từ trong drawer xem thì đóng drawer để lộ bảng trạng thái mới.
          setContent(null);
          await loadContracts();
        }}
      />

      <ContractDrawer
        open={content !== null}
        title={content ? t("section.drawerTitle", { number: content.contractNumber, version: content.version }) : ""}
        content={content}
        canSign={contentContract ? canSign(contentContract) : false}
        signLoading={contentContract ? signingId === contentContract.id : false}
        audit={audit}
        auditLoading={auditLoading}
        onClose={() => {
          setContent(null);
          if (searchParams.has("contractId")) setSearchParams((params) => { params.delete("contractId"); return params; }, { replace: true });
        }}
        onDownloadPdf={() => { if (contentContract) void handleDownloadPdf(contentContract); }}
        onSign={() => { if (contentContract) void handleSign(contentContract); }}
      />

      <ExtendContractModal contract={extendTarget} onClose={() => setExtendTarget(null)} onSubmit={handleExtend} />
    </Card>
  );
}
