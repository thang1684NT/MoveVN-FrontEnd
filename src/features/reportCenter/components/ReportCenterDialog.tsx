import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";

export default function ReportCenterDialog({ isOpen, title, onClose, children }: {
  isOpen: boolean; title: string; onClose: () => void; children: ReactNode;
}) {
  const { t } = useTranslation("reporting");
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const [dark, setDark] = useState(false);
  useEffect(() => {
    if (!isOpen) return;
    const themeRoot = document.querySelector(".dashboard-shell")?.parentElement;
    const syncTheme = () => setDark(Boolean(themeRoot?.classList.contains("dark")));
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    if (themeRoot) observer.observe(themeRoot, { attributes: true, attributeFilter: ["class"] });
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    const appRoot = document.getElementById("root");
    const previousInert = appRoot?.inert;
    document.body.style.overflow = "hidden";
    if (appRoot) appRoot.inert = true;
    const focusable = () => [...(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]') || [])].filter(x => x.getClientRects().length > 0);
    const frame = requestAnimationFrame(() => (dialog.current?.querySelector<HTMLElement>("input, select") || focusable()[0] || dialog.current)?.focus());
    function keyboard(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); close.current(); }
      if (event.key !== "Tab") return;
      const items = focusable(); const first = items[0]; const last = items.at(-1);
      if (!first) { event.preventDefault(); dialog.current?.focus(); }
      else if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", keyboard);
    return () => {
      observer.disconnect(); cancelAnimationFrame(frame); document.removeEventListener("keydown", keyboard);
      document.body.style.overflow = previousOverflow;
      if (appRoot) appRoot.inert = previousInert || false;
      previousFocus?.focus({ preventScroll: true });
    };
  }, [isOpen]);
  if (!isOpen) return null;
  return createPortal(<div className={dark ? "dark" : ""}><div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm sm:items-center">
    <div ref={dialog} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-ui-border bg-surface-card text-text-primary shadow-2xl outline-none">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-ui-border px-5 py-4"><h2 className="text-base font-semibold">{title}</h2><button type="button" aria-label={t("reportCenterDialog.close")} onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-md text-text-secondary hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"><X className="h-4 w-4" /></button></div>
      <div className="min-h-0 overflow-y-auto overscroll-contain p-5">{children}</div>
    </div>
  </div></div>, document.body);
}
