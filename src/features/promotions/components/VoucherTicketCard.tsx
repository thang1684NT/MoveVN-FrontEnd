import type { ReactNode } from "react";
import { ArrowRight, CalendarDays, Car, Check, Clock3, Copy, TicketPercent } from "lucide-react";
import { cn } from "@/utils/cn";

export type VoucherCardStatus = "active" | "upcoming" | "ended" | "used";

/** Dữ liệu chuẩn hoá cho thẻ voucher, dùng chung giữa các trang khuyến mãi. */
export type VoucherCardData = {
  key: string;
  code: string;
  name: string;
  description?: string | null;
  discountType: string;
  discountValue: number;
  maxDiscountAmount?: number | null;
  minOrderAmount?: number | null;
  vehicleType: string;
  endAt?: string | null;
  usageCount: number;
  maxUsageCount: number;
  status: VoucherCardStatus;
  usedAt?: string | null;
};

export function formatVoucherCurrency(value: number) {
  return `${new Intl.NumberFormat("vi-VN").format(value)}đ`;
}

/** Rút gọn mức giảm cho thẻ vé: 50000 -> 50k, 500 -> 500đ. */
export function formatVoucherStub(discountType: string, discountValue: number) {
  if (discountType === "Percentage") return `${discountValue}%`;
  if (discountValue >= 1000) {
    const thousands = discountValue / 1000;
    return `${Number.isInteger(thousands) ? thousands : thousands.toFixed(1)}k`;
  }
  return formatVoucherCurrency(discountValue);
}

export function formatVoucherVehicle(vehicleType: string) {
  if (vehicleType === "Motorbike") return "Xe máy";
  if (vehicleType === "Car") return "Ô tô";
  return "Tất cả phương tiện";
}

export function formatVoucherDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function voucherUsagePercent(usageCount: number, maxUsageCount: number) {
  if (!maxUsageCount || maxUsageCount <= 0) return null;
  return Math.min(100, Math.max(0, (usageCount / maxUsageCount) * 100));
}

