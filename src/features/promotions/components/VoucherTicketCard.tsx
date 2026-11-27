import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Clock3, Lock, TicketPercent } from "lucide-react";
import { cn } from "@/utils/cn";
import { getFormatLocale } from "@/i18n/formatLocale";
import { useVoucherTiming, type VoucherPhase } from "./voucherTiming";

export { formatVoucherDate, isVoucherExpiringSoon, voucherDaysLeft } from "./voucherTiming";

// Extended status includes wallet-specific states
export type VoucherCardStatus = VoucherPhase | "ExpiredUnused" | "AvailableToClaim" | "UpcomingToClaim" | "Available" | "Upcoming" | "Used" | "Blocked";

/** Shared compact voucher ticket used by the hunt and wallet pages. */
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
  startAt?: string | null;
  endAt?: string | null;
  usageCount: number;
  maxUsageCount: number;
  status: VoucherCardStatus;
  usedAt?: string | null;
  statusLabel?: string; // Override label for wallet display
};

/** Compact VND amount: 1500000 -> 1,5tr (vi) / 1.5M (en); 50000 -> 50k. */
export function formatVoucherAmount(value: number) {
  const locale = getFormatLocale();
  const decimal = locale === "en-US" ? "." : ",";
  if (value >= 1_000_000) {
    const millions = value / 1_000_000;
    const text = Number.isInteger(millions) ? String(millions) : millions.toFixed(1).replace(".", decimal);
    return locale === "en-US" ? `${text}M` : `${text}tr`;
  }
  if (value >= 1000) {
    const thousands = value / 1000;
    return `${Number.isInteger(thousands) ? thousands : Math.round(thousands)}k`;
  }
  return `${new Intl.NumberFormat(locale).format(value)}đ`;
}

/** Compact amount for the ticket stub: 50000 -> 50k, 500 -> 500đ. */
export function formatVoucherStub(discountType: string, discountValue: number) {
  if (discountType === "Percentage") return `${discountValue}%`;
  return formatVoucherAmount(discountValue);
}

type VoucherTicketCardProps = {
  action?: {
    icon?: ReactNode;
    label: string;
    onClick: () => void;
    pending?: boolean;
    /** Blocks the primary action when the campaign itself cannot be used. */
    disabled?: boolean;
    /** Shown as the native tooltip on hover; the card itself stays compact. */
    disabledReason?: string;
    /** Fired on click even while blocked, so the page can explain why (toast). */
    onBlocked?: () => void;
    tone?: "primary" | "success" | "ghost";
  };
  /** Small corner chip, e.g. the hunt page "found" highlight. */
  badge?: ReactNode;
  data: VoucherCardData;
  highlight?: boolean;
  /** Opens the detail modal, where full conditions are shown. */
  onOpenDetail?: () => void;
  /** Ghi đè nhãn trạng thái khi thẻ không có CTA (dùng cho trang Lịch sử). */
  statusLabel?: string | null;
};

const STATUS_META: Record<VoucherCardStatus, { labelKey: string; dot: string }> = {
  active: { labelKey: "voucherCard.status.active", dot: "bg-emerald-500" },
  upcoming: { labelKey: "voucherCard.status.upcoming", dot: "bg-blue-500" },
  ended: { labelKey: "voucherCard.status.ended", dot: "bg-slate-400" },
  used: { labelKey: "voucherCard.status.used", dot: "bg-slate-400" },
  ExpiredUnused: { labelKey: "voucherCard.status.expiredUnused", dot: "bg-slate-400" },
  AvailableToClaim: { labelKey: "voucherCard.status.availableToClaim", dot: "bg-emerald-500" },
  UpcomingToClaim: { labelKey: "voucherCard.status.upcomingToClaim", dot: "bg-blue-500" },
  // Wallet statuses
  Available: { labelKey: "voucherCard.status.active", dot: "bg-emerald-500" },
  Upcoming: { labelKey: "voucherCard.status.upcoming", dot: "bg-blue-500" },
  Used: { labelKey: "voucherCard.status.used", dot: "bg-slate-400" },
  Blocked: { labelKey: "voucherCard.status.blocked", dot: "bg-red-500" },
};

