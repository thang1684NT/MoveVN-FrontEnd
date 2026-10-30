import { FormEvent, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { LockKeyhole, Mail } from "lucide-react";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import FormField from "@/components/common/FormField";
import PasswordField from "@/components/common/PasswordField";
import { showToast } from "@/components/common/toastStore";
import AuthLayout from "@/features/auth/components/AuthLayout";
import { useAuthModal } from "@/features/auth/components/AuthModalContext";
import { setSession } from "@/features/auth/hooks/useAuth";
import { googleLogin, login } from "@/features/auth/services/authService";
import { getFriendlyAuthError } from "@/features/auth/utils/authErrors";
import { getDashboardPath } from "@/features/auth/utils/roleRedirect";
import { validateEmail } from "@/utils/validation";

type LoginErrors = {
  email?: string;
  password?: string;
};

export default function LoginPage() {
  const modal = useAuthModal();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [apiError, setApiError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const expired = searchParams.get("expired") === "1";

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

  async function handleGoogleCredentialSuccess(credential?: string) {
    if (!credential) {
      setApiError("Đăng nhập Google thất bại. Vui lòng thử lại.");
      return;
    }
    setApiError("");
    setIsSubmitting(true);
    try {
      // credential chính là Google ID token (JWT) — backend verify chữ ký + aud + exp + email_verified (C5-A).
      const result = await googleLogin(credential);
      setSession({ token: result.token, user: result.user });
      showToast({ type: "success", title: "Đăng nhập thành công", message: `Chào mừng ${result.user.fullName}.` });
      const fromState = location.state as { from?: { pathname?: string } } | null;
      navigate(fromState?.from?.pathname ?? modal?.returnTo ?? getDashboardPath(result.user.roles), { replace: true });
    } catch (error) {
      setApiError(getFriendlyAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  const canSubmit = useMemo(() => email.trim().length > 0 && password.length > 0 && !isSubmitting, [email, password, isSubmitting]);

  function validate() {
    const nextErrors: LoginErrors = {};
    nextErrors.email = validateEmail(email);
    if (!password) {
      nextErrors.password = "Vui lòng nhập mật khẩu.";
    }

    Object.keys(nextErrors).forEach((key) => {
      if (!nextErrors[key as keyof LoginErrors]) {
        delete nextErrors[key as keyof LoginErrors];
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
      const result = await login({ email: email.trim(), password });
      setSession({ token: result.token, user: result.user });
      showToast({ type: "success", title: "Đăng nhập thành công", message: `Chào mừng ${result.user.fullName}.` });

      const fromState = location.state as { from?: { pathname?: string } } | null;
      navigate(fromState?.from?.pathname ?? modal?.returnTo ?? getDashboardPath(result.user.roles), { replace: true });
    } catch (error) {
      setApiError(getFriendlyAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Đăng nhập" description="Chào mừng bạn quay lại MoveVN!">
      <form className="grid gap-4" onSubmit={handleSubmit} noValidate>
        {expired ? <Alert variant="warning">Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.</Alert> : null}
        {apiError ? <Alert variant="error">{apiError}</Alert> : null}

        <FormField
          autoComplete="email"
          error={errors.email}
          label="Email"
          labelHidden
          leftIcon={<Mail className="h-4 w-4" />}
          name="email"
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Nhập email của bạn"
          type="email"
          value={email}
          className="h-12 rounded-xl border-ui-border text-sm shadow-sm"
        />
        <PasswordField
          autoComplete="current-password"
          error={errors.password}
          label="Mật khẩu"
          labelHidden
          leftIcon={<LockKeyhole className="h-4 w-4" />}
          name="password"
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Nhập mật khẩu"
          value={password}
          className="h-12 rounded-xl border-ui-border text-sm shadow-sm"
        />

        <div className="flex items-center justify-between gap-3 text-sm">
          <label className="inline-flex items-center gap-2 font-medium text-text-secondary">
            <input
              checked={rememberMe}
              className="h-4 w-4 rounded border-ui-border-strong text-brand-600 focus:ring-brand-500"
              onChange={(event) => setRememberMe(event.target.checked)}
              type="checkbox"
            />
            Ghi nhớ đăng nhập
          </label>
          <Link className="font-semibold text-brand-700 hover:text-brand-800" replace to="/forgot-password">
            Quên mật khẩu?
          </Link>
        </div>

        <Button
          className="mt-1 h-12 w-full text-base shadow-xl "
          disabled={!canSubmit}
          isLoading={isSubmitting}
          size="lg"
          type="submit"
        >
          Đăng nhập
        </Button>

        <div className="my-1 flex items-center gap-5 text-sm font-medium text-text-muted">
          <span className="h-px flex-1 bg-surface-subtle" />
          <span>Hoặc tiếp tục với</span>
          <span className="h-px flex-1 bg-surface-subtle" />
        </div>

        {googleClientId ? (
          <div className={`flex justify-center ${isSubmitting ? "pointer-events-none opacity-70" : ""}`}>
            <GoogleLogin
              onSuccess={(credentialResponse) => handleGoogleCredentialSuccess(credentialResponse.credential)}
              onError={() => setApiError("Đăng nhập Google thất bại. Vui lòng thử lại.")}
              theme="outline"
              size="large"
              text="signin_with"
              shape="rectangular"
              width="260"
              logo_alignment="left"
            />
          </div>
        ) : (
          <div
            className="inline-flex h-12 items-center justify-center gap-3 rounded-xl border border-ui-border bg-surface-card text-sm font-semibold text-text-muted"
            title="Thiếu VITE_GOOGLE_CLIENT_ID nên đăng nhập Google bị tắt"
          >
            Google (chưa cấu hình)
          </div>
        )}

        <p className="pt-2 text-center text-sm font-medium text-text-secondary">
          Chưa có tài khoản?{" "}
          <Link className="font-bold text-app-purple hover:text-app-purple-deep transition-colors" replace to="/register">
            Đăng ký ngay
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
