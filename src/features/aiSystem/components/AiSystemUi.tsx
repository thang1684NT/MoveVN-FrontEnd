import { createPortal } from "react-dom";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, Inbox, Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import useDialogFocus from "@/hooks/useDialogFocus";
import { cn } from "@/utils/cn";

export const inputClass =
  "h-10 w-full min-w-0 rounded-lg border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none transition placeholder:text-text-muted focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:border-ui-border dark:bg-surface-elevated dark:text-white dark:placeholder:text-text-muted dark:focus:ring-brand-900/40";
export const textareaClass =
  "min-h-[104px] w-full min-w-0 rounded-lg border border-ui-border bg-surface-card px-3 py-2 text-sm leading-6 text-text-primary outline-none transition placeholder:text-text-muted focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:border-ui-border dark:bg-surface-elevated dark:text-white dark:placeholder:text-text-muted dark:focus:ring-brand-900/40";
export const checkboxRowClass =
  "flex items-center gap-2.5 rounded-lg border border-ui-border bg-surface-base/60 px-3 py-2 text-sm font-medium text-text-secondary dark:border-ui-border dark:bg-surface-elevated/60 dark:text-text-secondary";

export function Field({
  label,
  children,
  hint,
  className,
}: {
  label: ReactNode;
  children: ReactNode;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("grid min-w-0 gap-1.5 text-sm font-medium text-text-secondary", className)}>
      <span>{label}</span>
      {children}
      {hint ? <span className="text-[11px] font-normal leading-relaxed text-text-muted">{hint}</span> : null}
    </label>
  );
}

export function ToggleRow({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <label className={checkboxRowClass}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 shrink-0 accent-brand-600"
      />
      <span className="min-w-0">
        <span className="block">{label}</span>
        {hint ? <span className="mt-0.5 block text-[11px] font-normal text-text-muted">{hint}</span> : null}
      </span>
    </label>
  );
}

const statusToneClasses = {
  success:
    "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-400/20",
  warning:
    "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20",
  danger:
    "bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20",
  neutral:
    "bg-surface-subtle text-text-muted ring-slate-500/10 dark:bg-surface-elevated dark:text-text-muted dark:ring-white/10",
  brand:
    "bg-brand-50 text-brand-700 ring-brand-600/20 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-400/20",
} as const;

export type StatusTone = keyof typeof statusToneClasses;

const dotToneClasses: Record<StatusTone, string> = {
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
  neutral: "bg-slate-400",
  brand: "bg-brand-500",
};

export function Pill({
  tone = "neutral",
  dot,
  icon,
  children,
  className,
}: {
  tone?: StatusTone;
  dot?: boolean;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset",
        statusToneClasses[tone],
        className,
      )}
    >
      {dot ? <span className={cn("h-1.5 w-1.5 rounded-full", dotToneClasses[tone])} /> : null}
      {icon}
      {children}
    </span>
  );
}

export function StatusPill({ on, className }: { on: boolean; className?: string }) {
  const { t } = useTranslation("admin");
  return (
    <Pill tone={on ? "success" : "neutral"} dot className={className}>
      {on ? t("aiSystem.statusOn") : t("aiSystem.statusOff")}
    </Pill>
  );
}

export function CapabilityChip({
  children,
  tone = "neutral",
  title,
}: {
  children: ReactNode;
  tone?: StatusTone;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
        statusToneClasses[tone],
      )}
    >
      {children}
    </span>
  );
}

