import { AlertCircle, Globe, Loader2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { translateVehicleDescription } from "@/features/vehicles/services/vehicleService";
import { getApiErrorMessage } from "@/services/apiClient";

type Props = {
  value: string;
  onChange: (value: string) => void;
  /** Mô tả bản tiếng Việt — nguồn dịch khi bấm "Dịch từ bản VI". */
  viText: string;
};

/**
 * Mô tả tiếng Anh (không bắt buộc). Hiển thị cho người dùng xem bằng tiếng Anh;
 * để trống → trang EN hiển thị bản tiếng Việt (server fallback).
 * Nút "Dịch từ bản VI" gọi POST /api/vehicles/description-translate (Azure Translator).
 */
export default function VehicleDescriptionEnField({ value, onChange, viText }: Props) {
  const { t } = useTranslation("owner");
  const [isTranslating, setIsTranslating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canTranslate = viText.trim().length > 0 && !isTranslating;

  async function handleTranslate() {
    const source = viText.trim();
    if (!source || isTranslating) return;
    setIsTranslating(true);
    setError(null);
    try {
      const result = await translateVehicleDescription(source);
      if (!result?.text?.trim()) {
        setError(t("vehicles.form.descriptionEn.emptyResult"));
        return;
      }
      onChange(result.text.trim());
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, t("vehicles.form.descriptionEn.translateFailed")));
    } finally {
      setIsTranslating(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor="description-en" className="block text-sm font-semibold text-text-primary">
        {t("vehicles.form.descriptionEn.label")} <span className="text-xs font-normal text-text-muted">{t("vehicles.form.descriptionEn.optional")}</span>
      </label>
      <textarea
        id="description-en"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          if (error) setError(null);
        }}
        rows={4}
        maxLength={1500}
        placeholder={t("vehicles.form.descriptionEn.placeholder")}
        className="w-full resize-y rounded-lg border border-ui-border-strong bg-surface-card px-3 py-2 text-sm leading-6 text-text-secondary outline-none transition-colors hover:border-ui-border-strong focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-xs text-caption text-text-muted">
          {t("vehicles.form.descriptionEn.fallbackHint")}
        </p>
        <button
          type="button"
          onClick={() => void handleTranslate()}
          disabled={!canTranslate}
          title={viText.trim() ? t("vehicles.form.descriptionEn.translateTitle") : t("vehicles.form.descriptionEn.translateDisabledTitle")}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-ui-border-strong px-3 text-xs font-semibold text-text-secondary transition-colors hover:border-brand-300 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isTranslating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe className="h-3.5 w-3.5" />}
          {isTranslating ? t("vehicles.form.descriptionEn.translating") : t("vehicles.form.descriptionEn.translateFromVi")}
        </button>
      </div>
      {error ? (
        <p className="flex items-center gap-1.5 text-sm text-red-600" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  );
}
