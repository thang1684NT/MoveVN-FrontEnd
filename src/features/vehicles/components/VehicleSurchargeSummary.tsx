import { BadgeInfo } from "lucide-react";
import type { ReactNode } from "react";
import type { VehicleSurchargePolicy } from "@/features/vehicles/types";

type Props = {
  policies?: VehicleSurchargePolicy[];
  showInactive?: boolean;
};

function formatCurrency(value: number) {
  return `${value.toLocaleString("vi-VN")}đ`;
}

function calculationLabel(policy: VehicleSurchargePolicy) {
  if (policy.calculationMethod === "PerKm") return `${formatCurrency(policy.unitPrice)}/km`;
  if (policy.calculationMethod === "PerHour") return `${formatCurrency(policy.unitPrice)}/giờ`;
  if (policy.calculationMethod === "PerDay") return `${formatCurrency(policy.unitPrice)}/ngày`;
  return formatCurrency(policy.unitPrice);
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

function descriptionNode(policy: VehicleSurchargePolicy): ReactNode {
  if (policy.feeType === "ExcessMileage" && policy.includedKm != null) {
    return (
      <>
        Phụ phí phát sinh nếu di chuyển quá <strong>{policy.includedKm.toLocaleString("vi-VN")} km</strong>{" "}
        {policy.allowanceScope === "PerBooking" ? "trong toàn bộ chuyến thuê" : "khi thuê xe 1 ngày"}
        {policy.maxAmount != null ? <>. Tối đa <strong>{formatCurrency(policy.maxAmount)}</strong></> : null}
      </>
    );
  }

  if (policy.feeType === "LateReturn") {
    const graceHours = resolveGraceHours(policy);
    const dayThresholdHours = resolveDayThresholdHours(policy);
    return (
      <>
        Phụ phí phát sinh nếu hoàn trả xe trễ giờ
        {graceHours != null && graceHours > 0 ? (
          <>
            , miễn trễ <strong>{formatHours(graceHours)} giờ</strong> đầu
          </>
        ) : null}
        {dayThresholdHours != null && dayThresholdHours > 0 ? (
          <>
            . Trường hợp trễ quá <strong>{formatHours(dayThresholdHours)} giờ</strong> phụ phí thêm{" "}
            <strong>1 ngày</strong>
          </>
        ) : null}
        {policy.lateDailyRate != null ? <> ({formatCurrency(policy.lateDailyRate)}/ngày)</> : null}
        {policy.maxAmount != null ? <>. Tối đa <strong>{formatCurrency(policy.maxAmount)}</strong></> : null}
      </>
    );
  }

  return (
    <>
      {policy.description || "Phụ phí có thể phát sinh theo tình trạng xe khi hoàn trả."}
      {policy.maxAmount != null ? <> Tối đa <strong>{formatCurrency(policy.maxAmount)}</strong>.</> : null}
    </>
  );
}

export default function VehicleSurchargeSummary({ policies = [], showInactive = false }: Props) {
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
        <h2 className="text-sm font-semibold text-[color:var(--color-action)] dark:text-brand-300">Phụ phí có thể phát sinh</h2>
      </div>
      <div className="space-y-2">
        {items.map((policy) => (
          <div key={policy.id ?? policy.name} className="rounded-lg bg-surface-base p-3 text-sm dark:bg-surface-elevated">
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold text-text-primary dark:text-text-primary">
                {policy.name}
                {!policy.isActive && <span className="ml-2 rounded-full bg-surface-subtle px-2 py-0.5 text-caption font-semibold text-text-muted">Tắt</span>}
              </p>
              <p className="shrink-0 text-right font-bold text-text-primary dark:text-white">{calculationLabel(policy)}</p>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-text-secondary dark:text-text-secondary">{descriptionNode(policy)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
