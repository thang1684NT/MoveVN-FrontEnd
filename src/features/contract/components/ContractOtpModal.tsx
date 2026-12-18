import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation("contract");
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
      setError(t("otp.errorLength"));
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      await onVerify(otp);
      resetState();
    } catch (err) {
      setError(getApiErrorMessage(err, t("otp.errorInvalid")));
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
      setError(getApiErrorMessage(err, t("otp.errorResend")));
    } finally {
      setIsResending(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} nested avoidKeyboard>
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-text-secondary">{description}</p>

        <OtpInput value={otp} onChange={setOtp} error={error} disabled={isSubmitting} />

        <p className="text-xs leading-relaxed text-text-muted">
          {t("otp.hint")}
        </p>

        {error ? <p className="text-xs text-rose-600 font-medium">{error}</p> : null}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Button type="button" variant="ghost" size="sm" onClick={handleResend} isLoading={isResending} disabled={resendIn > 0}>
            {resendIn > 0 ? t("otp.resendCountdown", { seconds: resendIn }) : t("otp.resend")}
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={isSubmitting}>
              {t("otp.cancel")}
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