export function voucherDaysLeft(endAt?: string | null) {
  if (!endAt) return null;
  const diff = new Date(endAt).getTime() - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function isVoucherExpiringSoon(endAt?: string | null) {
  const days = voucherDaysLeft(endAt);
  return days !== null && days > 0 && days <= 3;
}

type VoucherTicketCardProps = {
  action?: {
    icon?: ReactNode;
    label: string;
    onClick: () => void;
    pending?: boolean;
    tone?: "primary" | "success" | "ghost";
  };
  badge?: ReactNode;
  copied?: boolean;
  data: VoucherCardData;
  highlight?: boolean;
  onCopyCode?: () => void;
  onOpenDetail?: () => void;
  showCode?: boolean;
};

const STATUS_META: Record<VoucherCardStatus, { label: string; chip: string; dot: string }> = {
  active: {
    label: "Đang diễn ra",
    chip: "border-emerald-100 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
  upcoming: {
    label: "Sắp diễn ra",
    chip: "border-blue-100 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-300",
    dot: "bg-blue-500",
  },
  ended: {
    label: "Đã kết thúc",
    chip: "border-slate-200 bg-slate-100 text-slate-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300",
    dot: "bg-slate-400",
  },
  used: {
    label: "Đã dùng",
    chip: "border-slate-200 bg-slate-100 text-slate-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300",
    dot: "bg-slate-400",
  },
};

export default function VoucherTicketCard({
  action,
  badge,
  copied = false,
  data,
  highlight = false,
  onCopyCode,
  onOpenDetail,
  showCode = false,
}: VoucherTicketCardProps) {
  const endLabel = formatVoucherDate(data.endAt);
  const usagePercent = voucherUsagePercent(data.usageCount, data.maxUsageCount);
  const expiringSoon = data.status === "active" && isVoucherExpiringSoon(data.endAt);
  const status = STATUS_META[data.status];
  const muted = data.status === "used" || data.status === "ended";

  const capLabel = data.maxDiscountAmount
    ? `Tối đa ${formatVoucherCurrency(data.maxDiscountAmount)}`
    : data.minOrderAmount
      ? `Đơn từ ${formatVoucherCurrency(data.minOrderAmount)}`
      : "Ưu đãi MoveVN";

  return (
    <article
      className={cn(
        "group relative flex h-full min-h-[216px] overflow-hidden rounded-2xl border bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-xl hover:shadow-violet-900/10 dark:bg-neutral-900",
        muted
          ? "border-slate-200 opacity-75 dark:border-neutral-800"
          : "border-slate-200/80 dark:border-neutral-800",
        highlight && "border-brand-500 ring-2 ring-brand-500/60 shadow-lg",
      )}
    >
      <div className="relative flex w-[104px] shrink-0 flex-col items-center justify-between overflow-hidden bg-gradient-to-br from-violet-600 via-violet-700 to-indigo-800 px-2.5 py-4 text-center text-white sm:w-28 sm:px-3">
        <span className="pointer-events-none absolute -left-8 -top-8 h-24 w-24 rounded-full bg-white/15 blur-2xl" />
        <span className="relative text-[9px] font-extrabold uppercase tracking-[0.17em] text-white/75 sm:text-[10px]">Voucher</span>
        <div className="relative">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-violet-100">Giảm</p>
          <p className="mt-1 break-words text-2xl font-black leading-none tracking-tight sm:text-3xl">
            {formatVoucherStub(data.discountType, data.discountValue)}
          </p>
        </div>
        <div className="relative w-full border-t border-dashed border-white/40 pt-2">
          <span className="text-[9px] font-semibold leading-tight text-white/85">{capLabel}</span>
        </div>
      </div>

      <div aria-hidden="true" className="relative flex w-0 shrink-0 flex-col justify-between py-3">
        <span className="absolute -top-2.5 left-1/2 h-5 w-5 -translate-x-1/2 rounded-full border-b border-slate-200 bg-slate-100/70 dark:border-neutral-800 dark:bg-surface-base" />
        <span className="mx-auto w-px flex-1 border-l-2 border-dashed border-slate-200 dark:border-neutral-700" />
        <span className="absolute -bottom-2.5 left-1/2 h-5 w-5 -translate-x-1/2 rounded-full border-t border-slate-200 bg-slate-100/70 dark:border-neutral-800 dark:bg-surface-base" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between p-4 pl-4 sm:p-5 sm:pl-5">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold", status.chip)}>
              <span className={cn("h-1.5 w-1.5 rounded-full", status.dot)} />
              {status.label}
            </span>
            {expiringSoon && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-100 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
                <Clock3 className="h-3 w-3" /> Sắp hết hạn
              </span>
            )}
            {badge}
          </div>

          <h3 className="mt-2.5 line-clamp-2 text-sm font-extrabold leading-snug text-slate-900 transition-colors group-hover:text-violet-700 sm:text-base dark:text-white dark:group-hover:text-violet-300">
            {data.name}
          </h3>
          {data.description && (
            <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500 dark:text-neutral-400">{data.description}</p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-slate-500 dark:text-neutral-400">
            <span className="inline-flex items-center gap-1">
              <Car className="h-3.5 w-3.5 text-slate-400" />
              {formatVoucherVehicle(data.vehicleType)}
            </span>
            {endLabel && (
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5 text-slate-400" />HSD: {endLabel}
              </span>
            )}
          </div>

          {showCode && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 font-mono text-[11px] font-bold tracking-wider text-slate-800 dark:bg-neutral-800 dark:text-neutral-100">
              {data.code}
              {onCopyCode && (
                <button
                  type="button"
                  onClick={onCopyCode}
                  aria-label="Sao chép mã"
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 transition hover:bg-white hover:text-violet-700 dark:hover:bg-neutral-700 dark:hover:text-violet-300"
                >
                  {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  {copied ? "Đã copy" : "Copy"}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="mt-4 space-y-3 border-t border-slate-100 pt-3 dark:border-neutral-800">
          {usagePercent !== null ? (
            <div className="w-full max-w-[240px]">
              <div className="mb-1 flex justify-between gap-1 text-[9px] font-semibold text-slate-400">
                <span>Đã dùng</span>
                <span className="text-violet-700 dark:text-violet-300">{Math.round(usagePercent)}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-neutral-800">
                <div
                  className={cn(
                    "h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-500",
                    usagePercent >= 80 && "bg-gradient-to-r from-amber-500 to-rose-500",
                  )}
                  style={{ width: `${usagePercent}%` }}
                />
              </div>
            </div>
          ) : (
            <span className="truncate font-mono text-[10px] font-bold tracking-wider text-slate-500 dark:text-neutral-400">{data.code}</span>
          )}

          {(onOpenDetail || action) && (
            <div className="flex flex-wrap items-center gap-2">
              {onOpenDetail && (
                <button
                  type="button"
                  onClick={onOpenDetail}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-violet-50 px-3 py-2 text-[11px] font-bold text-violet-700 transition-colors hover:bg-violet-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 sm:flex-none dark:bg-violet-500/10 dark:text-violet-300 dark:hover:bg-violet-500 dark:hover:text-white"
                >
                  Chi tiết <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </button>
              )}
              {action && (
                <button
                  type="button"
                  onClick={action.onClick}
                  disabled={action.pending}
                  className={cn(
                    "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 disabled:opacity-60 sm:flex-none",
                    action.tone === "success"
                      ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white dark:bg-emerald-500/10 dark:text-emerald-300"
                      : action.tone === "ghost"
                        ? "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300"
                        : "bg-violet-600 text-white shadow-sm shadow-violet-600/25 hover:bg-violet-700",
                  )}
                >
                  {action.icon ?? <TicketPercent className="h-3.5 w-3.5" />}
                  {action.label}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
