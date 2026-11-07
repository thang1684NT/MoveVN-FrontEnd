import { useCallback, useEffect, useState } from "react";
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
import ExtensionRequestPanel from "@/features/contract/components/ExtensionRequestPanel";

const statusLabels: Record<string, string> = {
  Draft: "Soạn thảo",
  PendingSigning: "Chờ ký",
  Overdue: "Quá hạn",
  Active: "Đang hiệu lực",
  Completed: "Hoàn thành",
  Cancelled: "Đã hủy",
  Terminated: "Chấm dứt",
  Superseded: "Đã thay thế",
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
  return `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getFullYear()} ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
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

export default function ContractSection({ booking, refreshToken = 0, onBookingChanged }: {
  booking: BookingResponse;
  refreshToken?: number;
  onBookingChanged?: () => void;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedContractId = Number(searchParams.get("contractId"));
  const user = useAuthStore((s) => s.user);
  const [contracts, setContracts] = useState<ContractItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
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
      if (detail.bookingId !== booking.id) throw new Error("Hợp đồng không thuộc đơn đặt xe này.");
      setContent(detail);
    }).catch((err) => {
      if (active) showToast({ type: "error", title: "Không thể mở hợp đồng", message: getApiErrorMessage(err, "Hợp đồng không tồn tại hoặc không thuộc đơn đặt xe này.") });
    });
    return () => { active = false; };
  }, [linkedContractId, booking.id, isStaffOrAdmin]);
  const isBookingOwner = user?.userId === booking.ownerId;
  const canManage = isStaffOrAdmin || isBookingOwner;
  const hasLive = contracts.some((c) => liveStatuses.includes(c.status));
  const creatableStatuses = ["Approved", "DepositPaid", "Confirmed"];
  const canCreate = canManage && creatableStatuses.includes(booking.status) && !hasLive;

  const loadContracts = useCallback(async () => {
    setIsLoading(true);
    try {
      const items = await getContractsByBooking(booking.id);
      setContracts(items);
    } catch {
      setContracts([]);
    } finally {
      setIsLoading(false);
    }
  }, [booking.id]);

  useEffect(() => {
    void loadContracts();
    // refreshToken: trang cha tăng sau mỗi thao tác đổi booking (duyệt/hủy/quyết toán...)
    // để danh sách hợp đồng không bị cũ (vd duyệt tự tạo nháp mà UI vẫn hiện "chưa có").
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể gửi mã OTP lúc này. Vui lòng thử lại.") });
      await loadContracts();
    } finally {
      setSigningId(null);
    }
  }

  function isParty(contract: ContractItem) {
    return user?.userId === contract.ownerId || user?.userId === contract.customerId;
  }

  function canSign(contract: ContractItem) {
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
      showToast({ type: "success", title: "Thành công", message: `Đã tạo và gửi hợp đồng ${created.contractNumber} (v${created.version}). Hai bên kiểm tra email để ký OTP.` });
      await loadContracts();
    } catch (err) {
      const message = getApiErrorMessage(err, "Không thể tạo hợp đồng.");
      const alreadyExists = message.includes("đang soạn")
        || message.includes("chờ ký")
        || message.includes("đang hiệu lực");
      showToast({
        type: alreadyExists ? "info" : "error",
        title: alreadyExists ? "Đã có hợp đồng" : "Lỗi",
        message: alreadyExists
          ? "Booking này đã có hợp đồng (tự tạo lúc duyệt). Danh sách bên dưới vừa được cập nhật, bạn tiếp tục ký tại đó."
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
      showToast({ type: "success", title: "Thành công", message: "Hợp đồng đã được gửi để hai bên ký." });
      await loadContracts();
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể gửi hợp đồng.") });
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
      return { ok: false, message: "Phiên làm việc đã hết hạn. Vui lòng thử lại." };
    }
    try {
      if (target.purpose === "view") {
        const detail = await verifyViewPin(target.contract.id, pinCode);
        setContent(detail);
        void loadContracts();
      } else {
        await downloadContractPdf(target.contract.id, pinCode, "pin");
        showToast({ type: "success", title: "Thành công", message: "File PDF hợp đồng đã được tải xuống." });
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
        showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể mở hợp đồng.") });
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
      title: "Thành công",
      message: `Đã gia hạn hợp đồng, tạo phiên bản v${created.version}. Hai bên cần ký lại bằng OTP.`,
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
        showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể tải PDF hợp đồng.") });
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

  useEffect(() => {
    if (!content) {
      setAudit([]);
      return;
    }
    let active = true;
    setAuditLoading(true);
    getContractAudit(content.id)
      .then((items) => { if (active) setAudit(items); })
      .catch(() => { if (active) setAudit([]); })
      .finally(() => { if (active) setAuditLoading(false); });
    return () => { active = false; };
  }, [content?.id]);

  return (
    <Card className="overflow-hidden p-0 border border-ui-border shadow-sm rounded-xl">
      <div className="bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4 border-b border-ui-border flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-brand-600" />
          <h2 className="text-base font-bold text-text-primary">Hợp đồng thuê xe</h2>
        </div>
        {canCreate && (
          <Button type="button" variant="primary" size="sm" onClick={handleCreate} isLoading={isCreating}>
            <PlusCircle className="h-4 w-4" />
            Tạo hợp đồng
          </Button>
        )}
      </div>

      <div className="p-5">
        <ExtensionRequestPanel
          booking={booking}
          refreshToken={refreshToken}
          onRequestsChanged={() => void loadContracts()}
          onBookingChanged={onBookingChanged}
        />
        {isLoading ? (
          <div className="flex justify-center py-8">
            <LoadingSpinner className="h-6 w-6" />
          </div>
        ) : contracts.length === 0 ? (
          <p className="text-sm text-text-muted italic">
            Chưa có hợp đồng cho booking này (thường được tự tạo và gửi ký lúc duyệt).
            {canCreate ? " Nếu thiếu, bạn có thể tạo và gửi ký ngay tại đây." : ""}
            {!creatableStatuses.includes(booking.status) ? " Hợp đồng chỉ được tạo khi booking đã được duyệt (Approved) hoặc sau khi khách đã đặt cọc." : ""}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ui-border text-left text-xs font-bold uppercase tracking-wider text-text-muted">
                  <th className="px-3 py-2.5">Phiên bản</th>
                  <th className="px-3 py-2.5">Trạng thái</th>
                  <th className="px-3 py-2.5">Ký Bên A</th>
                  <th className="px-3 py-2.5">Ký Bên B</th>
                  <th className="px-3 py-2.5 text-center">Thao tác</th>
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
                      <td className="px-3 py-3">
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusColors[contract.status] ?? "border-ui-border bg-surface-base text-text-secondary"}`}>
                          {statusLabels[contract.status] ?? contract.status}
                        </span>
                        {contract.sentAt && (
                          <p className="text-xs text-text-muted mt-1">Gửi {formatDateTime(contract.sentAt)}</p>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <span className={`text-sm font-semibold ${ownerSigned ? "text-emerald-700" : "text-text-muted"}`}>
                          {ownerSigned ? "Đã ký" : "Chưa ký"}
                        </span>
                        {ownerSigned && <p className="text-xs text-text-muted">{formatDateTime(contract.ownerSignedAt)}</p>}
                      </td>
                      <td className="px-3 py-3">
                        <span className={`text-sm font-semibold ${customerSigned ? "text-emerald-700" : "text-text-muted"}`}>
                          {customerSigned ? "Đã ký" : "Chưa ký"}
                        </span>
                        {customerSigned && <p className="text-xs text-text-muted">{formatDateTime(contract.customerSignedAt)}</p>}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <div className="flex flex-col gap-2 justify-center items-center">
                          {(isParty(contract) || isStaffOrAdmin) && (
                            <Button type="button" variant="secondary" size="sm" onClick={() => handleView(contract)}>
                              <Eye className="h-4 w-4" />
                              Xem hợp đồng
                            </Button>
                          )}
                          {canManage && contract.status === "Draft" && !canSign(contract) && (
                            <Button type="button" variant="primary" size="sm" onClick={() => handleSendForSigning(contract)} isLoading={sendingId === contract.id}>
                              <Send className="h-4 w-4" />
                              Gửi để ký
                            </Button>
                          )}
                          {canSign(contract) && (
                            <Button type="button" variant="warning" size="sm" onClick={() => void handleSign(contract)} isLoading={signingId === contract.id}>
                              <FileSignature className="h-4 w-4" />
                              Ký hợp đồng
                            </Button>
                          )}
                          {canManage && contracts[contracts.length - 1]?.id === contract.id && (contract.status === "Active" || contract.status === "Overdue") && (
                            <Button type="button" variant="warning" size="sm" onClick={() => setExtendTarget(contract)}>
                              <CalendarPlus className="h-4 w-4" />
                              Gia hạn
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
            Hợp đồng chỉ được tạo khi booking đã được duyệt và chưa có hợp đồng đang hiệu lực.
          </p>
        )}
      </div>

      {pinSetupMode ? (
        <PinSetupModal
          documentType="CCCD"
          open={pinTarget !== null}
          onClose={closePinFlow}
          onSetupDone={handlePinSetupDone}
          description="Tạo mã PIN 6 chữ số để mở và tải hợp đồng thuê xe. Chỉ cần nhập một lần trong phiên đăng nhập."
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
              ? `Nhập mã PIN để ${pinTarget.purpose === "view" ? "mở nội dung" : "tải file PDF"} hợp đồng ${pinTarget.contract.contractNumber} (v${pinTarget.contract.version}). Chỉ ký hợp đồng mới gửi OTP qua email.`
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
        title="Ký hợp đồng thuê xe"
        description={`Mã OTP xác nhận ký hợp đồng${signTarget ? ` ${signTarget.contractNumber} (v${signTarget.version})` : ""} đã được gửi đến email của bạn. Ký qua OTP có giá trị pháp lý như chữ ký trực tiếp.`}
        actionLabel="Xác nhận ký"
        onClose={() => setSignTarget(null)}
        onResend={async () => {
          await requestSignOtp(signTarget!.id);
          rememberSignOtp(signTarget!.id, user?.userId);
        }}
        onVerify={async (otp) => {
          await verifySignOtp(signTarget!.id, otp);
          forgetSignOtp(signTarget!.id, user?.userId);
          showToast({ type: "success", title: "Thành công", message: "Bạn đã ký hợp đồng thành công." });
          setSignTarget(null);
          // Ký từ trong drawer xem thì đóng drawer để lộ bảng trạng thái mới.
          setContent(null);
          await loadContracts();
        }}
      />

      <ContractDrawer
        open={content !== null}
        title={content ? `Hợp đồng ${content.contractNumber} · v${content.version}` : ""}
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
