import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation("contract");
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
      setError(t("extend.invalid"));
      return;
    }
    if (parsed > 90) {
      setError(t("extend.tooMany"));
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      await onSubmit(parsed);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, t("extend.failed")));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal isOpen={contract !== null} onClose={onClose} title={t("extend.title")}>
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-text-secondary">
          {t("extend.description", { version: contract ? Number(contract.version) + 0.1 : "" })}
        </p>

        <div>
          <label htmlFor="extend-days" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-text-muted">
            {t("extend.daysLabel")}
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
            placeholder={t("extend.placeholder")}
            disabled={isSubmitting}
          />
        </div>

        {error ? <p className="text-xs text-rose-600 font-medium">{error}</p> : null}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={isSubmitting}>
            {t("extend.cancel")}
          </Button>
          <Button type="button" variant="warning" size="sm" onClick={handleSubmit} isLoading={isSubmitting} disabled={!days}>
            <CalendarPlus className="h-4 w-4" />
            {t("extend.submit")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
