import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export type PromoParagraphPart = {
  text: string;
  bold?: boolean;
};

export type PromoParagraph = {
  /** Icon/emoji rendered at the start of the paragraph. */
  icon: string;
  parts: PromoParagraphPart[];
};

interface PromotionScrollModalProps {
  open: boolean;
  image?: string | null;
  imageAlt?: string;
  title: string;
  paragraphs: PromoParagraph[];
  onClose: () => void;
}

/**
 * Promotion modal with PAGE-SCROLL behavior: the browser scrollbar scrolls
 * the overlay, the card itself has no fixed max-height and no inner scroll.
 * Long content simply extends the page — always fully visible on any screen.
 */
export default function PromotionScrollModal({
  open,
  image,
  imageAlt,
  title,
  paragraphs,
  onClose,
}: PromotionScrollModalProps) {
  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] overflow-y-auto bg-black/60"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="flex min-h-full items-center justify-center p-4 py-8">
        <div
          className="relative m-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-surface-modal"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-md transition hover:bg-white dark:bg-neutral-900/90 dark:text-neutral-200"
          >
            <X className="h-4 w-4" />
          </button>

          {image && (
            <img
              src={image}
              alt={imageAlt ?? title}
              className="h-auto w-full rounded-t-2xl"
            />
          )}

          <div className="p-6">
            <h3 className="text-center text-xl font-bold text-slate-900 dark:text-text-primary">
              {title}
            </h3>
            <div className="mx-auto mt-3 h-0.5 w-16 rounded-full bg-gradient-to-r from-purple-600 to-fuchsia-500" />

            <div className="mt-5 space-y-4">
              {paragraphs.map((para, i) => (
                <p
                  key={i}
                  className="flex items-start gap-2 text-left text-sm leading-7 text-slate-600 dark:text-gray-300"
                >
                  <span aria-hidden="true" className="mt-0.5 shrink-0">
                    {para.icon}
                  </span>
                  <span>
                    {para.parts.map((part, j) =>
                      part.bold ? (
                        <strong key={j} className="font-bold text-slate-900 dark:text-white">
                          {part.text}
                        </strong>
                      ) : (
                        <span key={j}>{part.text}</span>
                      ),
                    )}
                  </span>
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
