import { Eye, EyeOff } from "lucide-react";
import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

type PasswordFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  error?: string;
  helperText?: string;
  label: string;
  labelHidden?: boolean;
  leftIcon?: ReactNode;
};

export default function PasswordField({
  className = "",
  error,
  helperText,
  id,
  label,
  labelHidden = false,
  leftIcon,
  ...props
}: PasswordFieldProps) {
  const { t } = useTranslation("common");
  const [visible, setVisible] = useState(false);
  const generatedId = useId();
  const inputId = id ?? props.name ?? generatedId;
  const errorId = error ? `${inputId}-error` : undefined;
  const helperId = helperText ? `${inputId}-helper` : undefined;

  return (
    <div className="grid gap-1.5">
      <label className={labelHidden ? "sr-only" : "text-sm font-semibold text-text-primary"} htmlFor={inputId}>
        {label}
      </label>
      <div className="relative">
        {leftIcon ? <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-600">{leftIcon}</div> : null}
        <input
          id={inputId}
          type={visible ? "text" : "password"}
          aria-describedby={[errorId, helperId].filter(Boolean).join(" ") || undefined}
          aria-invalid={Boolean(error)}
          className={[
            "h-11 w-full rounded-md border bg-surface-card px-3 pr-11 text-sm text-text-primary outline-none transition",
            leftIcon ? "pl-10" : "",
            "placeholder:text-text-muted disabled:cursor-not-allowed disabled:bg-surface-subtle",
            "focus:border-brand-500 focus:ring-4 focus:ring-brand-100",
            error ? "border-rose-300 focus:border-rose-500 focus:ring-rose-100" : "border-ui-border",
            className,
          ].join(" ")}
          {...props}
        />
        <button
          type="button"
          aria-label={visible ? t("password.hide") : t("password.show")}
          className="absolute right-0 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-md text-text-muted transition hover:bg-surface-subtle hover:text-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {helperText ? (
        <p id={helperId} className="text-xs text-text-muted">
          {helperText}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
