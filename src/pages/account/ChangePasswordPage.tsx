import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Lock } from "lucide-react";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import PasswordField from "@/components/common/PasswordField";
import { showToast } from "@/components/common/toastStore";
import { changePassword } from "@/features/auth/services/authService";
import { getFriendlyAuthError } from "@/features/auth/utils/authErrors";
import { validateConfirmPassword, validatePassword } from "@/utils/validation";

type ChangeErrors = {
  confirmPassword?: string;
  currentPassword?: string;
  newPassword?: string;
};

export default function ChangePasswordPage() {
  const { t } = useTranslation("accountSecurity");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<ChangeErrors>({});
  const [apiError, setApiError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validate() {
    const nextErrors: ChangeErrors = {
      currentPassword: currentPassword ? "" : t("password.currentRequired"),
      newPassword: validatePassword(newPassword, t("password.newLabel")),
      confirmPassword: validateConfirmPassword(newPassword, confirmPassword),
    };

    Object.keys(nextErrors).forEach((key) => {
      if (!nextErrors[key as keyof ChangeErrors]) {
        delete nextErrors[key as keyof ChangeErrors];
      }
    });

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApiError("");
    if (!validate()) {
      return;
    }

    setIsSubmitting(true);
    try {
      await changePassword({ currentPassword, newPassword, confirmPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast({ type: "success", title: t("password.successTitle"), message: t("password.successMessage") });
    } catch (error) {
      setApiError(getFriendlyAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <Link to="/account" className="mb-4 flex items-center gap-2 text-sm font-medium text-text-muted hover:text-text-primary">
        <ArrowLeft className="h-4 w-4" />
        {t("password.backOverview")}
      </Link>

      <div className="rounded-xl border border-ui-border bg-surface-card p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100">
            <Lock className="h-5 w-5 text-orange-600" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-text-primary">{t("password.title")}</h1>
            <p className="text-sm text-text-muted">{t("password.subtitle")}</p>
          </div>
        </div>

        <form className="space-y-5" onSubmit={handleSubmit} noValidate>
          {apiError ? <Alert variant="error">{apiError}</Alert> : null}
          <PasswordField
            autoComplete="current-password"
            error={errors.currentPassword}
            label={t("password.currentLabel")}
            name="currentPassword"
            onChange={(event) => setCurrentPassword(event.target.value)}
            value={currentPassword}
          />
          <PasswordField
            autoComplete="new-password"
            error={errors.newPassword}
            label={t("password.newLabel")}
            name="newPassword"
            onChange={(event) => setNewPassword(event.target.value)}
            value={newPassword}
          />
          <PasswordField
            autoComplete="new-password"
            error={errors.confirmPassword}
            label={t("password.confirmLabel")}
            name="confirmPassword"
            onChange={(event) => setConfirmPassword(event.target.value)}
            value={confirmPassword}
          />
          <div className="border-t border-ui-border pt-5">
            <Button className="w-full sm:w-auto" isLoading={isSubmitting} type="submit">
              {t("password.submit")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
