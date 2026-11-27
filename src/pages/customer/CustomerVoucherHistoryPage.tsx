import { History } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import EmptyState from "@/components/common/EmptyState";
import PromotionDetailModal, { type PromotionDetailSlide } from "@/components/home/PromotionDetailModal";
import VoucherTicketCard from "@/features/promotions/components/VoucherTicketCard";
import { getVoucherWallet } from "@/features/voucherClaims/services/voucherClaimService";
import type { VoucherClaimResponse } from "@/features/voucherClaims/types";
import {
  isExhaustedVoucher,
  isExpiredVoucher,
  isInvalidVoucher,
  isUsedVoucher,
} from "@/features/voucherClaims/utils/voucherWalletStatus";
import { showToast } from "@/components/common/toastStore";
import i18n from "@/i18n";

type HistoryTab = "invalid" | "used";

const HISTORY_TABS: { value: HistoryTab; labelKey: string }[] = [
  { value: "invalid", labelKey: "history.tabInvalid" },
  { value: "used", labelKey: "history.tabUsed" },
];

function toDetailSlide(voucher: VoucherClaimResponse, warning: string): PromotionDetailSlide {
  return {
    id: voucher.promotionId,
    promotionId: voucher.promotionId,
    title: voucher.name,
    caption: voucher.description,
    code: voucher.code,
    popupTitle: voucher.name,
    popupDescription: voucher.description ?? null,
    popupCtaLabel: i18n.t("wallet.useNow", { ns: "promo" }),
    promotionName: voucher.name,
    discountType: voucher.discountType,
    discountValue: voucher.discountValue,
    vehicleType: voucher.vehicleType,
    startAt: voucher.startAt,
    endAt: voucher.endAt,
    minOrderAmount: voucher.minOrderAmount,
    maxDiscountAmount: voucher.maxDiscountAmount,
    usageCount: voucher.usageCount,
    maxUsageCount: voucher.maxUsageCount,
    warning,
  };
}

export default function CustomerVoucherHistoryPage() {
  const { t } = useTranslation("promo");
  const [vouchers, setVouchers] = useState<VoucherClaimResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<HistoryTab>("invalid");
  const [selected, setSelected] = useState<PromotionDetailSlide | null>(null);

  const fetchWallet = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getVoucherWallet();
      setVouchers(Array.isArray(data) ? data : []);
    } catch {
      showToast({ type: "error", title: t("errorTitle"), message: t("history.loadError") });
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { void fetchWallet(); }, [fetchWallet]);

  const invalid = useMemo(() => vouchers.filter(isInvalidVoucher), [vouchers]);
  const used = useMemo(
    () => vouchers.filter((voucher) => isUsedVoucher(voucher) && !isInvalidVoucher(voucher)),
    [vouchers],
  );
  const counts: Record<HistoryTab, number> = { invalid: invalid.length, used: used.length };
  const displayed = tab === "used" ? used : invalid;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 pb-8">
      <h1 className="sr-only">{t("history.pageTitle")}</h1>

      <DashboardHeader
        eyebrow={t("history.eyebrow")}
        title={t("history.title")}
        description={t("history.description")}
        actions={
          <Link
            to="/customer/voucher-wallet"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-ui-border bg-surface-card px-4 py-2 text-sm font-medium text-text-secondary transition hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary"
          >
            <History className="h-4 w-4" />
            {t("history.backToWallet")}
          </Link>
        }
      />

      <div
        className="inline-flex flex-wrap gap-1 rounded-xl border border-ui-border bg-surface-card p-1 dark:bg-surface-elevated"
        role="tablist"
        aria-label={t("history.filtersAria")}
      >
        {HISTORY_TABS.map((item) => {
          const active = item.value === tab;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.value)}
              className={
                active
                  ? "inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white transition"
                  : "inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-text-muted transition hover:text-text-secondary dark:text-text-muted dark:hover:text-text-secondary"
              }
            >
              {t(item.labelKey)}
              <span className={active ? "rounded-full bg-white/20 px-1.5 py-0.5 text-[11px]" : "rounded-full bg-surface-subtle px-1.5 py-0.5 text-[11px] dark:bg-surface-elevated"}>
                {counts[item.value]}
              </span>
            </button>
          );
        })}
      </div>

      {loading && (
        <div className="flex justify-center rounded-2xl border border-ui-border bg-surface-card py-16 dark:border-ui-border dark:bg-surface-elevated">
          <LoadingSpinner className="h-8 w-8" />
        </div>
      )}

      {!loading && displayed.length === 0 && (
        <EmptyState
          title={tab === "used" ? t("history.emptyUsedTitle") : t("history.emptyInvalidTitle")}
          description={tab === "used" ? t("history.emptyUsedDescription") : t("history.emptyInvalidDescription")}
        />
      )}

      {!loading && displayed.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {displayed.map((voucher) => {
            const usedVoucher = isUsedVoucher(voucher);
            const exhaustedVoucher = isExhaustedVoucher(voucher);
            const expiredVoucher = isExpiredVoucher(voucher);
            const statusLabel = expiredVoucher
              ? t("history.reasonExpired")
              : usedVoucher
                ? t("history.statusUsed")
                : t("history.reasonOutOfUsage");
            const warning = expiredVoucher
              ? t("history.warningExpired")
              : usedVoucher
                ? null
                : exhaustedVoucher
                  ? t("history.warningOutOfUsage")
                  : null;

            return (
              <VoucherTicketCard
                key={voucher.id}
                data={{
                  key: String(voucher.id),
                  code: voucher.code,
                  name: voucher.name,
                  description: voucher.description,
                  discountType: voucher.discountType,
                  discountValue: voucher.discountValue,
                  maxDiscountAmount: voucher.maxDiscountAmount,
                  minOrderAmount: voucher.minOrderAmount,
                  vehicleType: voucher.vehicleType,
                  startAt: voucher.startAt,
                  endAt: voucher.endAt,
                  usageCount: voucher.usageCount,
                  maxUsageCount: voucher.maxUsageCount,
                  status: usedVoucher ? "used" : "ended",
                  usedAt: voucher.usedAt,
                }}
                statusLabel={statusLabel}
                onOpenDetail={() => setSelected(toDetailSlide(voucher, warning ?? ""))}
              />
            );
          })}
        </div>
      )}

      <PromotionDetailModal slide={selected} onClose={() => setSelected(null)} hideCta />
    </div>
  );
}
