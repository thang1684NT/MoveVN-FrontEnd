import { BadgeInfo } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import type { VehicleSurchargePolicy } from "@/features/vehicles/types";

type Props = {
  policies?: VehicleSurchargePolicy[];
  showInactive?: boolean;
};

function formatCurrency(value: number, locale: string, symbol: string) {
  return `${value.toLocaleString(locale)}${symbol}`;
}

function calculationLabel(policy: VehicleSurchargePolicy, locale: string, symbol: string, unitSuffix: (key: string) => string) {
  if (policy.calculationMethod === "PerKm") return `${formatCurrency(policy.unitPrice, locale, symbol)}${unitSuffix("km")}`;
  if (policy.calculationMethod === "PerHour") return `${formatCurrency(policy.unitPrice, locale, symbol)}${unitSuffix("hour")}`;
  if (policy.calculationMethod === "PerDay") return `${formatCurrency(policy.unitPrice, locale, symbol)}${unitSuffix("day")}`;
  return formatCurrency(policy.unitPrice, locale, symbol);
}

/** Ưu tiên giờ, fallback dữ liệu cũ (phút) quy đổi sang giờ. Tất cả hiển thị theo giờ. */
function resolveGraceHours(policy: VehicleSurchargePolicy): number | null {
  if (policy.lateGraceHours != null && Number(policy.lateGraceHours) >= 0) return Number(policy.lateGraceHours);
  if (policy.lateGraceMinutes != null && Number(policy.lateGraceMinutes) >= 0) return Number(policy.lateGraceMinutes) / 60;
  return null;
}

function resolveDayThresholdHours(policy: VehicleSurchargePolicy): number | null {
  if (policy.lateDayThresholdHours != null && Number(policy.lateDayThresholdHours) >= 0) return Number(policy.lateDayThresholdHours);
  if (policy.lateDayThresholdMinutes != null && Number(policy.lateDayThresholdMinutes) >= 0) return Number(policy.lateDayThresholdMinutes) / 60;
  return null;
}

function formatHours(hours: number) {
  return Number.isInteger(hours) ? String(hours) : String(Number(hours.toFixed(2)));
}

// Preset text is stored in the DB as free text; only swap it for a localized
// label when it still matches a preset, so owner edits stay intact. Test both
// the current-language label and the original Vietnamese label, because
// existing rows were saved with Vietnamese text.
function localizedPresets(t: TFunction<"common">, key: string): string[] {
  const current = t(key);
  const vi = t(key, { lng: "vi" });
  return current === vi ? [current] : [current, vi];
}

function presetNames(t: TFunction<"common">): Record<VehicleSurchargePolicy["feeType"], string[]> {
  return {
    ExcessMileage: [...localizedPresets(t, "surcharge.feeType.excessMileage"), ...localizedPresets(t, "surcharge.feeTypeAlt.excessMileage")],
    LateReturn: localizedPresets(t, "surcharge.feeType.lateReturn"),
    Cleaning: localizedPresets(t, "surcharge.feeType.cleaning"),
    Deodorization: localizedPresets(t, "surcharge.feeType.deodorization"),
    Custom: localizedPresets(t, "surcharge.feeType.custom"),
  };
}

function presetDescriptions(t: TFunction<"common">): Partial<Record<VehicleSurchargePolicy["feeType"], string[]>> {
  return {
    Cleaning: localizedPresets(t, "surcharge.feeTypeDescription.cleaning"),
    Deodorization: localizedPresets(t, "surcharge.feeTypeDescription.deodorization"),
  };
}

function matchesPreset(value: string | null | undefined, presets?: string[]) {
  return !!value && !!presets && presets.includes(value.trim());
}

function feeTypeKey(feeType: string) {
  return feeType.charAt(0).toLowerCase() + feeType.slice(1);
}

function descriptionNode(policy: VehicleSurchargePolicy, t: (key: string, options?: Record<string, unknown>) => string, locale: string, symbol: string, presets: Partial<Record<VehicleSurchargePolicy["feeType"], string[]>>): ReactNode {
  if (policy.feeType === "ExcessMileage" && policy.includedKm != null) {
    const included = policy.includedKm.toLocaleString(locale);
    const base = t(policy.allowanceScope === "PerBooking" ? "surcharge.excessMileageBooking" : "surcharge.excessMileageDay", { included });
    const max = policy.maxAmount != null ? t("surcharge.maxSuffix", { amount: formatCurrency(policy.maxAmount, locale, symbol) }) : "";
    return `${base}${max}`;
  }

  if (policy.feeType === "LateReturn") {
    const graceHours = resolveGraceHours(policy);
    const dayThresholdHours = resolveDayThresholdHours(policy);
    const parts = [t("surcharge.lateBase")];
    if (graceHours != null && graceHours > 0) parts.push(t("surcharge.lateGrace", { hours: formatHours(graceHours) }));
    if (dayThresholdHours != null && dayThresholdHours > 0) parts.push(t("surcharge.lateThreshold", { hours: formatHours(dayThresholdHours) }));
    if (policy.lateDailyRate != null) parts.push(t("surcharge.lateDailyRate", { price: formatCurrency(policy.lateDailyRate, locale, symbol) }));
    if (policy.maxAmount != null) parts.push(t("surcharge.maxSuffix", { amount: formatCurrency(policy.maxAmount, locale, symbol) }));
    return parts.join("");
  }

  const max = policy.maxAmount != null ? t("surcharge.maxSuffix", { amount: formatCurrency(policy.maxAmount, locale, symbol) }) : "";
  const preset = presets[policy.feeType];
  if (preset && matchesPreset(policy.description, preset)) {
    return `${t(`surcharge.feeTypeDescription.${feeTypeKey(policy.feeType)}`)}${max}`;
  }

  const base = policy.description || t("surcharge.defaultDescription");
  return `${base}${max}`;
}

export default function VehicleSurchargeSummary({ policies = [], showInactive = false }: Props) {
  const { t, i18n } = useTranslation("common");
  const names = presetNames(t);
  const descriptions = presetDescriptions(t);
  const locale = i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN";
  const symbol = t("currencySymbol");
  const unitSuffix = (key: string) => t(`surcharge.unit.${key}`);
  const items = policies.filter((policy) => showInactive || policy.isActive);

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl border border-ui-border bg-surface-card p-5 dark:border-ui-border dark:bg-surface-elevated">
      <div className="mb-3 flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300">
          <BadgeInfo className="h-3.5 w-3.5" />
        </div>
        <h2 className="text-sm font-semibold text-[color:var(--color-action)] dark:text-brand-300">{t("surcharge.title")}</h2>
      </div>
      <div className="space-y-2">
        {items.map((policy) => (
          <div key={policy.id ?? policy.name} className="rounded-lg bg-surface-base p-3 text-sm dark:bg-surface-elevated">
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold text-text-primary dark:text-text-primary">
                {matchesPreset(policy.name, names[policy.feeType])
                  ? t(`surcharge.feeType.${feeTypeKey(policy.feeType)}`)
                  : policy.name}
                {!policy.isActive && <span className="ml-2 rounded-full bg-surface-subtle px-2 py-0.5 text-caption font-semibold text-text-muted">{t("surcharge.inactive")}</span>}
              </p>
              <p className="shrink-0 text-right font-bold text-text-primary dark:text-white">{calculationLabel(policy, locale, symbol, unitSuffix)}</p>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-text-secondary dark:text-text-secondary">{descriptionNode(policy, t, locale, symbol, descriptions)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}