export function SectionHeader({
  icon: Icon,
  title,
  description,
  count,
  actions,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: ReactNode;
  description?: ReactNode;
  count?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-600/10 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-400/20">
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-text-primary">{title}</h2>
            {typeof count === "number" ? (
              <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold tabular-nums text-text-muted dark:bg-surface-elevated">
                {count}
              </span>
            ) : (
              count
            )}
          </div>
          {description ? (
            <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-text-muted">{description}</p>
          ) : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <div className={cn("relative min-w-0", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn(inputClass, "pl-9")}
      />
    </div>
  );
}

export function FilterSelect({
  value,
  onChange,
  ariaLabel,
  children,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-label={ariaLabel}
      className={cn(inputClass, "w-auto min-w-[9.5rem] cursor-pointer pr-8", className)}
    >
      {children}
    </select>
  );
}

export function EmptyBlock({
  title,
  description,
  action,
  icon: Icon = Inbox,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-ui-border-strong bg-surface-base/40 px-6 py-12 text-center dark:bg-surface-elevated/30">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-subtle text-text-muted dark:bg-surface-elevated">
        <Icon className="h-5 w-5" />
      </span>
      <p className="text-sm font-semibold text-text-primary">{title}</p>
      {description ? <p className="max-w-md text-xs leading-relaxed text-text-muted">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function DataTable({
  headers,
  rows,
  empty,
}: {
  headers: Array<string | ReactNode>;
  rows: ReactNode[][];
  empty?: ReactNode;
}) {
  const { t } = useTranslation("admin");
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 p-12 text-text-muted">
        <Inbox className="h-8 w-8" strokeWidth={1.5} />
        <p className="text-sm font-medium">{empty ?? t("ui.noData")}</p>
      </div>
    );
  }
  return (
    <div className="ops-table-scroll overflow-x-auto">
      <table className="ops-data-table w-full text-sm">
        <thead>
          <tr className="border-b border-ui-border bg-surface-base/60 dark:border-ui-border dark:bg-surface-card/[0.02]">
            {headers.map((header, index) => (
              <th
                key={typeof header === "string" ? header || index : index}
                aria-label={!header ? t("ui.actions") : undefined}
                className={cn(
                  "whitespace-nowrap px-4 py-2.5 align-middle text-caption font-semibold uppercase tracking-wide text-text-muted",
                  index === headers.length - 1 ? "text-center" : "text-left",
                )}
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ui-border dark:divide-white/10">
          {rows.map((row, rowIndex) => (
            <tr
              key={rowIndex}
              className="transition hover:bg-surface-base/70 dark:hover:bg-surface-card/[0.03]"
            >
              {row.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
                  className={cn(
                    "px-4 py-3 align-middle text-text-secondary",
                    cellIndex === row.length - 1 ? "text-center" : "text-left",
                    cellIndex === 0 && "font-medium text-text-primary",
                  )}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function RowActions({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-center gap-1.5">{children}</div>;
}

export function InlineButton({
  onClick,
  children,
  tone = "neutral",
  title,
}: {
  onClick: () => void;
  children: ReactNode;
  tone?: "neutral" | "danger";
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-ui-border px-2.5 text-xs font-medium transition",
        tone === "danger"
          ? "text-rose-700 hover:border-rose-300 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10"
          : "text-text-secondary hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:text-text-secondary dark:hover:border-brand-700 dark:hover:bg-surface-elevated dark:hover:text-brand-300",
      )}
    >
      {children}
    </button>
  );
}

export function Drawer({
  open,
  title,
  description,
  onClose,
  dirty = false,
  footer,
  children,
  width = "md",
  error,
}: {
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  dirty?: boolean;
  footer?: ReactNode;
  children: ReactNode;
  width?: "md" | "lg";
  error?: string;
}) {
  const { t } = useTranslation("admin");
  const titleId = useId();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  function requestClose() {
    if (dirty) setConfirmOpen(true);
    else onClose();
  }

  const panelRef = useDialogFocus(open, requestClose);

  useEffect(() => {
    if (!open) setConfirmOpen(false);
  }, [open]);

  useEffect(() => {
    if (confirmOpen) cancelRef.current?.focus();
  }, [confirmOpen]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex justify-end">
      <div
        className="absolute inset-0 bg-slate-950/40"
        onClick={requestClose}
        aria-hidden="true"
      />
      <div className="relative flex h-full w-full justify-end">
        <div
          ref={panelRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className={cn(
            "flex h-full w-full transform-gpu flex-col border-l border-ui-border bg-surface-modal shadow-xl outline-none animate-fadeIn",
            width === "lg" ? "sm:max-w-3xl" : "sm:max-w-xl",
          )}
        >
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-ui-border px-4 py-4 sm:px-5">
            <div className="min-w-0">
              <h2 id={titleId} className="truncate text-lg font-semibold text-text-primary">
                {title}
              </h2>
              {description ? (
                <p className="mt-0.5 text-xs leading-relaxed text-text-muted">{description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={requestClose}
              aria-label={t("ui.close")}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-text-muted transition hover:bg-surface-subtle hover:text-text-primary dark:hover:bg-surface-elevated"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
            {error ? (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-800 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-300"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="min-w-0">{error}</span>
              </div>
            ) : null}
            {children}
          </div>

          {footer ? (
            <div className="shrink-0 border-t border-ui-border bg-surface-card/95 px-4 py-3 backdrop-blur sm:px-5">
              {footer}
            </div>
          ) : null}
        </div>
      </div>

      {confirmOpen ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/45 p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label={t("aiSystem.drawer.discardTitle")}
            className="w-full max-w-sm rounded-2xl border border-ui-border bg-surface-modal p-5 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-text-primary">{t("aiSystem.drawer.discardTitle")}</p>
                <p className="mt-1 text-xs leading-relaxed text-text-muted">
                  {t("aiSystem.drawer.discardMessage")}
                </p>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                ref={cancelRef}
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="inline-flex min-h-10 items-center rounded-lg border border-ui-border px-3 text-sm font-semibold text-text-secondary transition hover:bg-surface-subtle"
              >
                {t("aiSystem.drawer.keepEditing")}
              </button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => {
                  setConfirmOpen(false);
                  onClose();
                }}
              >
                {t("aiSystem.drawer.discard")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
