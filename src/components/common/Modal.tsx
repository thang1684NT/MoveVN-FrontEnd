import { X } from "lucide-react";
import { useMemberScope } from "@/components/dashboard/memberContext";
import { useId, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/utils/cn";
import useDialogFocus from "@/hooks/useDialogFocus";
import { useOperationsScope } from "@/components/operations/operationsContext";

type ModalProps = {
  children: ReactNode;
  isOpen: boolean;
  title: string;
  onClose: () => void;
  className?: string;
  backdropBlur?: boolean;
};

export default function Modal({ children, isOpen, onClose, title, className = "", backdropBlur = true }: ModalProps) {
  const { t } = useTranslation();
  const panelRef = useDialogFocus(isOpen, onClose);
  const titleId = useId();
  const operationScope = useOperationsScope();
  const memberScope = useMemberScope();
  const operations = operationScope ?? memberScope;
  const DomainIcon = operations?.icon;
  if (!isOpen) {
    return null;
  }

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div className={cn("fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-slate-950/45 p-4 sm:items-center", backdropBlur && "backdrop-blur-sm")}>
      <div ref={panelRef} tabIndex={-1} className={cn("flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-ui-border bg-surface-modal shadow-dark-modal", operations && "ops-dialog", className)} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-ui-border px-5 py-4 dark:border-ui-border">
          <h2 id={titleId} className={cn("text-lg font-semibold text-text-primary", operations && "ops-dialog-title")}>{DomainIcon && <span className="ops-dialog-icon"><DomainIcon size={20} aria-hidden="true" /></span>}{title}</h2>
          <button type="button" onClick={onClose} aria-label={t("dialogClose")} className="ui-icon-button shrink-0">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
