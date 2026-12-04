  import { ChevronLeft, ChevronRight, X, FileQuestion } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import useDialogFocus from "@/hooks/useDialogFocus";
import useDocumentImage from "@/hooks/useDocumentImage";

export type ImagePreviewItem = {
  url: string;
  label?: string;
};

type ImagePreviewModalProps = {
  images?: ImagePreviewItem[];
  index?: number;
  onIndexChange?: (index: number) => void;
  onClose: () => void;
  isOpen?: boolean;
  src?: string | null;
  title?: string;
};

export default function ImagePreviewModal({
  images = [],
  index = 0,
  onIndexChange,
  onClose,
  isOpen = true,
  src,
  title,
}: ImagePreviewModalProps) {
  const { t } = useTranslation();
  const [imgError, setImgError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  const modalImages = src ? [{ url: src, label: title }] : images;
  const safeImages = Array.isArray(modalImages) ? modalImages.filter((image) => image?.url) : [];
  const safeIndex = Number.isInteger(index) && index >= 0 && index < safeImages.length ? index : 0;
  const image = safeImages[safeIndex];
  const resolvedUrl = useDocumentImage(image?.url);
  const panelRef = useDialogFocus(isOpen && !!image, onClose);
  useEffect(() => { setImgError(false); setLoading(true); }, [image?.url, isOpen]);
  if (!isOpen || !image) return null;

  const canNavigate = safeImages.length > 1 && !!onIndexChange;
  const previous = () => { setImgError(false); onIndexChange?.((safeIndex - 1 + safeImages.length) % safeImages.length); };
  const next = () => { setImgError(false); onIndexChange?.((safeIndex + 1) % safeImages.length); };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex h-dvh w-screen items-center justify-center bg-black/85 p-4" onClick={onClose}>
      <div ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title || image.label || t("imagePreview.dialog")} className="relative flex max-h-full w-full max-w-5xl flex-col items-center" onClick={(event) => event.stopPropagation()}>
        <button type="button" aria-label={t("imagePreview.close")} onClick={onClose} className="absolute right-0 top-0 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-card/90 text-text-secondary shadow hover:bg-surface-card">
          <X className="h-5 w-5" />
        </button>
        {canNavigate && (
          <button type="button" aria-label={t("imagePreview.previous")} onClick={previous} className="absolute left-0 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface-card/90 text-text-secondary shadow hover:bg-surface-card">
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}
        {imgError ? (
          <div className="flex flex-col items-center justify-center rounded-lg bg-slate-800 p-12 shadow-2xl">
            <FileQuestion className="mb-3 h-16 w-16 text-text-muted" />
            <p className="text-sm text-text-muted">{t("imagePreview.loadError")}</p>
            <button type="button" className="mt-3 min-h-11 rounded border border-white/40 px-4 text-white" onClick={() => { setImgError(false); setLoading(true); setAttempt(value => value + 1); }}>{t("bookingGuide:retry")}</button>
          </div>
        ) : resolvedUrl ? (
          <><span role="status" className="text-sm text-white">{loading ? t("bookingGuide:loading") : ""}</span><img key={`${resolvedUrl}-${attempt}`} src={resolvedUrl} alt={image.label ?? ""} onLoad={() => setLoading(false)} onError={() => { setImgError(true); setLoading(false); }} className="max-h-[82dvh] max-w-full rounded-lg object-contain shadow-2xl" /></>
        ) : (
          <span role="status" className="text-sm text-white">{t("bookingGuide:loading")}</span>
        )}
        {canNavigate && (
          <button type="button" aria-label={t("imagePreview.next")} onClick={next} className="absolute right-0 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface-card/90 text-text-secondary shadow hover:bg-surface-card">
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
        <div className="mt-3 rounded-full bg-black/60 px-3 py-1 text-sm text-white">
          {image.label ?? t("imagePreview.imageAlt", { index: safeIndex + 1 })} {canNavigate ? `(${safeIndex + 1}/${safeImages.length})` : ""}
        </div>
      </div>
    </div>,
    document.body,
  );
}
