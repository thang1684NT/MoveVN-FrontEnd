import { Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { VehicleSurchargePolicy } from "@/features/vehicles/types";

type Props = {
  value: VehicleSurchargePolicy[];
  onChange: (value: VehicleSurchargePolicy[]) => void;
};

const feeTypeOptions = [
  { value: "ExcessMileage", labelKey: "excessMileage" },
  { value: "LateReturn", labelKey: "lateReturn" },
  { value: "Cleaning", labelKey: "cleaning" },
  { value: "Deodorization", labelKey: "deodorization" },
  { value: "Custom", labelKey: "custom" },
] as const;

const calculationOptions = [
  { value: "PerKm", labelKey: "perKm" },
  { value: "PerHour", labelKey: "perHour" },
  { value: "PerDay", labelKey: "perDay" },
  { value: "Fixed", labelKey: "fixed" },
] as const;

const defaultCalculation: Record<VehicleSurchargePolicy["feeType"], VehicleSurchargePolicy["calculationMethod"]> = {
  ExcessMileage: "PerKm",
  LateReturn: "PerHour",
  Cleaning: "Fixed",
  Deodorization: "Fixed",
  Custom: "Fixed",
};

/** Ưu tiên giờ, fallback sang phút (dữ liệu cũ) rồi quy đổi ra giờ. */
function resolveHours(hours?: number | null, minutes?: number | null) {
  if (hours != null && Number(hours) >= 0) return Number(hours);
  if (minutes != null && Number(minutes) >= 0) return Number(Number(minutes) / 60);
  return null;
}

function hoursInputValue(hours?: number | null) {
  if (hours == null) return "";
  return Number.isInteger(hours) ? String(hours) : String(Number(Number(hours).toFixed(2)));
}

function parseHoursInput(value: string) {
  if (!value) return null;
  const hours = Number(value);
  return Number.isFinite(hours) && hours >= 0 ? hours : null;
}

export function isSurchargePoliciesValid(policies: VehicleSurchargePolicy[]) {
  return policies.every((policy) => policy.name.trim() && policy.feeType && policy.calculationMethod && Number(policy.unitPrice) > 0);
}

export function normalizeSurchargePolicies(policies: VehicleSurchargePolicy[]) {
  return policies
    .filter((policy) => policy.name.trim() && Number(policy.unitPrice) > 0)
    .map((policy) => {
      const lateGraceHours =
        policy.lateGraceHours != null && Number(policy.lateGraceHours) >= 0
          ? Number(policy.lateGraceHours)
          : resolveHours(policy.lateGraceHours, policy.lateGraceMinutes);
      const lateDayThresholdHours =
        policy.lateDayThresholdHours != null && Number(policy.lateDayThresholdHours) >= 0
          ? Number(policy.lateDayThresholdHours)
          : resolveHours(policy.lateDayThresholdHours, policy.lateDayThresholdMinutes);
      return {
        ...policy,
        unitPrice: Number(policy.unitPrice),
        includedKm: policy.includedKm != null && Number(policy.includedKm) >= 0 ? Number(policy.includedKm) : null,
        lateGraceHours,
        lateDayThresholdHours,
        // Gửi kèm phút để backend cũ vẫn hiểu (backend mới sẽ ưu tiên giờ).
        lateGraceMinutes: lateGraceHours != null ? Math.round(lateGraceHours * 60) : null,
        lateDayThresholdMinutes: lateDayThresholdHours != null ? Math.round(lateDayThresholdHours * 60) : null,
        lateDailyRate: policy.lateDailyRate != null && Number(policy.lateDailyRate) > 0 ? Number(policy.lateDailyRate) : null,
        maxAmount: policy.maxAmount != null && Number(policy.maxAmount) > 0 ? Number(policy.maxAmount) : null,
      };
    });
}

export default function VehicleSurchargePolicyEditor({ value, onChange }: Props) {
  const { t } = useTranslation("owner");

  function presetFor(type: VehicleSurchargePolicy["feeType"]) {
    const key = type.charAt(0).toLowerCase() + type.slice(1);
    return {
      name: t(`vehicles.form.surcharge.preset.${key}.name`),
      description: t(`vehicles.form.surcharge.preset.${key}.description`),
      calculationMethod: defaultCalculation[type],
    };
  }

  function update(index: number, patch: Partial<VehicleSurchargePolicy>) {
    onChange(value.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  }

  function addPolicy(type: VehicleSurchargePolicy["feeType"] = "ExcessMileage") {
    const preset = presetFor(type);
    onChange([
      ...value,
      {
        feeType: type,
        name: preset.name,
        description: preset.description,
        calculationMethod: preset.calculationMethod,
        unitPrice: 0,
        includedKm: type === "ExcessMileage" ? 300 : null,
        allowanceScope: type === "ExcessMileage" ? "PerDay" : null,
        lateGraceHours: type === "LateReturn" ? 1 : null,
        lateDayThresholdHours: type === "LateReturn" ? 6 : null,
        lateGraceMinutes: type === "LateReturn" ? 60 : null,
        lateDayThresholdMinutes: type === "LateReturn" ? 360 : null,
        lateDailyRate: null,
        maxAmount: null,
        isActive: true,
      },
    ]);
  }

  function removePolicy(index: number) {
    const policy = value[index];
    if (policy.id) {
      update(index, { isActive: false });
      return;
    }
    onChange(value.filter((_, itemIndex) => itemIndex !== index));
  }

  return (
    <div className="rounded-lg border border-ui-border bg-surface-base p-4">
      <div className="mb-3 flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-text-primary">{t("vehicles.form.surcharge.title")}</h3>
          <p className="mt-0.5 text-xs text-text-muted">{t("vehicles.form.surcharge.hint")}</p>
        </div>
        <button type="button" onClick={() => addPolicy()} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md bg-brand-600 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-700">
          <Plus className="h-3.5 w-3.5" /> {t("vehicles.form.surcharge.add")}
        </button>
      </div>

      <div className="space-y-3">
        {value.length === 0 && <p className="rounded-md border border-dashed border-ui-border-strong bg-surface-card px-3 py-4 text-center text-xs text-text-muted">{t("vehicles.form.surcharge.empty")}</p>}
        {value.map((policy, index) => (
          <div key={policy.id ?? index} className={`rounded-md border bg-surface-card p-3 ${policy.isActive ? "border-ui-border" : "border-ui-border opacity-60"}`}>
            <div className="mb-3 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
              <select
                value={policy.feeType}
                onChange={(event) => {
                  const feeType = event.target.value as VehicleSurchargePolicy["feeType"];
                  const preset = presetFor(feeType);
                  update(index, { feeType, name: preset.name, description: preset.description, calculationMethod: preset.calculationMethod });
                }}
                className="h-9 min-w-0 rounded-md border border-ui-border bg-surface-card px-2 text-sm text-text-secondary outline-none focus:border-brand-500"
              >
                {feeTypeOptions.map((option) => <option key={option.value} value={option.value}>{t(`vehicles.form.surcharge.feeType.${option.labelKey}`)}</option>)}
              </select>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <label className="flex items-center gap-1.5 text-xs font-medium text-text-secondary">
                  <input type="checkbox" checked={policy.isActive} onChange={(event) => update(index, { isActive: event.target.checked })} className="h-3.5 w-3.5 rounded border-ui-border-strong text-brand-600" />
                  {t("vehicles.form.surcharge.active")}
                </label>
                <button type="button" onClick={() => removePolicy(index)} aria-label={t("vehicles.form.surcharge.removeAria", { name: policy.name })} className="inline-flex h-9 w-9 items-center justify-center rounded-md text-text-muted hover:bg-red-50 hover:text-red-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <label className="space-y-1">
                <span className="text-xs font-semibold text-text-secondary">{t("vehicles.form.surcharge.name")}</span>
                <input value={policy.name} onChange={(event) => update(index, { name: event.target.value })} className="h-9 w-full rounded-md border border-ui-border px-2 text-sm outline-none focus:border-brand-500" />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-text-secondary">{t("vehicles.form.surcharge.method")}</span>
                <select value={policy.calculationMethod} onChange={(event) => update(index, { calculationMethod: event.target.value as VehicleSurchargePolicy["calculationMethod"] })} className="h-9 w-full rounded-md border border-ui-border bg-surface-card px-2 text-sm outline-none focus:border-brand-500">
                  {calculationOptions.map((option) => <option key={option.value} value={option.value}>{t(`vehicles.form.surcharge.calc.${option.labelKey}`)}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-text-secondary">{t("vehicles.form.surcharge.price")}</span>
                <input type="number" min={0} value={policy.unitPrice || ""} onChange={(event) => update(index, { unitPrice: Number(event.target.value) })} placeholder={t("vehicles.form.surcharge.pricePlaceholder")} className="h-9 w-full rounded-md border border-ui-border px-2 text-sm outline-none focus:border-brand-500" />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-text-secondary">{t("vehicles.form.surcharge.maxAmount")}</span>
                <input type="number" min={0} value={policy.maxAmount ?? ""} onChange={(event) => update(index, { maxAmount: event.target.value ? Number(event.target.value) : null })} placeholder={t("vehicles.form.surcharge.optional")} className="h-9 w-full rounded-md border border-ui-border px-2 text-sm outline-none focus:border-brand-500" />
              </label>
            </div>

            {policy.feeType === "ExcessMileage" && (
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-text-secondary">{t("vehicles.form.surcharge.includedKm")}</span>
                  <input type="number" min={0} value={policy.includedKm ?? ""} onChange={(event) => update(index, { includedKm: event.target.value ? Number(event.target.value) : null })} placeholder={t("vehicles.form.surcharge.includedKmPlaceholder")} className="h-9 w-full rounded-md border border-ui-border px-2 text-sm outline-none focus:border-brand-500" />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-text-secondary">{t("vehicles.form.surcharge.scope")}</span>
                  <select value={policy.allowanceScope ?? "PerBooking"} onChange={(event) => update(index, { allowanceScope: event.target.value as "PerBooking" | "PerDay" })} className="h-9 w-full rounded-md border border-ui-border bg-surface-card px-2 text-sm outline-none focus:border-brand-500">
                    <option value="PerBooking">{t("vehicles.form.surcharge.scopePerBooking")}</option>
                    <option value="PerDay">{t("vehicles.form.surcharge.scopePerDay")}</option>
                  </select>
                </label>
              </div>
            )}

            {policy.feeType === "LateReturn" && (
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-text-secondary">{t("vehicles.form.surcharge.graceHours")}</span>
                  <input type="number" min={0} step={0.5} value={hoursInputValue(resolveHours(policy.lateGraceHours, policy.lateGraceMinutes))} onChange={(event) => { const hours = parseHoursInput(event.target.value); update(index, { lateGraceHours: hours, lateGraceMinutes: hours != null ? Math.round(hours * 60) : null }); }} placeholder={t("vehicles.form.surcharge.gracePlaceholder")} className="h-9 w-full rounded-md border border-ui-border px-2 text-sm outline-none focus:border-brand-500" />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-text-secondary">{t("vehicles.form.surcharge.thresholdHours")}</span>
                  <input type="number" min={0} step={0.5} value={hoursInputValue(resolveHours(policy.lateDayThresholdHours, policy.lateDayThresholdMinutes))} onChange={(event) => { const hours = parseHoursInput(event.target.value); update(index, { lateDayThresholdHours: hours, lateDayThresholdMinutes: hours != null ? Math.round(hours * 60) : null }); }} placeholder={t("vehicles.form.surcharge.thresholdPlaceholder")} className="h-9 w-full rounded-md border border-ui-border px-2 text-sm outline-none focus:border-brand-500" />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-text-secondary">{t("vehicles.form.surcharge.dailyRate")}</span>
                  <input type="number" min={0} value={policy.lateDailyRate ?? ""} onChange={(event) => update(index, { lateDailyRate: event.target.value ? Number(event.target.value) : null })} className="h-9 w-full rounded-md border border-ui-border px-2 text-sm outline-none focus:border-brand-500" />
                </label>
              </div>
            )}

            <label className="mt-3 block space-y-1">
              <span className="text-xs font-semibold text-text-secondary">{t("vehicles.form.surcharge.description")}</span>
              <textarea value={policy.description ?? ""} onChange={(event) => update(index, { description: event.target.value })} rows={2} className="w-full rounded-md border border-ui-border px-2 py-2 text-sm outline-none focus:border-brand-500" />
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}
