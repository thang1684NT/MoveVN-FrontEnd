import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useMemberScope } from "@/components/dashboard/memberContext";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { cn } from "@/utils/cn";
import { useOperationsScope } from "@/components/operations/operationsContext";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "destructive" | "success" | "warning" | "link";
type ButtonSize = "sm" | "md" | "lg" | "xl" | "icon";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  isLoading?: boolean;
  size?: ButtonSize;
  variant?: ButtonVariant;
};

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "ui-primary",
  secondary: "border border-ui-border bg-surface-card text-text-primary shadow-sm shadow-slate-950/5 hover:border-ui-border-strong hover:bg-surface-base disabled:border-ui-border disabled:bg-surface-base disabled:text-text-muted dark:border-ui-border dark:bg-surface-elevated dark:text-text-primary dark:hover:border-brand-700 dark:hover:bg-app-dark-hover dark:disabled:border-ui-border dark:disabled:bg-surface-elevated dark:disabled:text-text-muted",
  outline: "border border-ui-border bg-transparent text-text-secondary hover:border-ui-border-strong hover:bg-surface-hover hover:text-text-primary",
  ghost: "border border-transparent text-text-secondary hover:bg-surface-subtle hover:text-text-primary disabled:text-text-muted dark:text-text-secondary dark:hover:bg-surface-elevated dark:hover:text-white dark:disabled:text-text-muted",
  danger: "border border-rose-600 bg-rose-600 text-white shadow-sm shadow-rose-900/10 hover:border-rose-700 hover:bg-rose-700 disabled:border-ui-border disabled:bg-surface-subtle disabled:text-text-muted",
  destructive: "border border-red-700 bg-red-700 text-white hover:bg-red-800 disabled:opacity-50",
  success: "border border-green-700 bg-green-700 text-white hover:bg-green-800 disabled:opacity-50",
  warning: "border border-amber-700 bg-amber-700 text-white hover:bg-amber-800 disabled:opacity-50",
  link: "border border-transparent bg-transparent px-0 text-brand-700 underline-offset-4 shadow-none hover:underline dark:text-brand-300",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-11 px-3 py-1.5 text-sm sm:min-h-9",
  md: "min-h-11 px-4 py-2 text-sm sm:min-h-10",
  lg: "min-h-11 px-5 py-2 text-base",
  xl: "min-h-12 px-6 py-2.5 text-base",
  icon: "h-11 w-11 p-0",
};

export default function Button({
  children,
  className = "",
  disabled,
  isLoading = false,
  size = "md",
  variant = "primary",
  ...props
}: ButtonProps) {
  const operationScope = useOperationsScope();
  const memberScope = useMemberScope();
  const operations = operationScope ?? memberScope;
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-[color,background-color,border-color,box-shadow,opacity] duration-fast ease-standard",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500",
        "disabled:cursor-not-allowed",
        sizeClasses[size],
        variantClasses[variant],
        operations && "ops-button",
        className,
      )}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      {...props}
    >
      {isLoading ? <LoadingSpinner variant="inline" className="h-4 w-4" /> : null}
      {children}
    </button>
  );
}
