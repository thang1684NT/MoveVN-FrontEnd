import { useEffect, useState } from "react";
import Modal from "@/components/common/Modal";
import Button from "@/components/common/Button";
import OtpInput from "@/components/common/OtpInput";
import { getApiErrorMessage } from "@/services/apiClient";

type ContractOtpModalProps = {
  isOpen: boolean;
  title: string;
  description: string;
  actionLabel: string;
  onClose: () => void;
  onVerify: (otp: string) => Promise<void>;
  onResend: () => Promise<void>;
};

export default function ContractOtpModal({
  isOpen,
  title,
  description,
  actionLabel,
  onClose,
  onVerify,
  onResend,
}: ContractOtpModalProps) {
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    setResendIn(60);
    const timer = setInterval(() => {
      setResendIn((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  function resetState() {
    setOtp("");
    setError("");
    setIsSubmitting(false);
    setIsResending(false);
  }

  async function handleVerify() {
    if (!otp || otp.length < 6) {
      setError("Vui lòng nhập đủ 6 chữ số OTP.");
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      await onVerify(otp);
      resetState();
    } catch (err) {
      setError(getApiErrorMessage(err, "Mã OTP không hợp lệ hoặc đã hết hạn."));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    if (resendIn > 0) return;
    setError("");
    setIsResending(true);
    try {
      await onResend();
      setResendIn(60);
    } catch (err) {
      setError(getApiErrorMessage(err, "Không thể gửi lại OTP. Vui lòng thử lại sau."));
    } finally {
      setIsResending(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title}>
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-text-secondary">{description}</p>

        <OtpInput value={otp} onChange={setOtp} error={error} disabled={isSubmitting} />

        <p className="text-xs leading-relaxed text-text-muted">
          Mã thường đến trong khoảng 1 phút. Không thấy mail? Kiểm tra cả mục Spam/Quảng cáo. Mã có hiệu lực 10 phút.
        </p>

        {error ? <p className="text-xs text-rose-600 font-medium">{error}</p> : null}

        <div className="flex items-center justify-between pt-1">
          <Button type="button" variant="ghost" size="sm" onClick={handleResend} isLoading={isResending} disabled={resendIn > 0}>
            {resendIn > 0 ? `Gửi lại mã OTP (${resendIn}s)` : "Gửi lại mã OTP"}
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={isSubmitting}>
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleVerify}
              isLoading={isSubmitting}
              disabled={!otp || otp.length < 6}
            >
              {actionLabel}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
