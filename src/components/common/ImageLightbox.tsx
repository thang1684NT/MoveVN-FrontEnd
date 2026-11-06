import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";

type ImageLightboxProps = {
  alt?: string;
  onClose: () => void;
  src?: string | null;
};

/** Xem ảnh banner ở kích thước lớn, đóng bằng nút X, click nền hoặc phím Esc. */
export default function ImageLightbox({ alt, onClose, src }: ImageLightboxProps) {
  const { t } = useTranslation("common");
  useEffect(() => {
    if (!src) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [src, onClose]);

  if (!src || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/85 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={alt ?? t("promotionImageAlt")}
      data-testid="image-lightbox"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={t("closeAction")}
        className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/25"
      >
        <X className="h-5 w-5" />
      </button>
      <img
        src={src}
        alt={alt ?? ""}
        className="max-h-[86vh] max-w-[94vw] rounded-2xl object-contain shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      />
    </div>,
    document.body,
  );
}
