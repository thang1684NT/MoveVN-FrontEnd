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

function formatHours(minutes: number) {
  const hours = minutes / 60;
  return Number.isInteger(hours) ? String(hours) : hours.toFixed(1).replace(/\.0$/, "");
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
    return (
      <>
        Phụ phí phát sinh nếu hoàn trả xe trễ giờ
        {policy.lateGraceMinutes != null && policy.lateGraceMinutes > 0 ? (
          <>
            , miễn trễ <strong>{formatHours(policy.lateGraceMinutes)} giờ</strong> đầu
          </>
        ) : null}
        {policy.lateDayThresholdMinutes != null && policy.lateDayThresholdMinutes > 0 ? (
          <>
            . Trường hợp trễ quá <strong>{formatHours(policy.lateDayThresholdMinutes)} giờ</strong> phụ phí thêm{" "}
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
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/5">
      <div className="mb-3 flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300">
          <BadgeInfo className="h-3.5 w-3.5" />
        </div>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Phụ phí có thể phát sinh</h2>
      </div>
      <div className="space-y-2">
        {items.map((policy) => (
          <div key={policy.id ?? policy.name} className="rounded-lg bg-slate-50 p-3 text-sm dark:bg-white/10">
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold text-slate-800 dark:text-slate-100">
                {policy.name}
                {!policy.isActive && <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-500">Tắt</span>}
              </p>
              <p className="shrink-0 text-right font-bold text-slate-900 dark:text-white">{calculationLabel(policy)}</p>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{descriptionNode(policy)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
