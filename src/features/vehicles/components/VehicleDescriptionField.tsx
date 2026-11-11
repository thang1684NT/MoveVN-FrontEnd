import { AlertCircle, Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toApiError } from "@/features/auth/services/authService";
import { generateVehicleDescription } from "@/features/vehicles/services/vehicleService";
import type { VehicleDescriptionSuggestionRequest } from "@/features/vehicles/types";

type Props = {
  value: string;
  onChange: (value: string) => void;
  request: VehicleDescriptionSuggestionRequest | null;
  label?: string;
  placeholder?: string;
};

export default function VehicleDescriptionField({
  value,
  onChange,
  request,
  label,
  placeholder,
}: Props) {
  const { t } = useTranslation("owner");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resolvedLabel = label ?? t("vehicles.form.description.label");
  const resolvedPlaceholder = placeholder ?? t("vehicles.form.description.placeholder");

  async function handleGenerate() {
    if (!request || isGenerating) return;

    setIsGenerating(true);
    setError(null);
    try {
      const result = await generateVehicleDescription({
        ...request,
        existingDescription: value.trim() || null,
      });
      if (!result?.description?.trim()) {
        setError(t("vehicles.form.description.aiEmpty"));
        return;
      }
      onChange(result.description.trim());
    } catch (requestError) {
      const apiError = toApiError(requestError);
      setError(apiError.message || t("vehicles.form.description.aiFailed"));
    } finally {
      setIsGenerating(false);
    }
  }

  const buttonLabel = value.trim() ? t("vehicles.form.description.rewrite") : t("vehicles.form.description.suggest");

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-sm font-semibold text-text-primary">{resolvedLabel}</label>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={!request || isGenerating}
          title={!request ? t("vehicles.form.description.chooseFirst") : buttonLabel}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-brand-200 bg-brand-50 px-3 text-xs font-semibold text-brand-700 transition-colors hover:border-brand-300 hover:bg-brand-100 disabled:cursor-not-allowed disabled:border-ui-border disabled:bg-surface-base disabled:text-text-muted"
        >
          {isGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          {isGenerating ? t("vehicles.form.description.generating") : buttonLabel}
        </button>
      </div>
      <textarea
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          if (error) setError(null);
        }}
        rows={4}
        maxLength={1500}
        placeholder={resolvedPlaceholder}
        className="w-full resize-y rounded-lg border border-ui-border-strong bg-surface-card px-3 py-2 text-sm leading-6 text-text-secondary outline-none transition-colors hover:border-ui-border-strong focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
      />
      {error ? (
        <p className="flex items-center gap-1.5 text-sm text-red-600" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  );
}
