import { useEffect, useState } from "react";
import { CalendarPlus } from "lucide-react";
import Modal from "@/components/common/Modal";
import Button from "@/components/common/Button";
import { getApiErrorMessage } from "@/services/apiClient";
import type { ContractItem } from "@/features/contract/types";

type ExtendContractModalProps = {
  contract: ContractItem | null;
  onClose: () => void;
  onSubmit: (additionalDays: number) => Promise<void>;
};

export default function ExtendContractModal({ contract, onClose, onSubmit }: ExtendContractModalProps) {
  const [days, setDays] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (contract) {
      setDays("");
      setError("");
      setIsSubmitting(false);
    }
  }, [contract]);

  async function handleSubmit() {
    const parsed = Number(days);
    if (!Number.isInteger(parsed) || parsed < 1) {
      setError("Vui lòng nhập số ngày gia hạn từ 1 đến 90.");
      return;
    }
    if (parsed > 90) {
      setError("Số ngày gia hạn tối đa là 90 ngày.");
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      await onSubmit(parsed);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, "Không thể gia hạn hợp đồng."));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal isOpen={contract !== null} onClose={onClose} title="Gia hạn hợp đồng">
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-text-secondary">
          Gia hạn sẽ tạo phiên bản mới (v{contract ? Number(contract.version) + 0.1 : ""}) với ngày trả xe được kéo dài.
          Phiên bản mới ở trạng thái chờ ký và hai bên phải ký lại bằng OTP. Phí gia hạn được tính theo giá trung bình
          mỗi ngày của hợp đồng hiện tại, cộng vào tổng giá trị.
        </p>

        <div>
          <label htmlFor="extend-days" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-text-muted">
            Số ngày gia hạn
          </label>
          <input
            id="extend-days"
            type="number"
            min={1}
            max={90}
            step={1}
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className="w-full rounded-lg border border-ui-border-strong px-3 py-2 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            placeholder="Ví dụ: 3"
            disabled={isSubmitting}
          />
        </div>

        {error ? <p className="text-xs text-rose-600 font-medium">{error}</p> : null}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={isSubmitting}>
            Hủy
          </Button>
          <Button type="button" variant="warning" size="sm" onClick={handleSubmit} isLoading={isSubmitting} disabled={!days}>
            <CalendarPlus className="h-4 w-4" />
            Xác nhận gia hạn
          </Button>
        </div>
      </div>
    </Modal>
  );
}
