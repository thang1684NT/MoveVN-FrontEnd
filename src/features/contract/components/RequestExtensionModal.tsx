import { useEffect, useState } from "react";
import { CalendarPlus } from "lucide-react";
import Modal from "@/components/common/Modal";
import Button from "@/components/common/Button";
import { useTranslation } from "react-i18next";
import { getApiErrorMessage } from "@/services/apiClient";

type RequestExtensionModalProps = {
  open: boolean;
  onClose: () => void;
  onSubmit: (additionalDays: number, note?: string) => Promise<void>;
};

export default function RequestExtensionModal({ open, onClose, onSubmit }: RequestExtensionModalProps) {
  const { t } = useTranslation("contract");
  const [days, setDays] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setDays("");
      setNote("");
      setError("");
      setIsSubmitting(false);
    }
  }, [open]);

  async function handleSubmit() {
    const parsed = Number(days);
    if (!Number.isInteger(parsed) || parsed < 1) {
      setError(t("extensionRequest.invalid"));
      return;
    }
    if (parsed > 90) {
      setError(t("extensionRequest.tooMany"));
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      await onSubmit(parsed, note.trim() || undefined);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, t("extensionRequest.failed")));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal isOpen={open} onClose={onClose} title={t("extensionRequest.title")}>
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-text-secondary">
          {t("extensionRequest.description")}
        </p>

        <div>
          <label htmlFor="request-extend-days" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-text-muted">
            {t("extensionRequest.daysLabel")}
          </label>
          <input
            id="request-extend-days"
            type="number"
            min={1}
            max={90}
            step={1}
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className="w-full rounded-lg border border-ui-border-strong px-3 py-2 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            placeholder={t("extensionRequest.daysPlaceholder")}
            disabled={isSubmitting}
          />
        </div>

        <div>
          <label htmlFor="request-extend-note" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-text-muted">
            {t("extensionRequest.noteLabel")}
          </label>
          <textarea
            id="request-extend-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={3}
            className="w-full resize-none rounded-lg border border-ui-border-strong px-3 py-2 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            placeholder={t("extensionRequest.notePlaceholder")}
            disabled={isSubmitting}
          />
        </div>

        {error ? <p className="text-xs text-rose-600 font-medium">{error}</p> : null}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={isSubmitting}>
            {t("extensionRequest.cancel")}
          </Button>
          <Button type="button" variant="primary" size="sm" onClick={handleSubmit} isLoading={isSubmitting} disabled={!days}>
            <CalendarPlus className="h-4 w-4" />
            {t("extensionRequest.submit")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
