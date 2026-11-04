import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import Button from "@/components/common/Button";
import PinDigitBoxes, { type PinDigitBoxesHandle } from "@/features/pin/components/PinDigitBoxes";
import { PIN_DIGIT_COUNT, type VerifyPinResult } from "@/features/pin/hooks/usePinReveal";
import { requestSetupPinOtp, setupPin } from "@/features/pin/services/pinService";
import { getFriendlyPinMessage, getPinErrorCode, isOtpErrorCode } from "@/features/pin/services/pinErrorMessage";
import { maskEmail } from "@/features/pin/utils/maskEmail";
import { getAuthUser } from "@/features/auth/hooks/useAuth";
import type { PinDocumentType } from "@/features/pin/types";

interface PinSetupModalProps {
  documentType: PinDocumentType;
  open: boolean;
  onClose: () => void;
  onSetupDone: (pinCode: string) => Promise<VerifyPinResult>;
  description?: string;
}

type SetupStep = "pin" | "otp";

const RESEND_COUNTDOWN_SECONDS = 60;

export default function PinSetupModal({ documentType, open, onClose, onSetupDone, description }: PinSetupModalProps) {
  const { t } = useTranslation("accountSecurity");
  const [step, setStep] = useState<SetupStep>("pin");
  const [pinCode, setPinCode] = useState("");
  const [confirmPinCode, setConfirmPinCode] = useState("");
  const [otp, setOtp] = useState("");
  const [showValue, setShowValue] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [otpHasError, setOtpHasError] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const confirmGroupRef = useRef<PinDigitBoxesHandle | null>(null);
  const [newGroupAutoFocus, setNewGroupAutoFocus] = useState(false);

  const email = getAuthUser()?.email ?? "";
  const documentLabel = documentType === "CCCD" ? t("pin.documentCccd") : t("pin.documentGplx");

  useEffect(() => {
    if (open) {
      setStep("pin");
      setPinCode("");
      setConfirmPinCode("");
      setOtp("");
      setShowValue(false);
      setErrorMessage(null);
      setOtpHasError(false);
      setInfoMessage(null);
      setResendSeconds(0);
      setNewGroupAutoFocus(true);
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (step !== "otp" || resendSeconds <= 0) {
      return;
    }
    const id = window.setTimeout(() => {
      setResendSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [step, resendSeconds]);

  if (!open) {
    return null;
  }

  const isPinFilled = pinCode.length === PIN_DIGIT_COUNT && confirmPinCode.length === PIN_DIGIT_COUNT;
  const hasMismatch =
    confirmPinCode.length > 0 &&
    pinCode.length === PIN_DIGIT_COUNT &&
    confirmPinCode !== pinCode.slice(0, confirmPinCode.length);

  function handleNewComplete() {
    confirmGroupRef.current?.focusFirst();
  }

  function handlePinChange(next: string) {
    setPinCode(next);
    if (errorMessage !== null && step === "pin") {
      setErrorMessage(null);
    }
  }

  function handleOtpChange(next: string) {
    setOtp(next);
    if (otpHasError) {
      setOtpHasError(false);
      setErrorMessage(null);
    }
  }

  async function handleContinue(event: React.FormEvent) {
    event.preventDefault();
    if (!isPinFilled || isSubmitting) {
      if (!isPinFilled) {
        setErrorMessage(t("pin.setup.errorFillBoth"));
      }
      return;
    }
    if (pinCode !== confirmPinCode) {
      setErrorMessage(t("pin.setup.errorMismatch"));
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await requestSetupPinOtp();
      setStep("otp");
      setResendSeconds(RESEND_COUNTDOWN_SECONDS);
    } catch (error) {
      setErrorMessage(getFriendlyPinMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    if (isResending || resendSeconds > 0) {
      return;
    }
    setIsResending(true);
    setErrorMessage(null);
    setInfoMessage(null);
    try {
      await requestSetupPinOtp();
      setResendSeconds(RESEND_COUNTDOWN_SECONDS);
      setInfoMessage(t("pin.setup.resendInfo"));
    } catch (error) {
      setErrorMessage(getFriendlyPinMessage(error));
    } finally {
      setIsResending(false);
    }
  }

  async function handleConfirm(event: React.FormEvent) {
    event.preventDefault();
    if (otp.length !== PIN_DIGIT_COUNT || isSubmitting) {
      if (otp.length !== PIN_DIGIT_COUNT) {
        setErrorMessage(t("pin.setup.errorOtp"));
      }
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    setOtpHasError(false);
    try {
      await setupPin({ pinCode, otp });
      await onSetupDone(pinCode);
    } catch (error) {
      setErrorMessage(getFriendlyPinMessage(error));
      if (isOtpErrorCode(getPinErrorCode(error))) {
        setOtpHasError(true);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-ui-border bg-surface-card p-6 shadow-xl dark:border-ui-border dark:bg-surface-elevated">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-brand-600 dark:text-brand-400" />
            <h2 className="text-lg font-semibold text-text-primary dark:text-text-primary">{t("pin.setup.title")}</h2>
          </div>
          {step === "pin" && (
            <button
              type="button"
              onClick={() => setShowValue((prev) => !prev)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-muted hover:bg-surface-subtle hover:text-text-secondary dark:hover:bg-surface-elevated"
              aria-label={showValue ? t("pin.setup.hidePin") : t("pin.setup.showPin")}
              title={showValue ? t("pin.setup.hidePin") : t("pin.setup.showPin")}
            >
              {showValue ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          )}
        </div>

        {step === "pin" && (
          <>
            <p className="mb-4 text-sm text-text-muted dark:text-text-muted">
              {description ?? t("pin.setup.intro", { document: documentLabel })}
            </p>

            <form onSubmit={handleContinue} className="space-y-5">
              <PinDigitBoxes
                label={t("pin.setup.newPin")}
                value={pinCode}
                onChange={handlePinChange}
                onComplete={handleNewComplete}
                showValue={showValue}
                autoFocusFirst={open && newGroupAutoFocus}
                disabled={isSubmitting}
              />

              <PinDigitBoxes
                ref={confirmGroupRef}
                label={t("pin.setup.confirmPin")}
                value={confirmPinCode}
                onChange={setConfirmPinCode}
                showValue={showValue}
                hasError={hasMismatch}
                disabled={isSubmitting}
              />

              {hasMismatch && (
                <p className="text-center text-sm font-medium text-red-600" role="alert">
                  {t("pin.setup.errorMismatch")}
                </p>
              )}
              {errorMessage !== null && (
                <p className="text-center text-sm font-medium text-red-600" role="alert">
                  {errorMessage}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={onClose}>
                  {t("pin.cancel")}
                </Button>
                <Button type="submit" variant="primary" isLoading={isSubmitting} disabled={!isPinFilled}>
                  {t("pin.setup.continue")}
                </Button>
              </div>
            </form>
          </>
        )}

        {step === "otp" && (
          <>
            <p className="mb-4 text-center text-sm text-text-muted dark:text-text-muted">
              {t("pin.setup.otpSent", { email: maskEmail(email) })}
            </p>

            <form onSubmit={handleConfirm} className="space-y-4">
              <PinDigitBoxes
                label={t("pin.setup.otpLabel")}
                value={otp}
                onChange={handleOtpChange}
                hasError={otpHasError}
                autoFocusFirst={open}
                disabled={isSubmitting}
              />
              <p className="-mt-2 text-center text-xs text-text-muted dark:text-text-muted">
                {t("pin.setup.otpValidity")}{" "}
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={isResending || isSubmitting || resendSeconds > 0}
                  className="font-medium text-brand-600 hover:underline disabled:cursor-not-allowed disabled:opacity-60 dark:text-brand-400"
                >
                  {isResending
                    ? t("pin.setup.resendSending")
                    : resendSeconds > 0
                      ? t("pin.setup.resendCountdown", { seconds: resendSeconds })
                      : t("pin.setup.resend")}
                </button>
              </p>

              {infoMessage !== null && (
                <p className="text-center text-sm text-text-secondary dark:text-text-secondary">{infoMessage}</p>
              )}
              {errorMessage !== null && (
                <p className="text-center text-sm font-medium text-red-600" role="alert">
                  {errorMessage}
                </p>
              )}

              <p className="text-center text-xs tabular-nums text-text-muted dark:text-text-muted">
                {t("pin.setup.otpCounter", { current: otp.length, total: PIN_DIGIT_COUNT })}
              </p>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={onClose}>
                  {t("pin.cancel")}
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={isSubmitting}
                  disabled={otp.length !== PIN_DIGIT_COUNT}
                >
                  {t("pin.setup.confirmSubmit")}
                </Button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
