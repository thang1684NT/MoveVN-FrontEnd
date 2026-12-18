import { ImagePlus, X } from "lucide-react";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { showToast } from "@/components/common/toastStore";
import { uploadSupportTicketAttachment } from "@/features/supportTickets/supportTicketService";

const MAX_ATTACHMENTS = 3;
const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024;
const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

type SupportTicketAttachmentInputProps = {
  compact?: boolean;
  disabled?: boolean;
  onChange: (urls: string[]) => void;
  onUploadingChange?: (isUploading: boolean) => void;
  value: string[];
};

export default function SupportTicketAttachmentInput({ compact = false, disabled = false, onChange, onUploadingChange, value }: SupportTicketAttachmentInputProps) {
  const { t } = useTranslation("support");
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const alive = useRef(false);
  const lock = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0 || lock.current || disabled) return;

    const remainingSlots = MAX_ATTACHMENTS - value.length;
    if (remainingSlots <= 0) {
      showToast({ type: "error", title: t("attachments.maxTitle"), message: t("attachments.maxMessage", { max: MAX_ATTACHMENTS }) });
      return;
    }

    const selectedFiles = Array.from(files).slice(0, remainingSlots);
    const validFiles: File[] = [];

    for (const file of selectedFiles) {
      if (!allowedTypes.includes(file.type)) {
        showToast({ type: "error", title: t("attachments.invalidTitle"), message: t("attachments.invalidMessage") });
        continue;
      }

      if (file.size === 0 || file.size > MAX_ATTACHMENT_SIZE) {
        showToast({ type: "error", title: t("attachments.tooLargeTitle"), message: t("attachments.tooLargeMessage") });
        continue;
      }

      validFiles.push(file);
    }

    if (validFiles.length === 0) return;

    lock.current = true;
    setIsUploading(true);
    onUploadingChange?.(true);
    try {
      const uploaded = await Promise.allSettled(validFiles.map((file) => uploadSupportTicketAttachment(file)));
      if (!alive.current) return;
      const urls = uploaded.flatMap(result => result.status === "fulfilled" ? [result.value] : []);
      onChange([...value, ...urls]);
      if (uploaded.some(result => result.status === "rejected")) showToast({ type: "error", title: t("attachments.partialTitle"), message: t("attachments.partialMessage") });
    } catch {
      showToast({ type: "error", title: t("attachments.uploadFailedTitle"), message: t("attachments.uploadFailedMessage") });
    } finally {
      lock.current = false;
      if (alive.current) { setIsUploading(false); onUploadingChange?.(false); }
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function removeAttachment(url: string) {
    onChange(value.filter((item) => item !== url));
  }

  const countLabel = t("attachments.counter", { count: value.length, max: MAX_ATTACHMENTS });
  return (
    <div className={compact ? "min-w-0" : "min-w-0 space-y-2"}>
      <input
        ref={inputRef}
        type="file"
        aria-label={t("attachments.inputAria")}
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        disabled={disabled || isUploading}
        onChange={(event) => void handleFiles(event.target.files)}
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled || isUploading || value.length >= MAX_ATTACHMENTS}
          onClick={() => inputRef.current?.click()}
          title={compact ? countLabel : undefined}
          className={`inline-flex items-center gap-2 rounded-xl border border-ui-border bg-surface-card px-3 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50 ${compact ? "h-11 sm:h-9" : "h-10"}`}
        >
          {isUploading ? <LoadingSpinner variant="inline" className="h-4 w-4" /> : <ImagePlus className="h-4 w-4" />}
          {t("attachments.add")}
        </button>
        <span className={compact && !value.length ? "sr-only" : "text-xs text-text-muted"}>{countLabel}</span>
      </div>

      {value.length > 0 && (
        <div className={compact ? "mt-2 flex flex-wrap gap-2" : "grid grid-cols-3 gap-2"}>
          {value.map((url) => (
            <div key={url} className={`group relative overflow-hidden rounded-md border border-ui-border bg-surface-base ${compact ? "w-16 shrink-0" : ""}`}>
              <img src={url} alt="" className="aspect-square w-full object-cover" />
              <button
                type="button"
                onClick={() => removeAttachment(url)}
                disabled={disabled || isUploading}
                className="absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white opacity-90 transition hover:bg-black disabled:cursor-not-allowed"
                aria-label={t("attachments.removeAria")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
