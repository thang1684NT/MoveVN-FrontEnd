import { useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { getMyApplication, createApplication, uploadNationalId, updateBankInfo, submitApplication } from "@/features/owner/services/ownerService";
import { refreshSession } from "@/features/auth/services/authService";
import { getAuthUser, getRefreshToken, setSession } from "@/features/auth/hooks/useAuth";
import type { OwnerApplicationDto, OwnerWizardStep, NationalIdOcrResult } from "@/features/owner/types";

function nextStepToWizardStep(nextStep: string): OwnerWizardStep {
  switch (nextStep) {
    case "UploadNationalId": return "upload";
    case "BankInfo": return "bank-info";
    case "ReviewSubmit": return "review-submit";
    case "ManualReview": return "manual-review";
    case "NeedMoreInfo": return "pending";
    case "OwnerDashboard": return "owner-success";
    default: return "check-status";
  }
}

export function useOwnerApplication(stepParam?: string | null) {
  const { t } = useTranslation("users");
  const [application, setApplication] = useState<OwnerApplicationDto | null>(null);
  const [wizardStep, setWizardStep] = useState<OwnerWizardStep>("check-status");
  const [ocrResult, setOcrResult] = useState<NationalIdOcrResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const ensureApplication = useCallback(async (): Promise<OwnerApplicationDto | null> => {
    try {
      const app = await getMyApplication();
      if (app?.id && app.id > 0) return app;
    } catch {
      // no application exists
    }
    try {
      await createApplication();
      return await getMyApplication();
    } catch {
      return null;
    }
  }, []);

  const fetchApplication = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const app = await ensureApplication();
      setApplication(app);

      if (!app) {
        setWizardStep("check-status");
        return;
      }

      if (app.isOwner) {
        const refreshToken = getRefreshToken();
        if (refreshToken && !getAuthUser()?.roles.includes("Owner")) {
          try {
            const refreshed = await refreshSession(refreshToken);
            setSession({ token: refreshed.token, user: refreshed.user });
          } catch {
            // Owner access is already active on the server; refresh on the next request if needed.
          }
        }
        setWizardStep("already-owner");
        return;
      }

      if (stepParam === "upload") {
        setWizardStep("upload");
      } else if (stepParam === "bank") {
        setWizardStep("bank-info");
      } else {
        setWizardStep(nextStepToWizardStep(app.nextStep));
      }
    } catch {
      setApplication(null);
      setWizardStep("check-status");
    } finally {
      setIsLoading(false);
    }
  }, [stepParam, ensureApplication]);

  useEffect(() => {
    fetchApplication();
  }, [fetchApplication]);

  const refetch = useCallback(async () => {
    try {
      const app = await ensureApplication();
      setApplication(app);
      return app;
    } catch {
      return null;
    }
  }, [ensureApplication]);

  const handleOcrVerification = useCallback(
    async (frontImage: File) => {
      setIsLoading(true);
      setError(null);
      try {
        const formData = new FormData();
        formData.append("frontImage", frontImage);
        const result = await uploadNationalId(formData);
        setOcrResult(result);
        if (result.status === "Pending") {
          setWizardStep("pending");
        } else if (result.status === "Verified") {
          setWizardStep("success");
          const refreshToken = getRefreshToken();
          if (refreshToken) {
            try {
              const refreshed = await refreshSession(refreshToken);
              setSession({ token: refreshed.token, user: refreshed.user });
            } catch {
              // The verification result remains successful if role refresh is temporarily unavailable.
            }
          }
        }
        return result;
      } catch (err: unknown) {
        const msg = t("accountVerification:cccd.submitErrorMessage");
        setError(msg);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [t],
  );

  const handleBankUpdate = useCallback(
    async (bankName: string, bankAccountNumber: string, bankAccountHolderName: string) => {
      setIsLoading(true);
      setError(null);
      try {
        const result = await updateBankInfo({ bankName, bankAccountNumber, bankAccountHolderName });
        setApplication(result);
        setWizardStep(nextStepToWizardStep(result.nextStep));
        return result;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : t("becomeOwner.errors.bankUpdateFailed");
        setError(msg);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [t],
  );

  const handleSubmit = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await submitApplication();
      if (result.requiresTokenRefresh) {
        const rt = getRefreshToken();
        if (rt) {
          try {
            const refreshed = await refreshSession(rt);
            setSession({ token: refreshed.token, user: refreshed.user });
          } catch {
            // refresh silently fails — user can still see success, logout later
          }
        }
      }
      setWizardStep("owner-success");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("becomeOwner.errors.submitFailed");
      setError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  return {
    application,
    wizardStep,
    setWizardStep,
    ocrResult,
    isLoading,
    error,
    setError,
    refetch,
    handleOcrVerification,
    handleBankUpdate,
    handleSubmit,
  };
}
