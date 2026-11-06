import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, CalendarDays, Car, Check, Clock3, Copy, TicketPercent } from "lucide-react";
import { cn } from "@/utils/cn";
import i18n from "@/i18n";
import { getFormatLocale } from "@/i18n/formatLocale";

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
  return `${new Intl.NumberFormat(getFormatLocale()).format(value)}đ`;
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
  if (vehicleType === "Motorbike") return i18n.t("motorbike", { ns: "common" });
  if (vehicleType === "Car") return i18n.t("car", { ns: "common" });
  return i18n.t("voucherCard.vehicleAll", { ns: "promo" });
}

export function formatVoucherDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(getFormatLocale(), { day: "2-digit", month: "2-digit", year: "numeric" });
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

const STATUS_META: Record<VoucherCardStatus, { labelKey: string; chip: string; dot: string }> = {
  active: {
    labelKey: "voucherCard.status.active",
    chip: "border-emerald-100 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
  upcoming: {
    labelKey: "voucherCard.status.upcoming",
    chip: "border-blue-100 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-300",
    dot: "bg-blue-500",
  },
  ended: {
    labelKey: "voucherCard.status.ended",
    chip: "border-ui-border bg-surface-subtle text-text-secondary dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary",
    dot: "bg-slate-400",
  },
  used: {
    labelKey: "voucherCard.status.used",
    chip: "border-ui-border bg-surface-subtle text-text-secondary dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary",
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
  const { t } = useTranslation("promo");
  const endLabel = formatVoucherDate(data.endAt);
  const usagePercent = voucherUsagePercent(data.usageCount, data.maxUsageCount);
  const expiringSoon = data.status === "active" && isVoucherExpiringSoon(data.endAt);
  const status = STATUS_META[data.status];
  const muted = data.status === "used" || data.status === "ended";

  const conditions = [
    data.minOrderAmount ? t("voucherCard.minOrder", { amount: formatVoucherCurrency(data.minOrderAmount) }) : null,
    data.maxDiscountAmount ? t("voucherCard.maxDiscount", { amount: formatVoucherCurrency(data.maxDiscountAmount) }) : null,
  ].filter(Boolean);

  return (
    <article className={cn(
      "flex h-full min-w-0 flex-col gap-3 rounded-2xl border bg-surface-card p-4 shadow-sm dark:bg-surface-elevated",
      muted ? "border-ui-border opacity-75" : "border-ui-border",
      highlight && "!border-brand-400 ring-2 ring-brand-500/25",
    )}>
      <div className="flex flex-wrap items-center gap-1.5 [&>span]:px-2 [&>span]:py-0.5 [&>span]:text-xs">
        <span className={cn("inline-flex items-center gap-1.5 rounded-full border font-semibold", status.chip)}>
          <span className={cn("h-1.5 w-1.5 rounded-full", status.dot)} />
          {t(status.labelKey)}
        </span>
        {expiringSoon && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-100 bg-amber-50 font-semibold text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
            <Clock3 className="h-3 w-3" /> {t("voucherCard.expiringSoon")}
          </span>
        )}
        {badge}
      </div>

      <div className="flex items-start gap-3">
        <div className={cn(
          "flex min-h-20 w-20 shrink-0 flex-col items-center justify-center rounded-xl border px-2 py-3 text-center",
          muted ? "border-ui-border bg-surface-subtle text-text-secondary" : "border-brand-100 bg-brand-50 text-brand-700 dark:border-brand-500/20 dark:bg-brand-500/10 dark:text-brand-300",
        )}>
          <span className="text-[10px] font-semibold uppercase tracking-wider">{t("voucherCard.discountLabel")}</span>
          <span className="mt-1 break-all text-2xl font-bold leading-none tracking-tight">{formatVoucherStub(data.discountType, data.discountValue)}</span>
        </div>
        <div className="min-w-0 flex-1 pt-0.5">
          <h3 title={data.name} className="line-clamp-2 text-sm font-bold leading-5 text-text-primary">{data.name}</h3>
          {data.description && <p title={data.description} className="mt-1.5 line-clamp-1 text-xs leading-5 text-text-secondary">{data.description}</p>}
          {conditions.length > 0 && <p className="mt-1.5 text-xs font-medium leading-5 text-brand-700 dark:text-brand-300">{conditions.join(" · ")}</p>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-secondary">
        <span className="inline-flex items-center gap-1"><Car className="h-3.5 w-3.5 shrink-0" />{formatVoucherVehicle(data.vehicleType)}</span>
        {endLabel && <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5 shrink-0" />{t("voucherCard.expiry", { date: endLabel })}</span>}
      </div>

      {showCode && (
        <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-dashed border-brand-200 bg-brand-50/40 px-2.5 py-1 dark:border-brand-700 dark:bg-brand-950/20">
          <code title={data.code} className="min-w-0 truncate text-xs font-semibold tracking-wide text-text-primary">{data.code}</code>
          {onCopyCode && (
            <button type="button" onClick={onCopyCode} aria-label={t("voucherCard.copyAria")} className="inline-flex min-h-8 shrink-0 items-center justify-center gap-1 rounded-md px-2 text-xs font-semibold text-brand-700 hover:bg-brand-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:hover:bg-brand-900/40">
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? t("voucherCard.copied") : t("voucherCard.copy")}
            </button>
          )}
        </div>
      )}

      <div className="mt-auto space-y-3 border-t border-ui-border pt-3">
        {usagePercent !== null ? (
          <div className="flex items-center gap-2 text-xs text-text-secondary">
            <span className="shrink-0">{t("voucherCard.usageLabel")}</span>
            <div role="progressbar" aria-label={t("voucherCard.usageAria")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(usagePercent)} className="h-1 flex-1 overflow-hidden rounded-full bg-surface-subtle">
              <div className={cn("h-full rounded-full", usagePercent >= 80 ? "bg-amber-500" : "bg-brand-500")} style={{ width: `${usagePercent}%` }} />
            </div>
            <span className="font-semibold tabular-nums text-brand-700 dark:text-brand-300">{Math.round(usagePercent)}%</span>
          </div>
        ) : !showCode ? (
          <code title={data.code} className="block truncate text-xs font-semibold text-text-secondary">{data.code}</code>
        ) : null}

        {(onOpenDetail || action) && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {onOpenDetail && (
              <button type="button" onClick={onOpenDetail} className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-ui-border px-3 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:hover:bg-brand-950/30">
                {t("voucherCard.detail")} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            {action && (
              <button type="button" onClick={action.onClick} disabled={action.pending} className={cn(
                "inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap !rounded-lg px-3 py-2 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-60",
                action.tone === "success"
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300"
                  : action.tone === "ghost"
                    ? "border border-ui-border bg-surface-card text-text-secondary hover:bg-surface-base"
                    : "ui-primary",
              )}>
                {action.icon ?? <TicketPercent className="h-3.5 w-3.5" />}
                {action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
