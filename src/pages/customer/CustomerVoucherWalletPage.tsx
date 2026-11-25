import { Info, Sparkles, TicketPercent, Wallet } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import PromotionDetailModal, { type PromotionDetailSlide } from "@/components/home/PromotionDetailModal";
import VoucherTicketCard, { isVoucherExpiringSoon } from "@/features/promotions/components/VoucherTicketCard";
import { formatVoucherDateTime } from "@/features/promotions/components/voucherTiming";
import VoucherToolbar from "@/features/promotions/components/VoucherToolbar";
import { getVoucherWallet } from "@/features/voucherClaims/services/voucherClaimService";
import type { VoucherAvailabilityReasonCode, VoucherClaimResponse } from "@/features/voucherClaims/types";
import {
  isInvalidVoucher,
  isUsedVoucher,
} from "@/features/voucherClaims/utils/voucherWalletStatus";
import { showToast } from "@/components/common/toastStore";
import i18n from "@/i18n";

type WalletFilter = "all" | "available" | "upcoming" | "blocked";
type WalletSort = "newest" | "ending" | "value";

const WALLET_FILTERS: { value: WalletFilter; labelKey: string }[] = [
  { value: "all", labelKey: "wallet.filterAll" },
  { value: "available", labelKey: "wallet.filterAvailable" },
  { value: "upcoming", labelKey: "wallet.filterUpcoming" },
  { value: "blocked", labelKey: "wallet.filterBlocked" },
];

const REASON_MESSAGE_KEYS: Record<VoucherAvailabilityReasonCode, string> = {
  CampaignPaused: "wallet.reasonCampaignPaused",
  CampaignNotApproved: "wallet.reasonCampaignNotApproved",
  NoParticipatingOwner: "wallet.reasonNoParticipatingOwner",
};

const STATUS_REASON_MESSAGE_KEYS: Record<string, string> = {
  LegacyClaim: "wallet.reasonLegacyClaim",
  SnapshotIncomplete: "wallet.reasonSnapshotIncomplete",
  PromotionMissing: "wallet.reasonPromotionMissing",
  UsageLimitReached: "wallet.reasonUsageLimitReached",
};

function toDetailSlide(
  voucher: VoucherClaimResponse,
  extra?: { scopeNote?: string | null; warning?: string | null },
): PromotionDetailSlide {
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
    ...extra,
  };
}

