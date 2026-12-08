import { Sparkles, TicketPercent, Zap } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import PromotionDetailModal, { type PromotionDetailSlide } from "@/components/home/PromotionDetailModal";
import VoucherTicketCard, { isVoucherExpiringSoon } from "@/features/promotions/components/VoucherTicketCard";
import { resolveVoucherPhase } from "@/features/promotions/components/voucherTiming";
import VoucherToolbar from "@/features/promotions/components/VoucherToolbar";
import { claimVoucher, getVoucherHunt, getVoucherWallet } from "@/features/voucherClaims/services/voucherClaimService";
import type { VoucherHuntItem } from "@/features/voucherClaims/types";
import { showToast } from "@/components/common/toastStore";

type HuntFilter = "All" | "Car" | "Motorbike" | "expiring" | "deep";
type HuntSort = "value" | "ending" | "remaining";

const HUNT_FILTERS: { value: HuntFilter; labelKey: string }[] = [
  { value: "All", labelKey: "hunt.filterAll" },
  { value: "Car", labelKey: "hunt.filterCar" },
  { value: "Motorbike", labelKey: "hunt.filterMotorbike" },
  { value: "expiring", labelKey: "hunt.filterExpiring" },
  { value: "deep", labelKey: "hunt.filterDeep" },
];

function toDetailSlide(item: VoucherHuntItem, claimLabel: string): PromotionDetailSlide {
  return {
    id: item.promotionId,
    promotionId: item.promotionId,
    title: item.name,
    caption: item.description,
    code: item.code,
    popupTitle: item.name,
    popupDescription: item.description ?? null,
    popupCtaLabel: claimLabel,
    promotionName: item.name,
    discountType: item.discountType,
    discountValue: item.discountValue,
    vehicleType: item.vehicleType,
    startAt: item.startAt,
    endAt: item.endAt,
    minOrderAmount: item.minOrderAmount,
    maxDiscountAmount: item.maxDiscountAmount,
    usageCount: item.usageCount,
    maxUsageCount: item.maxUsageCount,
  };
}

