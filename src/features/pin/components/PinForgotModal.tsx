import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyRound } from "lucide-react";
import Button from "@/components/common/Button";
import PinDigitBoxes, { type PinDigitBoxesHandle } from "@/features/pin/components/PinDigitBoxes";
import { PIN_DIGIT_COUNT } from "@/features/pin/hooks/usePinReveal";
import { requestPinForgotOtp, resetPinForgot } from "@/features/pin/services/pinService";
import { getFriendlyPinMessage, getPinErrorCode, isOtpErrorCode } from "@/features/pin/services/pinErrorMessage";
import { maskEmail } from "@/features/pin/utils/maskEmail";
import { getAuthUser } from "@/features/auth/hooks/useAuth";

interface PinForgotModalProps {
  open: boolean;
  onClose: () => void;
  onResetDone: () => void;
}

type Step = "request-otp" | "enter-otp";

export default function PinForgotModal({ open, onClose, onResetDone }: PinForgotModalProps) {
  const { t } = useTranslation("accountSecurity");
  const [step, setStep] = useState<Step>("request-otp");
  const [otp, setOtp] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [otpHasError, setOtpHasError] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const newPinGroupRef = useRef<PinDigitBoxesHandle | null>(null);
  const confirmPinGroupRef = useRef<PinDigitBoxesHandle | null>(null);

  const email = getAuthUser()?.email ?? "";
  const emailLabel = email ? maskEmail(email) : t("pin.forgot.accountEmail");

  useEffect(() => {
    if (open) {
      setStep("request-otp");
      setOtp("");
      setNewPin("");
      setConfirmPin("");
      setErrorMessage(null);
      setOtpHasError(false);
      setInfoMessage(null);
      setSuccessMessage(null);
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

  if (!open) {
    return null;
  }

  const isResetFilled =
    otp.length === PIN_DIGIT_COUNT &&
    newPin.length === PIN_DIGIT_COUNT &&
    confirmPin.length === PIN_DIGIT_COUNT;

  async function handleRequestOtp() {
    if (isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    setInfoMessage(null);
    try {
      await requestPinForgotOtp();
      setInfoMessage(t("pin.forgot.otpSent", { email: emailLabel }));
      setStep("enter-otp");
    } catch (error) {
      setErrorMessage(getFriendlyPinMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResendOtp() {
    if (isResending) {
      return;
    }
    setIsResending(true);
    setErrorMessage(null);
    setInfoMessage(null);
    try {
      await requestPinForgotOtp();
      setInfoMessage(t("pin.forgot.resendInfo"));
    } catch (error) {
      setErrorMessage(getFriendlyPinMessage(error));
    } finally {
      setIsResending(false);
    }
  }

  async function handleReset(event: React.FormEvent) {
    event.preventDefault();
    if (!isResetFilled || isSubmitting) {
      if (!isResetFilled) {
        if (otp.length !== PIN_DIGIT_COUNT) {
          setErrorMessage(t("pin.forgot.errorOtp"));
          return;
        }
        setErrorMessage(t("pin.forgot.errorFill"));
      }
      return;
    }
    if (newPin !== confirmPin) {
      setErrorMessage(t("pin.forgot.errorMismatch"));
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    setOtpHasError(false);
    try {
      await resetPinForgot({ otpCode: otp, newPinCode: newPin });
      setSuccessMessage(t("pin.forgot.success"));
      setTimeout(() => onResetDone(), 1200);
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
        <div className="mb-1 flex items-center justify-center gap-2">
          <KeyRound className="h-5 w-5 text-brand-600 dark:text-brand-400" />
          <h2 className="text-lg font-semibold text-text-primary dark:text-text-primary">{t("pin.forgot.title")}</h2>
        </div>
        <p className="mb-4 text-center text-sm text-text-muted dark:text-text-muted">
          {step === "request-otp" ? t("pin.forgot.introRequest") : t("pin.forgot.introEnter")}
        </p>

        {step === "request-otp" && (
          <div className="space-y-4">
            <div className="rounded-lg bg-surface-base px-3 py-2 text-center text-sm text-text-secondary dark:bg-surface-elevated dark:text-text-secondary">
              {emailLabel}
            </div>

            {errorMessage !== null && (
              <p className="text-center text-sm font-medium text-red-600" role="alert">
                {errorMessage}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={onClose}>
                {t("pin.cancel")}
              </Button>
              <Button type="button" isLoading={isSubmitting} onClick={handleRequestOtp}>
                {t("pin.forgot.sendOtp")}
              </Button>
            </div>
          </div>
        )}

        {step === "enter-otp" && (
          <form onSubmit={handleReset} className="space-y-4">
            {infoMessage !== null && (
              <p
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-center text-sm font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                role="status"
                aria-live="polite"
              >
                {infoMessage}
              </p>
            )}
            <PinDigitBoxes
              label={t("pin.forgot.otpLabel")}
              value={otp}
              onChange={setOtp}
              onComplete={() => newPinGroupRef.current?.focusFirst()}
              hasError={otpHasError}
              autoFocusFirst={open}
              disabled={isSubmitting}
            />
            <p className="-mt-2 text-center text-xs text-text-muted dark:text-text-muted">
              {t("pin.forgot.otpValidity")}{" "}
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={isResending || isSubmitting}
                className="font-medium text-brand-600 hover:underline disabled:cursor-not-allowed disabled:opacity-60 dark:text-brand-400"
              >
                {isResending ? t("pin.forgot.resendSending") : t("pin.forgot.resend")}
              </button>
            </p>

            <PinDigitBoxes
              ref={newPinGroupRef}
              label={t("pin.forgot.newPin")}
              value={newPin}
              onChange={setNewPin}
              onComplete={() => confirmPinGroupRef.current?.focusFirst()}
              disabled={isSubmitting}
            />

            <PinDigitBoxes
              ref={confirmPinGroupRef}
              label={t("pin.forgot.confirmPin")}
              value={confirmPin}
              onChange={setConfirmPin}
              hasError={newPin.length === PIN_DIGIT_COUNT && confirmPin.length > 0 && newPin !== confirmPin}
              disabled={isSubmitting}
            />

            {newPin.length === PIN_DIGIT_COUNT &&
              confirmPin.length > 0 &&
              newPin !== confirmPin && (
                <p className="text-center text-sm font-medium text-red-600" role="alert">
                  {t("pin.forgot.errorMismatch")}
                </p>
              )}
            {errorMessage !== null && (
              <p className="text-center text-sm font-medium text-red-600" role="alert">
                {errorMessage}
              </p>
            )}
            {successMessage !== null && (
              <p className="text-center text-sm font-medium text-green-600" role="status">
                {successMessage}
              </p>
            )}

            <p className="text-center text-xs tabular-nums text-text-muted dark:text-text-muted">
              {t("pin.forgot.counter", {
                otp: otp.length,
                total: PIN_DIGIT_COUNT,
                pin: newPin.length,
                confirm: confirmPin.length,
              })}
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={onClose}>
                {t("pin.cancel")}
              </Button>
              <Button type="submit" isLoading={isSubmitting} disabled={!isResetFilled}>
                {t("pin.forgot.submit")}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
