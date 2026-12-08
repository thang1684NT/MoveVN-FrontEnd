import { useId, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import { getApiErrorMessage } from "@/services/apiClient";

type Props = {
  disabled?: boolean;
  triggerLabel?: string;
  description?: string;
  onSubmit: (reason: string) => Promise<void>;
};

export default function DisputeEscalationForm({ disabled, triggerLabel, description, onSubmit }: Props) {
  const { t } = useTranslation("disputes");
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const [reason, setReason] = useState("");
  const [agreementFailed, setAgreementFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const pending = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current || disabled || !reason.trim() || !agreementFailed) return;
    pending.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(reason.trim());
      setReason("");
      setExpanded(false);
    } catch (cause) {
      setError(getApiErrorMessage(cause, t("errors.updateFailed")));
    } finally {
      pending.current = false;
      setSubmitting(false);
    }
  }

  return (
    <section className="dispute-section" aria-label={t("handoff.title")}>
      <button
        ref={trigger}
        type="button"
        aria-expanded={expanded}
        aria-controls={id}
        disabled={disabled || submitting}
        onClick={() => setExpanded(value => !value)}
        className="dispute-section-toggle"
      >
        <span className="dispute-section-icon"><ArrowUpRight aria-hidden="true" />{triggerLabel ?? t("detail.escalate")}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-text-muted transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>
      {expanded && (
        <form id={id} onSubmit={event => void submit(event)} className="dispute-section-content space-y-4">
          <p id={`${id}-hint`} className="text-sm leading-relaxed text-text-secondary">{description ?? t("handoff.description")}</p>
          <label htmlFor={`${id}-reason`} className="block text-sm font-medium text-text-primary">{t("handoff.reasonLabel")}</label>
          <textarea
            id={`${id}-reason`}
            aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
            aria-invalid={error ? true : undefined}
            required
            rows={4}
            value={reason}
            disabled={disabled || submitting}
            onChange={event => { setReason(event.target.value); setError(null); }}
            placeholder={t("handoff.reasonPlaceholder")}
            className="w-full resize-y rounded-md border border-ui-border-strong bg-surface-card px-3 py-2 text-sm text-text-primary outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
          <label className="dispute-choice">
            <input type="checkbox" required checked={agreementFailed} disabled={disabled || submitting} onChange={event => setAgreementFailed(event.target.checked)} />
            <span><strong>{t("handoff.agreementFailed")}</strong><small>{t("handoff.agreementFailedHint")}</small></span>
          </label>
          <p className="text-xs leading-relaxed text-text-muted">{t("handoff.visibilityHint")}</p>
          {error && <div id={`${id}-error`} role="alert" className="space-y-1 rounded-md bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/30 dark:text-rose-200">
            <p>{error}</p>
            <p>{t("handoff.draftPreserved")}</p>
          </div>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={disabled || !reason.trim() || !agreementFailed} isLoading={submitting}>
              <ArrowUpRight className="h-4 w-4" /> {t("handoff.submit")}
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={disabled || submitting} onClick={() => { setExpanded(false); trigger.current?.focus(); }}>{t("handoff.cancel")}</Button>
          </div>
        </form>
      )}
    </section>
  );
}
