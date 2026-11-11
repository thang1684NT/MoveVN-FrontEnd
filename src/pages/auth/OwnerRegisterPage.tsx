import { FormEvent, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import FormField from "@/components/common/FormField";
import PasswordField from "@/components/common/PasswordField";
import { showToast } from "@/components/common/toastStore";
import AuthLayout from "@/features/auth/components/AuthLayout";
import PromoTrapezoids from "@/components/home/PromoTrapezoids";
import { registerOwnerOnboarding } from "@/features/owner/services/ownerService";
import { getFriendlyAuthError } from "@/features/auth/utils/authErrors";
import { validateConfirmPassword, validateEmail, validateFullName, validatePassword, validatePhone } from "@/utils/validation";

type FormFields = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
};

type FormErrors = Partial<Record<keyof FormFields, string>>;

export default function OwnerRegisterPage() {
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const [form, setForm] = useState<FormFields>({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [apiError, setApiError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canSubmit = useMemo(
    () =>
      form.fullName.trim().length > 0 &&
      form.email.trim().length > 0 &&
      form.phone.trim().length > 0 &&
      form.password.length > 0 &&
      form.confirmPassword.length > 0 &&
      !isSubmitting,
    [form, isSubmitting],
  );

  function updateField<K extends keyof FormFields>(key: K, value: FormFields[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function validate() {
    const nextErrors: FormErrors = {
      fullName: validateFullName(form.fullName),
      email: validateEmail(form.email),
      phone: validatePhone(form.phone),
      password: validatePassword(form.password),
      confirmPassword: validateConfirmPassword(form.password, form.confirmPassword),
    };

    Object.keys(nextErrors).forEach((key) => {
      if (!nextErrors[key as keyof FormFields]) {
        delete nextErrors[key as keyof FormFields];
      }
    });

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApiError("");

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await registerOwnerOnboarding({
        ...form,
        email: form.email.trim(),
        phone: form.phone.trim(),
        fullName: form.fullName.trim(),
      });
      showToast({ type: "success", title: t("register.successTitle"), message: t("register.successMessage") });
      navigate(`/verify-email?email=${encodeURIComponent(form.email.trim())}&purpose=Register&from=/become-owner`, { replace: true });
    } catch (error) {
      setApiError(getFriendlyAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
    <AuthLayout title={t("ownerRegister.title")} description={t("ownerRegister.description")}>
      <form className="grid gap-4" onSubmit={handleSubmit} noValidate>
        {apiError ? <Alert variant="error">{apiError}</Alert> : null}

        <FormField
          autoComplete="name"
          error={errors.fullName}
          label={t("fields.fullName")}
          maxLength={200}
          name="fullName"
          onChange={(event) => updateField("fullName", event.target.value)}
          placeholder={t("placeholders.fullName")}
          value={form.fullName}
        />
        <FormField
          autoComplete="email"
          error={errors.email}
          label={t("fields.email")}
          maxLength={256}
          name="email"
          onChange={(event) => updateField("email", event.target.value)}
          placeholder={t("placeholders.email")}
          type="email"
          value={form.email}
        />
        <FormField
          autoComplete="tel"
          error={errors.phone}
          label={t("fields.phone")}
          maxLength={10}
          name="phone"
          onChange={(event) => updateField("phone", event.target.value)}
          placeholder={t("placeholders.phone")}
          type="tel"
          value={form.phone}
        />
        <PasswordField
          autoComplete="new-password"
          error={errors.password}
          helperText={t("register.passwordHelper")}
          label={t("fields.password")}
          name="password"
          onChange={(event) => updateField("password", event.target.value)}
          placeholder={t("placeholders.newPassword")}
          value={form.password}
        />
        <PasswordField
          autoComplete="new-password"
          error={errors.confirmPassword}
          label={t("fields.confirmPassword")}
          name="confirmPassword"
          onChange={(event) => updateField("confirmPassword", event.target.value)}
          placeholder={t("placeholders.confirmPassword")}
          value={form.confirmPassword}
        />

        <Button className="w-full" disabled={!canSubmit} isLoading={isSubmitting} size="lg" type="submit">
          {t("register.submit")}
        </Button>

        <p className="pt-2 text-center text-sm font-medium text-text-secondary">
          {t("register.hasAccount")}{" "}
          <Link className="font-bold text-app-purple hover:text-app-purple-deep transition-colors" replace to="/login">
            {t("register.loginNow")}
          </Link>
        </p>
      </form>
    </AuthLayout>
    <div className="overflow-x-clip bg-surface-card dark:bg-black">
      <PromoTrapezoids />
    </div>
    </>
  );
}
