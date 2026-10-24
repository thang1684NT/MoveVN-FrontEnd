import { ImagePlus, Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { showToast } from "@/components/common/toastStore";
import { uploadSupportTicketAttachment } from "@/features/supportTickets/supportTicketService";

const MAX_ATTACHMENTS = 3;
const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024;
const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

type SupportTicketAttachmentInputProps = {
  disabled?: boolean;
  onChange: (urls: string[]) => void;
  onUploadingChange?: (isUploading: boolean) => void;
  value: string[];
};

export default function SupportTicketAttachmentInput({ disabled = false, onChange, onUploadingChange, value }: SupportTicketAttachmentInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const alive = useRef(false);
  const lock = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0 || lock.current || disabled) return;

    const remainingSlots = MAX_ATTACHMENTS - value.length;
    if (remainingSlots <= 0) {
      showToast({ type: "error", title: "Không thể thêm ảnh", message: `Mỗi tin nhắn chỉ được đính kèm tối đa ${MAX_ATTACHMENTS} ảnh.` });
      return;
    }

    const selectedFiles = Array.from(files).slice(0, remainingSlots);
    const validFiles: File[] = [];

    for (const file of selectedFiles) {
      if (!allowedTypes.includes(file.type)) {
        showToast({ type: "error", title: "Ảnh không hợp lệ", message: "Chỉ hỗ trợ JPG, PNG hoặc WebP." });
        continue;
      }

      if (file.size === 0 || file.size > MAX_ATTACHMENT_SIZE) {
        showToast({ type: "error", title: "Ảnh quá lớn", message: "Mỗi ảnh phải nhỏ hơn 5MB." });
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
      if (uploaded.some(result => result.status === "rejected")) showToast({ type: "error", title: "Một số ảnh chưa tải lên được", message: "Ảnh tải thành công đã được giữ lại. Hãy chọn lại ảnh còn thiếu." });
    } catch {
      showToast({ type: "error", title: "Không thể upload ảnh", message: "Vui lòng thử lại sau." });
    } finally {
      lock.current = false;
      if (alive.current) { setIsUploading(false); onUploadingChange?.(false); }
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function removeAttachment(url: string) {
    onChange(value.filter((item) => item !== url));
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        aria-label="Ảnh đính kèm"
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
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-ui-border bg-surface-card px-3 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          Thêm ảnh
        </button>
        <span className="text-xs text-text-muted">{value.length}/{MAX_ATTACHMENTS} ảnh, tối đa 5MB/ảnh</span>
      </div>

      {value.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {value.map((url) => (
            <div key={url} className="group relative overflow-hidden rounded-md border border-ui-border bg-surface-base">
              <img src={url} alt="" className="aspect-square w-full object-cover" />
              <button
                type="button"
                onClick={() => removeAttachment(url)}
                disabled={disabled || isUploading}
                className="absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white opacity-90 transition hover:bg-black disabled:cursor-not-allowed"
                aria-label="Xóa ảnh"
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
