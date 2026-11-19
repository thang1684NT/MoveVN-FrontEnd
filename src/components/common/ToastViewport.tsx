import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useToastStore, type Toast, type ToastType } from "@/components/common/toastStore";
import { cn } from "@/utils/cn";
import "./toast.css";

const tones: Record<ToastType, { border: string; icon: string; bar: string }> = {
  success: { border: "border-success-border", icon: "text-success", bar: "bg-success" },
  error: { border: "border-danger-border", icon: "text-danger", bar: "bg-danger" },
  info: { border: "border-info-border", icon: "text-info", bar: "bg-info" },
};

const icons = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
};

export default function ToastViewport() {
  const { t } = useTranslation("common");
  const navigate = useNavigate();
  const toasts = useToastStore((state) => state.toasts);
  const dismissToast = useToastStore((state) => state.dismissToast);
  const pauseToast = useToastStore((state) => state.pauseToast);
  const resumeToast = useToastStore((state) => state.resumeToast);
  const [pausedId, setPausedId] = useState<string | null>(null);

  function pause(toast: Toast) {
    setPausedId(toast.id);
    pauseToast(toast.id);
  }

  function resume(toast: Toast) {
    setPausedId((current) => (current === toast.id ? null : current));
    resumeToast(toast.id);
  }

  function openTarget(toast: Toast) {
    if (toast.targetPath) navigate(toast.targetPath);
    dismissToast(toast.id);
  }

  return (
    <div
      className="pointer-events-none fixed left-4 right-4 top-4 z-toast flex flex-col items-stretch gap-3 sm:left-auto sm:w-[372px]"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon = icons[toast.type];
        const tone = tones[toast.type];
        const paused = pausedId === toast.id;
        return (
          <div
            key={toast.id}
            className={cn(
              "toast-card pointer-events-auto relative w-full overflow-hidden rounded-xl border bg-surface-elevated p-3.5 shadow-xl",
              tone.border,
            )}
            data-paused={paused}
            onMouseEnter={() => pause(toast)}
            onMouseLeave={() => resume(toast)}
            onFocus={() => pause(toast)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node)) resume(toast);
            }}
          >
            <div className="flex gap-3">
              <Icon className={cn("mt-0.5 h-5 w-5 flex-none", tone.icon)} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                {toast.title ? <div className="text-sm font-bold text-text-primary">{toast.title}</div> : null}
                <div className="mt-0.5 text-[13px] leading-[18px] text-text-secondary">{toast.message}</div>
                {toast.targetPath ? (
                  <button
                    type="button"
                    className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-bold text-brand-700 hover:underline"
                    onClick={() => openTarget(toast)}
                  >
                    {t("notifications.viewBooking")}
                    <span aria-hidden="true">→</span>
                  </button>
                ) : null}
              </div>
              <button
                type="button"
                aria-label={t("closeNotification")}
                className="grid h-7 w-7 flex-none place-items-center rounded-md text-text-muted hover:bg-surface-hover hover:text-text-primary"
                onClick={() => dismissToast(toast.id)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <span
              aria-hidden="true"
              className={cn("toast-progress-bar absolute bottom-0 left-0 h-0.5 w-full", tone.bar)}
              style={{ animationDuration: `${toast.durationMs ?? 4200}ms` }}
            />
          </div>
        );
      })}
    </div>
  );
}