export default function CustomerVoucherHuntPage() {
  const { t } = useTranslation("promo");
  const [vouchers, setVouchers] = useState<VoucherHuntItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchParams] = useSearchParams();
  const [filter, setFilter] = useState<HuntFilter>("All");
  const [sort, setSort] = useState<HuntSort>("value");
  const [search, setSearch] = useState("");
  const [claimingIds, setClaimingIds] = useState<number[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [linkedVoucherStatus, setLinkedVoucherStatus] = useState<{ promotionId: number; claimed: boolean } | null>(null);
  const [highlightId, setHighlightId] = useState<number | null>(null);
  const cardRefs = useRef(new Map<number, HTMLDivElement>());
  const highlightTimer = useRef<number | null>(null);

  const deepPromotionId = (() => {
    const raw = searchParams.get("promotionId");
    if (!raw || !/^\d+$/.test(raw.trim())) return null;
    const id = Number(raw.trim());
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  })();
  const selected = vouchers.find((voucher) => voucher.promotionId === selectedId);
  const detailSlide = useMemo(() => selected ? toDetailSlide(selected, t("hunt.ctaClaim")) : null, [selected, t]);
  const linkedVoucherMissing = !loading && deepPromotionId !== null && !vouchers.some((voucher) => voucher.promotionId === deepPromotionId);
  const linkedVoucher = linkedVoucherMissing && linkedVoucherStatus?.promotionId === deepPromotionId
    ? linkedVoucherStatus
    : null;

  const fetchVouchers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getVoucherHunt();
      setVouchers(data);
    } catch {
      showToast({ type: "error", title: t("errorTitle"), message: t("hunt.loadError") });
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { fetchVouchers(); }, [fetchVouchers]);

  useEffect(() => {
    if (!linkedVoucherMissing || deepPromotionId === null || linkedVoucher) return;
    const promotionId = deepPromotionId;
    let cancelled = false;

    async function checkWallet() {
      const wallet = await getVoucherWallet().catch(() => null);
      if (!cancelled) {
        setLinkedVoucherStatus({ promotionId, claimed: wallet?.some((voucher) => voucher.promotionId === promotionId) ?? false });
      }
    }

    void checkWallet();
    return () => { cancelled = true; };
  }, [linkedVoucherMissing, deepPromotionId, linkedVoucher]);

  useEffect(() => {
    if (loading || deepPromotionId === null) return;
    if (!vouchers.some((v) => v.promotionId === deepPromotionId)) return;
    const el = cardRefs.current.get(deepPromotionId);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (highlightTimer.current !== null) window.clearTimeout(highlightTimer.current);
    highlightTimer.current = window.setTimeout(() => setHighlightId(null), 2500);
    return () => {
      if (highlightTimer.current !== null) window.clearTimeout(highlightTimer.current);
    };
  }, [loading, vouchers, deepPromotionId]);

  function setCardRef(promotionId: number) {
    return (el: HTMLDivElement | null) => {
      if (el) cardRefs.current.set(promotionId, el);
      else cardRefs.current.delete(promotionId);
    };
  }

  const carCount = vouchers.filter((v) => v.vehicleType === "Car" || v.vehicleType === "All").length;
  const motorbikeCount = vouchers.filter((v) => v.vehicleType === "Motorbike" || v.vehicleType === "All").length;
  const expiringCount = vouchers.filter((v) => isVoucherExpiringSoon(v.endAt)).length;
  const displayed = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("vi");
    const result = vouchers.filter((voucher) => {
      if (filter === "Car" && voucher.vehicleType === "Motorbike") return false;
      if (filter === "Motorbike" && voucher.vehicleType === "Car") return false;
      if (filter === "expiring" && !isVoucherExpiringSoon(voucher.endAt)) return false;
      if (filter === "deep" && !(voucher.discountType === "Percentage" && voucher.discountValue > 30)) return false;
      if (!query) return true;
      return voucher.name.toLocaleLowerCase("vi").includes(query)
        || voucher.code.toLocaleLowerCase("vi").includes(query)
        || (voucher.description ?? "").toLocaleLowerCase("vi").includes(query);
    });

    return result.sort((first, second) => {
      if (sort === "ending") {
        const firstEnd = first.endAt ? new Date(first.endAt).getTime() : Number.MAX_SAFE_INTEGER;
        const secondEnd = second.endAt ? new Date(second.endAt).getTime() : Number.MAX_SAFE_INTEGER;
        return firstEnd - secondEnd;
      }
      if (sort === "remaining") {
        return (second.maxUsageCount - second.usageCount) - (first.maxUsageCount - first.usageCount);
      }
      return second.discountValue - first.discountValue;
    });
  }, [vouchers, filter, sort, search]);

  async function handleClaim(item: VoucherHuntItem) {
    const { promotionId, name } = item;
    if (claimingIds.includes(promotionId)) return;
    setClaimingIds((prev) => [...prev, promotionId]);
    try {
      await claimVoucher(promotionId);
      if (promotionId === deepPromotionId) {
        setLinkedVoucherStatus({ promotionId, claimed: true });
      }
      setVouchers((prev) => prev.filter((voucher) => voucher.promotionId !== promotionId));
      setSelectedId((prev) => prev === promotionId ? null : prev);
      showToast({ type: "success", title: t("hunt.claimSuccessTitle"), message: t("hunt.claimSuccessMessage", { name }) });
    } catch (err: unknown) {
      const response = (err as { response?: { data?: { message?: string; errors?: string[] } } })?.response?.data;
      const msg = response?.message || response?.errors?.[0] || t("hunt.claimError");
      showToast({ type: "error", title: t("errorTitle"), message: msg });
    } finally {
      setClaimingIds((prev) => prev.filter((id) => id !== promotionId));
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 pb-8">
      <h1 className="sr-only">{t("hunt.pageTitle")}</h1>

      <DashboardHeader
        eyebrow={t("hunt.eyebrow")}
        title={t("hunt.title")}
        description={t("hunt.description")}
        actions={<Button type="button" onClick={() => document.getElementById("voucher-hunt-list")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="inline-flex items-center gap-2"><Zap className="h-4 w-4" />{t("hunt.collect")}</Button>}
      />

      {linkedVoucher && (
        <div
          role="status"
          className={`rounded-2xl border px-5 py-4 text-sm ${linkedVoucher.claimed
            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
            : "border-amber-200 bg-amber-50 text-amber-800"}`}
        >
          {t(linkedVoucher.claimed ? "hunt.deepClaimed" : "hunt.deepMissed")}{" "}
          <Link to="/customer/voucher-wallet" className="font-semibold underline underline-offset-2 hover:no-underline">
            {t("hunt.viewClaimed")}
          </Link>
        </div>
      )}

      <VoucherToolbar<HuntFilter, HuntSort>
        ariaLabel={t("hunt.filtersAria")}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("hunt.searchPlaceholder")}
        searchAria={t("hunt.searchAria")}
        filters={HUNT_FILTERS.map((item) => ({
          value: item.value,
          label: t(item.labelKey),
          count:
            item.value === "All" ? vouchers.length
              : item.value === "Car" ? carCount
                : item.value === "Motorbike" ? motorbikeCount
                  : item.value === "expiring" ? expiringCount
                    : vouchers.filter((v) => v.discountType === "Percentage" && v.discountValue > 30).length,
        }))}
        activeFilter={filter}
        onFilterChange={setFilter}
        sort={sort}
        onSortChange={setSort}
        sortLabel={t("hunt.sortLabel")}
        sortAria={t("hunt.sortAria")}
        sortOptions={[
          { value: "value", label: t("hunt.sortValue") },
          { value: "ending", label: t("hunt.sortEnding") },
          { value: "remaining", label: t("hunt.sortRemaining") },
        ]}
      />

      {loading && (
        <div className="flex justify-center rounded-2xl border border-ui-border bg-surface-card py-16 dark:border-ui-border dark:bg-surface-elevated">
          <LoadingSpinner className="h-8 w-8" />
        </div>
      )}

      {!loading && vouchers.length === 0 && deepPromotionId === null && (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-ui-border-strong bg-surface-card px-5 py-14 text-center dark:border-ui-border dark:bg-surface-elevated">
          <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
            <TicketPercent className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-base font-bold text-text-primary dark:text-white">{t("hunt.emptyTitle")}</h2>
          <p className="mt-1 max-w-md text-sm text-text-muted dark:text-text-muted">{t("hunt.emptyDescription")}</p>
          <Link to="/customer/voucher-wallet" className="ui-primary mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold">
            <Sparkles className="h-4 w-4" /> {t("hunt.emptyCta")}
          </Link>
        </div>
      )}

      {!loading && vouchers.length > 0 && (
        <section id="voucher-hunt-list" className="scroll-mt-24">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary dark:text-white">
              {t("hunt.listTitle")}
              <span className="rounded-full bg-brand-50 px-2.5 py-1 text-caption font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                {displayed.length}
              </span>
            </h2>
            <p className="text-xs text-text-muted dark:text-text-muted">{t("hunt.listDescription")}</p>
          </div>

          {displayed.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-ui-border-strong bg-surface-card px-4 py-12 text-center dark:border-ui-border dark:bg-surface-elevated">
              <TicketPercent className="mx-auto h-9 w-9 text-slate-300 dark:text-text-muted" />
              <p className="mt-3 font-semibold text-text-secondary dark:text-text-secondary">{t("hunt.noMatch")}</p>
              <p className="mt-1 text-sm text-text-muted dark:text-text-muted">{t("hunt.noMatchHint")}</p>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
              {displayed.map((item) => (
                <div key={item.promotionId} ref={setCardRef(item.promotionId)}>
                  <VoucherTicketCard
                    data={{
                      key: String(item.promotionId),
                      code: item.code,
                      name: item.name,
                      description: item.description,
                      discountType: item.discountType,
                      discountValue: item.discountValue,
                      maxDiscountAmount: item.maxDiscountAmount,
                      minOrderAmount: item.minOrderAmount,
                      vehicleType: item.vehicleType,
                      startAt: item.startAt,
                      endAt: item.endAt,
                      usageCount: item.usageCount,
                      maxUsageCount: item.maxUsageCount,
                      status: resolveVoucherPhase({ status: "active", startAt: item.startAt, endAt: item.endAt }, Date.now()),
                    }}
                    highlight={highlightId === item.promotionId}
                    badge={
                      highlightId === item.promotionId ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-brand-200 bg-brand-100 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                          <Sparkles className="h-3 w-3" /> {t("hunt.badgeFinding")}
                        </span>
                      ) : null
                    }
                    onOpenDetail={() => setSelectedId(item.promotionId)}
                    action={{
                      label: t("hunt.claim"),
                      icon: claimingIds.includes(item.promotionId) ? <LoadingSpinner variant="inline" className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />,
                      pending: claimingIds.includes(item.promotionId),
                      onClick: () => handleClaim(item),
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <PromotionDetailModal
        slide={detailSlide}
        onClose={() => setSelectedId(null)}
        ctaAction={selected && {
          onClick: () => handleClaim(selected),
          pendingLabel: claimingIds.includes(selected.promotionId) ? t("hunt.claimPending") : undefined,
        }}
      />
    </div>
  );
}