export default function CustomerVoucherWalletPage() {
  const { t } = useTranslation("promo");
  const navigate = useNavigate();
  const [vouchers, setVouchers] = useState<VoucherClaimResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<WalletFilter>("all");
  const [sort, setSort] = useState<WalletSort>("newest");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<PromotionDetailSlide | null>(null);

  const fetchWallet = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getVoucherWallet();
      setVouchers(data);
    } catch {
      showToast({ type: "error", title: t("errorTitle"), message: t("wallet.loadError") });
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { fetchWallet(); }, [fetchWallet]);

  // Keep claims in storage/history, but the wallet only shows vouchers that
  // have not been used, expired, exhausted, or blocked by the snapshot migration.
  const walletItems = useMemo(
    () => vouchers.filter((voucher) =>
      voucher.statusReasonCode !== "LegacyClaim"
      && !isInvalidVoucher(voucher)
      && !isUsedVoucher(voucher)),
    [vouchers],
  );

  const available = useMemo(() => walletItems.filter((v) => v.status === "Available"), [walletItems]);
  const upcoming = useMemo(() => walletItems.filter((v) => v.status === "Upcoming"), [walletItems]);
  const blocked = useMemo(() => walletItems.filter((v) => v.status === "Blocked"), [walletItems]);

  const filterCounts: Record<WalletFilter, number> = {
    all: walletItems.length,
    available: available.length,
    upcoming: upcoming.length,
    blocked: blocked.length,
  };

  const displayed = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("vi");
    const result = walletItems.filter((voucher) => {
      if (filter === "available" && voucher.status !== "Available") return false;
      if (filter === "upcoming" && voucher.status !== "Upcoming") return false;
      if (filter === "blocked" && voucher.status !== "Blocked") return false;
      if (!query) return true;
      return voucher.name.toLocaleLowerCase("vi").includes(query)
        || voucher.code.toLocaleLowerCase("vi").includes(query)
        || (voucher.description ?? "").toLocaleLowerCase("vi").includes(query);
    });

    return result.sort((first, second) => {
      // Active/Upcoming first, then blocked; chosen sort orders within each group
      const firstActive = first.status === "Available" || first.status === "Upcoming";
      const secondActive = second.status === "Available" || second.status === "Upcoming";
      if (firstActive !== secondActive) return firstActive ? -1 : 1;
      if (sort === "value") return second.discountValue - first.discountValue;
      if (sort === "ending") {
        const firstEnd = first.endAt ? new Date(first.endAt).getTime() : Number.MAX_SAFE_INTEGER;
        const secondEnd = second.endAt ? new Date(second.endAt).getTime() : Number.MAX_SAFE_INTEGER;
        return firstEnd - secondEnd;
      }
      return new Date(second.claimedAt).getTime() - new Date(first.claimedAt).getTime();
    });
  }, [walletItems, filter, sort, search]);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 pb-8">
      <h1 className="sr-only">{t("wallet.pageTitle")}</h1>

      <DashboardHeader
        eyebrow={t("wallet.eyebrow")}
        title={t("wallet.title")}
        description={t("wallet.description")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/customer/voucher-history"
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-ui-border bg-surface-card px-4 py-2 text-sm font-medium text-text-secondary transition hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary"
            >
              {t("wallet.historyAction")}
            </Link>
            <Link to="/customer/voucher-hunt" className="ui-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"><Sparkles className="h-4 w-4" />{t("wallet.huntMore")}</Link>
          </div>
        }
      />

      <p className="flex items-start gap-2 rounded-lg border border-ui-border bg-surface-card px-4 py-3 text-xs leading-5 text-text-secondary dark:bg-surface-elevated">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
        <span>{t("wallet.scopeNote")}</span>
      </p>

      <VoucherToolbar<WalletFilter, WalletSort>
        ariaLabel={t("wallet.filtersAria")}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("wallet.searchPlaceholder")}
        searchAria={t("wallet.searchAria")}
        filters={WALLET_FILTERS.map((item) => ({
          value: item.value,
          label: t(item.labelKey),
          count: filterCounts[item.value],
        }))}
        activeFilter={filter}
        onFilterChange={setFilter}
        sort={sort}
        onSortChange={setSort}
        sortLabel={t("wallet.sortLabel")}
        sortAria={t("wallet.sortAria")}
        sortOptions={[
          { value: "newest", label: t("wallet.sortNewest") },
          { value: "ending", label: t("wallet.sortEnding") },
          { value: "value", label: t("wallet.sortValue") },
        ]}
      />

      {loading && (
        <div className="flex justify-center rounded-2xl border border-ui-border bg-surface-card py-16 dark:border-ui-border dark:bg-surface-elevated">
          <LoadingSpinner className="h-8 w-8" />
        </div>
      )}

      {!loading && walletItems.length === 0 && (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-ui-border-strong bg-surface-card px-5 py-14 text-center dark:border-ui-border dark:bg-surface-elevated">
          <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
            <Wallet className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-base font-bold text-text-primary dark:text-white">{t("wallet.emptyTitle")}</h2>
          <p className="mt-1 max-w-md text-sm text-text-muted dark:text-text-muted">
            {t("wallet.emptyDescription")}
          </p>
          <Link to="/customer/voucher-hunt" className="ui-primary mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold">
            <Sparkles className="h-4 w-4" /> {t("wallet.emptyCta")}
          </Link>
        </div>
      )}

      {!loading && walletItems.length > 0 && (
        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary dark:text-white">
              {t("wallet.listTitle")}
              <span className="rounded-full bg-brand-50 px-2.5 py-1 text-caption font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                {displayed.length}
              </span>
            </h2>
            <p className="text-xs text-text-muted dark:text-text-muted">
              {filter === "available" && t("wallet.hintAvailable")}
              {filter === "upcoming" && t("wallet.hintUpcoming")}
              {filter === "blocked" && t("wallet.hintBlocked")}
              {filter === "all" && t("wallet.hintAll")}
            </p>
          </div>

          {displayed.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-ui-border-strong bg-surface-card px-4 py-12 text-center dark:border-ui-border dark:bg-surface-elevated">
              <TicketPercent className="mx-auto h-9 w-9 text-slate-300 dark:text-text-muted" />
              <p className="mt-3 font-semibold text-text-secondary dark:text-text-secondary">{t("wallet.noMatch")}</p>
              <p className="mt-1 text-sm text-text-muted dark:text-text-muted">{t("wallet.noMatchHint")}</p>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
              {displayed.map((voucher) => {
                const reasonCode = voucher.availabilityReasonCode ?? null;
                const statusReasonCode = voucher.statusReasonCode ?? null;
                const noticeMessage = statusReasonCode && STATUS_REASON_MESSAGE_KEYS[statusReasonCode]
                  ? t(STATUS_REASON_MESSAGE_KEYS[statusReasonCode])
                  : reasonCode
                  ? (REASON_MESSAGE_KEYS[reasonCode]
                    ? t(REASON_MESSAGE_KEYS[reasonCode])
                    : voucher.availabilityReason ?? t("wallet.reasonUnavailable"))
                  : voucher.status === "Blocked" ? t("wallet.reasonUnavailable") : null;
                const upcomingVoucher = voucher.status === "Upcoming";
                const timingReason = upcomingVoucher
                  ? t("voucherCard.reasonNotStarted", { datetime: formatVoucherDateTime(voucher.startAt) ?? "" })
                  : null;
                const lockReason = timingReason ?? noticeMessage;
                const scopeLabel = voucher.ownerId != null
                  ? t("wallet.scopeOwner", { owner: voucher.ownerName ?? `#${voucher.ownerId}` })
                  : t("wallet.scopeGlobal");
                const showOwnerCount = Boolean(voucher.requiresOwnerOptIn) && (voucher.totalOwnerCount ?? 0) > 0;
                const scopeNote = [
                  scopeLabel,
                  showOwnerCount
                    ? t("wallet.ownerJoined", {
                        accepted: voucher.acceptedOwnerCount ?? 0,
                        total: voucher.totalOwnerCount,
                      })
                    : null,
                ].filter(Boolean).join(" · ");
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
                      status: voucher.status ?? (upcomingVoucher ? "upcoming" : "active"),
                      usedAt: voucher.usedAt,
                    }}
                    onOpenDetail={() => setSelected(toDetailSlide(voucher, { scopeNote, warning: lockReason }))}
                    action={{
                      label: t("wallet.useNow"),
                      icon: <TicketPercent className="h-3 w-3" />,
                      onClick: () => navigate("/vehicle"),
                      disabled: upcomingVoucher || reasonCode !== null || voucher.status === "Used" || voucher.status === "ExpiredUnused" || voucher.status === "Blocked",
                      disabledReason: lockReason ?? (voucher.status === "Blocked" ? voucher.statusLabel ?? t("voucherCard.reasonUnavailable") : undefined),
                      onBlocked: () => showToast({
                        type: "info",
                        title: t("wallet.useNow"),
                        message: lockReason ?? (voucher.status === "Blocked" ? voucher.statusLabel ?? t("voucherCard.reasonUnavailable") : t("voucherCard.reasonUnavailable")),
                      }),
                    }}
                  />
                );
              })}
            </div>
          )}
        </section>
      )}

      <PromotionDetailModal
        slide={selected}
        onClose={() => setSelected(null)}
        ctaTo="/vehicle"
        ctaBlockedReason={selected?.warning ?? null}
      />
    </div>
  );
}
