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
import { setSession } from "@/features/auth/hooks/useAuth";
import { googleLogin, login } from "@/features/auth/services/authService";
import { getFriendlyAuthError } from "@/features/auth/utils/authErrors";
import { getDashboardPath } from "@/features/auth/utils/roleRedirect";
import { validateEmail } from "@/utils/validation";

type LoginErrors = {
  email?: string;
  password?: string;
};

function GoogleMark() {
  return (
    <svg aria-hidden="true" className="h-5 w-5 shrink-0" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.57 5.57 0 0 1-2.41 3.65v3.02h3.9c2.29-2.11 3.53-5.22 3.53-8.91Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.9-3.02c-1.08.73-2.47 1.16-4.03 1.16-3.1 0-5.73-2.09-6.66-4.92H1.29v3.13A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.34 14.31a7.2 7.2 0 0 1 0-4.62V6.56H1.29a12 12 0 0 0 0 10.88l4.05-3.13Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.35.61 4.6 1.8l3.42-3.42A11.97 11.97 0 0 0 12 0 12 12 0 0 0 1.29 6.56l4.05 3.13c.93-2.83 3.56-4.92 6.66-4.92Z"
      />
    </svg>
  );
}

export default function LoginPage() {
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
      navigate(fromState?.from?.pathname ?? getDashboardPath(result.user.roles), { replace: true });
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
      navigate(fromState?.from?.pathname ?? getDashboardPath(result.user.roles), { replace: true });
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
          className="h-12 rounded-xl border-slate-200 text-sm shadow-sm"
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
          className="h-12 rounded-xl border-slate-200 text-sm shadow-sm"
        />

        <div className="flex items-center justify-between gap-3 text-sm">
          <label className="inline-flex items-center gap-2 font-medium text-slate-600">
            <input
              checked={rememberMe}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              onChange={(event) => setRememberMe(event.target.checked)}
              type="checkbox"
            />
            Ghi nhớ đăng nhập
          </label>
          <Link className="font-semibold text-brand-700 hover:text-brand-800" to="/forgot-password">
            Quên mật khẩu?
          </Link>
        </div>

        <Button
          className="mt-1 h-12 w-full text-base shadow-xl shadow-brand-600/20"
          disabled={!canSubmit}
          isLoading={isSubmitting}
          size="lg"
          type="submit"
        >
          Đăng nhập
        </Button>

        <div className="my-1 flex items-center gap-5 text-sm font-medium text-slate-400">
          <span className="h-px flex-1 bg-slate-200" />
          <span>Hoặc tiếp tục với</span>
          <span className="h-px flex-1 bg-slate-200" />
        </div>

        {googleClientId ? (
          <div
            className={`relative h-12 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-slate-300 hover:shadow ${
              isSubmitting ? "pointer-events-none opacity-70" : ""
            }`}
          >
            {/* Giao diện nút Google tự vẽ — đồng bộ với UI MoveVN */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 inline-flex items-center justify-center gap-3 text-sm font-semibold text-slate-700"
            >
              {isSubmitting ? (
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600" />
              ) : (
                <GoogleMark />
              )}
              <span>Tiếp tục với Google</span>
            </div>
            {/*
              Nút thật của Google (trong suốt, hứng click) — vẫn dùng flow credential
              chuẩn nên backend giữ nguyên (nhận idToken).
              Truyền đủ width + logo_alignment, locale="vi" ở GoogleOAuthProvider
              để fix lỗi GSI: logo_alignment=undefined&width=undefined&locale=undefined.
            */}
            <div className="absolute inset-0 cursor-pointer opacity-0 [&>div]:!h-full [&>div]:!w-full [&iframe]:!h-full [&iframe]:!w-full">
              <GoogleLogin
                onSuccess={(credentialResponse) => handleGoogleCredentialSuccess(credentialResponse.credential)}
                onError={() => setApiError("Đăng nhập Google thất bại. Vui lòng thử lại.")}
                theme="outline"
                size="large"
                text="signin_with"
                shape="rectangular"
                width="400"
                logo_alignment="left"
                containerProps={{ style: { width: "100%", height: "100%" } }}
              />
            </div>
          </div>
        ) : (
          <div
            className="inline-flex h-12 items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-400"
            title="Thiếu VITE_GOOGLE_CLIENT_ID nên đăng nhập Google bị tắt"
          >
            Google (chưa cấu hình)
          </div>
        )}

        <p className="pt-2 text-center text-sm font-medium text-slate-600">
          Chưa có tài khoản?{" "}
          <Link className="font-bold text-app-purple hover:text-app-purple-deep transition-colors" to="/register">
            Đăng ký ngay
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
