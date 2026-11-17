import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

/**
 * Nút "!" mở bảng giải thích cách hệ thống đọc GPS (dành cho người tò mò).
 * Dùng chung cho màn phát lại, theo dõi trực tiếp và bản đồ đội xe.
 */
export default function TrackingInfoButton({ className = "" }: { className?: string }) {
  const { t } = useTranslation("tracking");
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={t("info.aria")}
        aria-expanded={open}
        title={t("info.aria")}
        className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-white text-xs font-bold text-slate-500 transition-colors hover:border-brand-500 hover:text-brand-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-brand-400"
      >
        !
      </button>
      {open && (
        <div className="absolute right-0 top-9 z-[1200] w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-3.5 text-left text-xs leading-relaxed text-slate-600 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          <p className="mb-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">{t("info.title")}</p>
          <ul className="list-disc space-y-1 pl-4">
            <li>{t("info.point")}</li>
            <li>{t("info.stationary")}</li>
            <li>{t("info.accuracy")}</li>
            <li>{t("info.signal")}</li>
          </ul>
        </div>
      )}
    </div>
  );
}
