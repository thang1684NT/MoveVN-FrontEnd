import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff } from "lucide-react";
import Button from "@/components/common/Button";
import PinSetupModal from "@/features/pin/components/PinSetupModal";
import PinVerifyModal from "@/features/pin/components/PinVerifyModal";
import PinForgotModal from "@/features/pin/components/PinForgotModal";
import { usePinReveal } from "@/features/pin/hooks/usePinReveal";
import type { PinDocumentType, PinVehicleType } from "@/features/pin/types";

interface MaskedDocumentValueProps {
  documentType: PinDocumentType;
  value: string | null;
  vehicleType?: PinVehicleType;
  revealDisabled?: boolean;
  revealDisabledHint?: string;
}

export default function MaskedDocumentValue({
  documentType,
  value,
  vehicleType,
  revealDisabled = false,
  revealDisabledHint,
}: MaskedDocumentValueProps) {
  const { t } = useTranslation("accountSecurity");
  const [showForgot, setShowForgot] = useState(false);
  const {
    plaintext,
    isRevealed,
    secondsLeft,
    isModalOpen,
    isPinSet,
    mode,
    lockoutSeconds,
    remainingAttempts,
    openModal,
    closeModal,
    handleVerified,
    handleSetupDone,
    hide,
  } = usePinReveal(documentType, vehicleType);

  const eyeTitle = revealDisabled
    ? (revealDisabledHint ?? t("pin.masked.noData"))
    : (isPinSet ? t("pin.masked.reveal") : t("pin.masked.setupToReveal"));

  return (
    <span className="inline-flex items-center gap-2">
      {isRevealed && plaintext !== null ? (
        <>
          <span className="font-mono font-semibold text-text-primary dark:text-text-primary">{plaintext}</span>
          <span className="text-xs font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
            {t("pin.masked.showing", { seconds: secondsLeft })}
          </span>
          <Button variant="ghost" size="sm" onClick={hide} title={t("pin.masked.hide")} className="h-6 w-6 p-0">
            <EyeOff className="h-3.5 w-3.5" />
          </Button>
        </>
      ) : (
        <>
          <span className="font-mono text-text-secondary dark:text-text-secondary">{value ?? "••••••"}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={openModal}
            disabled={revealDisabled}
            title={eyeTitle}
            className="h-6 w-6 p-0"
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
        </>
      )}

      {mode === "setup" ? (
        <PinSetupModal
          documentType={documentType}
          open={isModalOpen}
          onClose={closeModal}
          onSetupDone={handleSetupDone}
        />
      ) : (
        <PinVerifyModal
          documentType={documentType}
          open={isModalOpen && !showForgot}
          onClose={closeModal}
          onVerified={handleVerified}
          onForgotPin={() => setShowForgot(true)}
          lockoutSeconds={lockoutSeconds}
          remainingAttempts={remainingAttempts}
        />
      )}

      <PinForgotModal
        open={showForgot}
        onClose={() => setShowForgot(false)}
        onResetDone={() => {
          setShowForgot(false);
          openModal();
        }}
      />
    </span>
  );
}
