import { X } from "lucide-react";
import { useMemberScope } from "@/components/dashboard/memberContext";
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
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
  nested?: boolean;
  avoidKeyboard?: boolean;
  placement?: "center" | "end";
  footer?: ReactNode;
};

export default function Modal({ children, isOpen, onClose, title, className = "", backdropBlur = true, nested = false, avoidKeyboard = false, placement = "center", footer }: ModalProps) {
  const { t } = useTranslation();
  const panelRef = useDialogFocus(isOpen, onClose);
  const titleId = useId();
  const overlayRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    const viewport = window.visualViewport;
    if (!isOpen || !avoidKeyboard || !overlay || !viewport) return;

    function fitViewport() {
      if (!overlay || !viewport) return;
      overlay.style.top = `${viewport.offsetTop}px`;
      overlay.style.height = `${viewport.height}px`;
      const input = document.activeElement;
      if (input instanceof HTMLInputElement && overlay.contains(input)) {
        input.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    }

    fitViewport();
    viewport.addEventListener("resize", fitViewport);
    viewport.addEventListener("scroll", fitViewport);
    return () => {
      viewport.removeEventListener("resize", fitViewport);
      viewport.removeEventListener("scroll", fitViewport);
      overlay.style.removeProperty("height");
      overlay.style.removeProperty("top");
    };
  }, [isOpen, avoidKeyboard]);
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
    <div ref={overlayRef} className={cn("fixed inset-0 flex bg-slate-950/45", nested ? "z-[130]" : "z-[100]",
      placement === "end" ? "items-end justify-center overflow-hidden sm:items-center sm:justify-end sm:p-3" : "items-start justify-center overflow-y-auto p-4 sm:items-center",
      backdropBlur && "backdrop-blur-sm")}
      onClick={placement === "end" ? event => { if (event.target === event.currentTarget) onClose(); } : undefined}>
      <div ref={panelRef} tabIndex={-1} className={cn("flex w-full max-w-lg flex-col overflow-hidden border border-ui-border bg-surface-modal shadow-dark-modal",
        operations && "ops-dialog",
        placement === "end" ? "max-h-[90dvh] rounded-t-2xl !rounded-b-none sm:h-full sm:max-h-none sm:rounded-2xl sm:!rounded-b-2xl" : "max-h-[calc(100dvh-2rem)] rounded-xl",
        avoidKeyboard && "max-h-full", className)} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-ui-border px-5 py-4 dark:border-ui-border">
          <h2 id={titleId} className={cn("text-lg font-semibold text-text-primary", operations && "ops-dialog-title")}>{DomainIcon && <span className="ops-dialog-icon"><DomainIcon size={20} aria-hidden="true" /></span>}{title}</h2>
          <button type="button" onClick={onClose} aria-label={t("dialogClose")} className="ui-icon-button shrink-0">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className={cn("min-h-0 overflow-y-auto overscroll-contain px-5 py-5", placement === "end" && "sm:flex-1")}>{children}</div>
        {footer && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-ui-border px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
