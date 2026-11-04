import { FormEvent, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import FormField from "@/components/common/FormField";
import OtpInput from "@/components/common/OtpInput";
import { showToast } from "@/components/common/toastStore";
import AuthLayout from "@/features/auth/components/AuthLayout";
import { resendOtp, verifyOtp } from "@/features/auth/services/authService";
import type { OtpPurpose } from "@/features/auth/types";
import { getFriendlyAuthError } from "@/features/auth/utils/authErrors";
import { validateEmail, validateOtp } from "@/utils/validation";

export default function VerifyEmailPage() {
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [otp, setOtp] = useState("");
  const [emailError, setEmailError] = useState("");
  const [otpError, setOtpError] = useState("");
  const [apiError, setApiError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const purpose = (searchParams.get("purpose") as OtpPurpose | null) ?? "Register";
  const fromParam = searchParams.get("from");
  const canSubmit = useMemo(() => email.trim().length > 0 && otp.length === 6 && !isSubmitting, [email, otp, isSubmitting]);

  function validate() {
    const nextEmailError = validateEmail(email);
    const nextOtpError = validateOtp(otp);
    setEmailError(nextEmailError);
    setOtpError(nextOtpError);
    return !nextEmailError && !nextOtpError;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApiError("");

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);
    try {
      await verifyOtp({ email: email.trim(), otp, purpose });
      showToast({ type: "success", title: t("verify.successTitle"), message: t("verify.successMessage") });
      navigate(fromParam ? "/login" : "/login", { state: fromParam ? { from: { pathname: fromParam } } : undefined, replace: true });
    } catch (error) {
      setApiError(getFriendlyAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResendOtp() {
    const nextEmailError = validateEmail(email);
    setEmailError(nextEmailError);
    setApiError("");
    if (nextEmailError) {
      return;
    }

    setIsResending(true);
    try {
      await resendOtp({ email: email.trim(), purpose });
      showToast({ type: "success", title: t("verify.resendTitle"), message: t("verify.resendMessage") });
    } catch (error) {
      setApiError(getFriendlyAuthError(error));
    } finally {
      setIsResending(false);
    }
  }

  return (
    <AuthLayout title={t("verify.title")} description={t("verify.description")}>
      <form className="grid gap-4" onSubmit={handleSubmit} noValidate>
        {apiError ? <Alert variant="error">{apiError}</Alert> : null}
        <FormField
          autoComplete="email"
          error={emailError}
          label={t("fields.email")}
          name="email"
          onChange={(event) => setEmail(event.target.value)}
          placeholder={t("placeholders.email")}
          type="email"
          value={email}
        />
        <OtpInput disabled={isSubmitting} error={otpError} onChange={setOtp} value={otp} />

        <Button className="w-full" disabled={!canSubmit} isLoading={isSubmitting} size="lg" type="submit">
          {t("verify.submit")}
        </Button>
        <Button isLoading={isResending} onClick={handleResendOtp} type="button" variant="secondary">
          {t("verify.resendOtp")}
        </Button>

        <p className="text-center text-sm text-text-secondary">
          {t("verify.alreadyVerified")}{" "}
          <Link className="font-semibold text-brand-700 hover:text-brand-800" replace to="/login">
            {t("verify.login")}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
