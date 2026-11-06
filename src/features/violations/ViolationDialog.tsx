import { useEffect, useLayoutEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { ShieldCheck, X } from "lucide-react";

export default function ViolationDialog({ isOpen, title, onClose, children }: { isOpen: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useTranslation("violations");
  const marker = useRef<HTMLSpanElement>(null); const dialog = useRef<HTMLDivElement>(null);
  const close = useRef(onClose); close.current = onClose;
  const titleId = useId(); const [container, setContainer] = useState<Element | null>(null);
  useLayoutEffect(() => { if (isOpen) setContainer(marker.current?.closest(".dark") ?? document.body); }, [isOpen]);
  useEffect(() => {
    if (!isOpen || !container) return;
    const previous = document.activeElement as HTMLElement | null; const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; dialog.current?.focus({ preventScroll: true });
    const keydown = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); close.current(); }
      if (e.key !== "Tab") return;
      const elements = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]') ?? []).filter(el => el.getClientRects().length > 0);
      const first = elements[0]; const last = elements.at(-1);
      if (!first) { e.preventDefault(); return; }
      if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || document.activeElement === dialog.current)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", keydown);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener("keydown", keydown); previous?.focus({ preventScroll: true }); };
  }, [isOpen, container]);
  return <><span ref={marker} hidden />{isOpen && container && createPortal(<div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-slate-950/50 p-3 backdrop-blur-sm sm:items-center sm:p-6" onClick={e => { if (e.target === e.currentTarget) close.current(); }}><div ref={dialog} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-ui-border bg-surface-card text-text-primary shadow-2xl outline-none sm:max-h-[calc(100dvh-3rem)] dark:border-ui-border dark:bg-surface-elevated dark:text-text-primary"><header className="flex shrink-0 items-center gap-3 border-b border-ui-border px-5 py-4 sm:px-6 dark:border-ui-border"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><ShieldCheck size={21} /></span><div className="min-w-0 flex-1"><p className="mb-1 text-caption font-semibold uppercase tracking-[0.16em] text-text-muted dark:text-text-muted">{t("dialog.badge")}</p><h2 id={titleId} className="text-base font-bold leading-6">{title}</h2></div><button type="button" aria-label={t("dialog.close")} onClick={() => close.current()} className="rounded-lg p-2 text-text-muted transition hover:bg-surface-subtle hover:text-text-secondary focus-visible:outline-brand-500 dark:hover:bg-surface-elevated dark:hover:text-white"><X size={20} /></button></header><div className="min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6">{children}</div></div></div>, container)}</>;
}
