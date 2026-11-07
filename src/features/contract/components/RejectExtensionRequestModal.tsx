import { useEffect, useState } from "react";
import { XCircle } from "lucide-react";
import Modal from "@/components/common/Modal";
import Button from "@/components/common/Button";
import { getApiErrorMessage } from "@/services/apiClient";

type RejectExtensionRequestModalProps = {
  open: boolean;
  additionalDays: number;
  onClose: () => void;
  onSubmit: (reason: string) => Promise<void>;
};

export default function RejectExtensionRequestModal({ open, additionalDays, onClose, onSubmit }: RejectExtensionRequestModalProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setReason("");
      setError("");
      setIsSubmitting(false);
    }
  }, [open]);

  async function handleSubmit() {
    if (!reason.trim()) {
      setError("Vui lòng nhập lý do từ chối.");
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      await onSubmit(reason.trim());
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, "Không thể từ chối yêu cầu gia hạn."));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal isOpen={open} onClose={onClose} title={`Từ chối yêu cầu gia hạn ${additionalDays} ngày`}>
      <div className="space-y-4">
        <div>
          <label htmlFor="reject-extend-reason" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-text-muted">
            Lý do từ chối
          </label>
          <textarea
            id="reject-extend-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            rows={3}
            className="w-full resize-none rounded-lg border border-ui-border-strong px-3 py-2 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            placeholder="Ví dụ: Xe đã có lịch thuê của khách khác vào những ngày này..."
            disabled={isSubmitting}
          />
        </div>

        {error ? <p className="text-xs text-rose-600 font-medium">{error}</p> : null}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={isSubmitting}>
            Hủy
          </Button>
          <Button type="button" variant="danger" size="sm" onClick={handleSubmit} isLoading={isSubmitting} disabled={!reason.trim()}>
            <XCircle className="h-4 w-4" />
            Xác nhận từ chối
          </Button>
        </div>
      </div>
    </Modal>
  );
}