export default function VoucherTicketCard({
  action,
  badge,
  data,
  highlight = false,
  onOpenDetail,
  statusLabel = null,
}: VoucherTicketCardProps) {
  const { t } = useTranslation("promo");
  const locale = getFormatLocale();

  // Map wallet statuses to VoucherPhase for timing hook
  const mapToPhase = (status: VoucherCardStatus): VoucherPhase => {
    switch (status) {
      case "Available":
      case "AvailableToClaim":
      case "active":
        return "active";
      case "Upcoming":
      case "UpcomingToClaim":
      case "upcoming":
        return "upcoming";
      case "ExpiredUnused":
      case "ended":
      case "Blocked":
        return "ended";
      case "Used":
      case "used":
        return "used";
      default:
        return "active";
    }
  };

  const phaseForTiming = mapToPhase(data.status);
  const timing = useVoucherTiming({
    status: phaseForTiming,
    startAt: data.startAt,
    endAt: data.endAt,
    usedAt: data.usedAt,
    t,
  });
  const phase = timing.phase;
  const statusMeta = STATUS_META[data.status] ?? STATUS_META[phase];
  const muted = data.status === "Used" || data.status === "used" || data.status === "ExpiredUnused" || data.status === "ended";
  const percent = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(data.discountValue);

  const headline = data.discountType === "Percentage"
    ? data.maxDiscountAmount && data.maxDiscountAmount > 0
      ? t("voucherCard.headlinePercentCap", { percent, max: formatVoucherAmount(data.maxDiscountAmount) })
      : t("voucherCard.headlinePercent", { percent })
    : t("voucherCard.headlineFixed", { amount: formatVoucherAmount(data.discountValue) });

  const minOrder = data.minOrderAmount && data.minOrderAmount > 0
    ? t("voucherCard.minOrder", { amount: formatVoucherAmount(data.minOrderAmount) })
    : t("voucherCard.noMinOrder");

  const disabledReason = action?.disabled
    ? action.disabledReason ?? t("voucherCard.reasonUnavailable")
    : null;

  return (
    <article
      className={cn(
        "relative flex h-full min-w-0 overflow-visible rounded-xl border border-ui-border bg-surface-card shadow-xs transition hover:z-30 hover:shadow-sm focus-within:z-30 dark:bg-surface-elevated",
        highlight && "border-brand-400 ring-2 ring-brand-500/20",
        muted && "opacity-80",
      )}
    >
      <div
        className={cn(
          "flex w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-l-xl px-1.5 py-2.5 text-center text-white sm:w-24",
          muted
            ? "bg-gradient-to-br from-slate-400 to-slate-500"
            : "bg-gradient-to-br from-brand-700 via-brand-600 to-fuchsia-500",
        )}
      >
        <TicketPercent className="h-3.5 w-3.5 opacity-90" aria-hidden="true" />
        <span className="max-w-full break-words text-lg font-bold leading-none tracking-tight">
          {formatVoucherStub(data.discountType, data.discountValue)}
        </span>
        <span className="text-[8px] font-semibold uppercase tracking-[0.18em] opacity-90">MoveVN</span>
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2.5 sm:px-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-start justify-between gap-2">
            <h3 title={data.name} className="min-w-0 flex-1 truncate text-xs font-semibold leading-5 text-text-primary">
              {data.name}
            </h3>
            {badge}
          </div>

          <p className="mt-0.5 truncate text-xs font-semibold leading-5 text-brand-700 dark:text-brand-300">{headline}</p>
          <p className="truncate text-[11px] leading-4 text-text-secondary">{minOrder}</p>

          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-text-muted">
            <span
              className={cn(
                "inline-flex items-center gap-1 whitespace-nowrap",
                phase === "active" && timing.urgent && "font-semibold text-amber-700 dark:text-amber-300",
              )}
            >
              <Clock3 className="h-3 w-3 shrink-0" aria-hidden="true" />
              {timing.chipLabel}
            </span>
            {onOpenDetail && (
              <button
                type="button"
                onClick={onOpenDetail}
                className="shrink-0 rounded text-[11px] font-semibold text-brand-700 underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-brand-300"
              >
                {t("voucherCard.conditions")}
              </button>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-stretch">
          {action ? (
            <span className="group relative inline-flex">
              <button
                type="button"
                onClick={() => {
                  if (action.pending) return;
                  if (action.disabled) {
                    action.onBlocked?.();
                    return;
                  }
                  action.onClick();
                }}
                disabled={action.pending}
                aria-disabled={action.disabled || undefined}
                aria-label={disabledReason ? `${action.label} — ${disabledReason}` : action.label}
                className={cn(
                  "inline-flex min-h-7 min-w-[3.25rem] items-center justify-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 text-[11px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500",
                  action.disabled
                    ? "cursor-not-allowed border-ui-border bg-surface-subtle text-text-disabled"
                    : action.tone === "success"
                      ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                      : action.tone === "ghost"
                        ? "border-ui-border bg-surface-card text-text-secondary hover:bg-surface-base"
                        : "border-brand-600 bg-surface-card text-brand-700 hover:bg-brand-50 dark:border-brand-500 dark:bg-transparent dark:text-brand-300 dark:hover:bg-brand-500/10",
                )}
              >
                {action.disabled
                  ? <Lock className="h-3 w-3" aria-hidden="true" />
                  : action.icon ?? <TicketPercent className="h-3 w-3" aria-hidden="true" />}
                {action.label}
              </button>
              {disabledReason && (
                <>
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-max max-w-[15rem] -translate-x-1/2 rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium leading-4 text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 dark:bg-slate-800"
                  >
                    {disabledReason}
                    <span className="absolute left-1/2 top-full -mt-1 h-2 w-2 -translate-x-1/2 rotate-45 border-b border-r border-white/10 bg-slate-900 dark:bg-slate-800" aria-hidden="true" />
                  </span>
                  <span className="sr-only">{disabledReason}</span>
                </>
              )}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-surface-subtle px-2 py-1 text-[11px] font-semibold text-text-secondary">
              <span className={cn("h-1.5 w-1.5 rounded-full", statusMeta.dot)} aria-hidden="true" />
              {statusLabel ?? t(statusMeta.labelKey)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
