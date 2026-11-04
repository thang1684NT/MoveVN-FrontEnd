import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Lock, ShieldCheck } from "lucide-react";
import Button from "@/components/common/Button";
import PinDigitBoxes from "@/features/pin/components/PinDigitBoxes";
import {
  PIN_DIGIT_COUNT,
  PIN_LOCKED_CODE,
  type VerifyPinResult,
} from "@/features/pin/hooks/usePinReveal";
import type { PinDocumentType } from "@/features/pin/types";
import { getFriendlyPinMessage } from "@/features/pin/services/pinErrorMessage";

export interface PinVerifyModalProps {
  documentType: PinDocumentType;
  open: boolean;
  onClose: () => void;
  onVerified: (pinCode: string) => Promise<VerifyPinResult>;
  onForgotPin?: () => void;
  lockoutSeconds: number | null;
  remainingAttempts: number | null;
  description?: string;
}

function formatCountdown(totalSeconds: number): string {
  const normalized = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(normalized / 60);
  const seconds = normalized % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export default function PinVerifyModal({
  documentType,
  open,
  onClose,
  onVerified,
  onForgotPin,
  lockoutSeconds,
  remainingAttempts,
  description,
}: PinVerifyModalProps) {
  const { t } = useTranslation("accountSecurity");
  const [pin, setPin] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null);

  const isLocked = lockoutSeconds !== null;
  const documentLabel = documentType === "CCCD" ? t("pin.documentCccd") : t("pin.documentGplx");
  const wasOpenRef = useRef(open);
  const wasLockedRef = useRef(isLocked);

  // Reset only on closed -> open transition. Must NOT depend on
  // remainingAttempts: the hook updates it after every failed verify and
  // re-running a reset here would wipe the error message just displayed.
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setPin("");
      setErrorMessage(null);
      setAttemptsLeft(remainingAttempts);
    }
    wasOpenRef.current = open;
  }, [open, remainingAttempts]);

  // Clear stale input/error whenever the view switches locked <-> verify.
  useEffect(() => {
    if (wasLockedRef.current !== isLocked) {
      setPin("");
      setErrorMessage(null);
      setAttemptsLeft(null);
    }
    wasLockedRef.current = isLocked;
  }, [isLocked]);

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

  function handlePinChange(next: string) {
    setPin(next);
    if (errorMessage !== null) {
      setErrorMessage(null);
      setAttemptsLeft(null);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pin.length !== PIN_DIGIT_COUNT || isSubmitting || isLocked) {
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const result = await onVerified(pin);
      if (result.ok) {
        setPin("");
        return;
      }
      setPin("");
      if (result.code === PIN_LOCKED_CODE) {
        return;
      }
      const remaining = result.remainingAttempts ?? remainingAttempts;
      setAttemptsLeft(remaining);
      setErrorMessage(
        remaining !== null && remaining > 0
          ? t("pin.verify.withAttempts", { message: result.message ?? t("pin.incorrect"), remaining })
          : (result.message ?? t("pin.incorrect")),
      );
    } catch (error) {
      setErrorMessage(getFriendlyPinMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-ui-border bg-surface-card p-6 shadow-xl dark:border-ui-border dark:bg-surface-elevated">
        {isLocked ? (
          <div className="text-center">
            <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400">
              <Lock className="h-5 w-5" />
            </span>
            <h2 className="text-lg font-semibold text-text-primary dark:text-text-primary">
              {t("pin.verify.lockedTitle")}
            </h2>
            <p className="mt-1 text-sm text-text-muted dark:text-text-muted">
              {t("pin.verify.lockedDescription")}
            </p>
            <p className="mt-4 text-sm font-medium text-text-secondary dark:text-text-secondary">{t("pin.verify.retryAfter")}</p>
            <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-text-primary dark:text-text-primary">
              {formatCountdown(lockoutSeconds ?? 0)}
            </p>
            <div className="mt-6 flex justify-end">
              <Button type="button" variant="secondary" onClick={onClose}>
                {t("pin.close")}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-1 flex items-center justify-center gap-2">
              <ShieldCheck className="h-5 w-5 text-brand-600 dark:text-brand-400" />
              <h2 className="text-lg font-semibold text-text-primary dark:text-text-primary">{t("pin.verify.title")}</h2>
            </div>
            <p className="mb-4 text-center text-sm text-text-muted dark:text-text-muted">
              {description ?? t("pin.verify.description", { document: documentLabel })}
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <PinDigitBoxes
                label={t("pin.verify.pinLabel")}
                value={pin}
                onChange={handlePinChange}
                hasError={errorMessage !== null}
                autoFocusFirst={open}
                disabled={isSubmitting}
                boxClassName="h-11 w-9 shrink-0 rounded-lg border text-center text-lg font-semibold outline-none transition focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500/25 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-surface-base"
              />

              <p className="text-center text-xs tabular-nums text-text-muted dark:text-text-muted">
                {t("pin.verify.counter", { current: pin.length, total: PIN_DIGIT_COUNT })}
              </p>

              {errorMessage !== null && (
                <p className="text-center text-sm font-medium text-red-600" role="alert">
                  {errorMessage}
                </p>
              )}

              {attemptsLeft !== null && attemptsLeft > 0 && errorMessage === null && (
                <p className="text-center text-xs text-text-muted dark:text-text-muted">
                  {t("pin.verify.attemptsLeft", { count: attemptsLeft })}
                </p>
              )}

              {onForgotPin !== undefined && (
                <p className="text-center">
                  <button
                    type="button"
                    onClick={onForgotPin}
                    className="text-sm text-brand-600 hover:underline dark:text-brand-400"
                  >
                    {t("pin.verify.forgot")}
                  </button>
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={onClose}>
                  {t("pin.cancel")}
                </Button>
                <Button
                  type="submit"
                  isLoading={isSubmitting}
                  disabled={pin.length !== PIN_DIGIT_COUNT}
                >
                  {t("pin.verify.confirm")}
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
