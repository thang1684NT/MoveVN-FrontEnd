import { Check, Clock, Copy, Search, Sparkles, TicketPercent, Wallet } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import PromotionSummaryBanner from "@/features/promotions/components/PromotionSummaryBanner";
import VoucherTicketCard, { isVoucherExpiringSoon, voucherDaysLeft } from "@/features/promotions/components/VoucherTicketCard";
import { getVoucherWallet } from "@/features/voucherClaims/services/voucherClaimService";
import type { VoucherClaimResponse } from "@/features/voucherClaims/types";
import { showToast } from "@/components/common/toastStore";

type WalletFilter = "all" | "available" | "used" | "expiring";
type WalletSort = "newest" | "ending" | "value";

const WALLET_FILTERS: { value: WalletFilter; labelKey: string }[] = [
  { value: "all", labelKey: "wallet.filterAll" },
  { value: "available", labelKey: "wallet.filterAvailable" },
  { value: "used", labelKey: "wallet.filterUsed" },
  { value: "expiring", labelKey: "wallet.filterExpiring" },
];

function isUsed(voucher: VoucherClaimResponse) {
  return Boolean(voucher.usedAt);
}

function isEnded(voucher: VoucherClaimResponse) {
  if (!voucher.endAt) return false;
  return new Date(voucher.endAt).getTime() < Date.now();
}

export default function CustomerVoucherWalletPage() {
  const { t } = useTranslation("promo");
  const navigate = useNavigate();
  const [vouchers, setVouchers] = useState<VoucherClaimResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<WalletFilter>("all");
  const [sort, setSort] = useState<WalletSort>("newest");
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);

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

  const available = useMemo(() => vouchers.filter((v) => !isUsed(v) && !isEnded(v)), [vouchers]);
  const used = useMemo(() => vouchers.filter(isUsed), [vouchers]);
  const expiring = useMemo(() => available.filter((v) => isVoucherExpiringSoon(v.endAt)), [available]);

  const filterCounts: Record<WalletFilter, number> = {
    all: vouchers.length,
    available: available.length,
    used: used.length,
    expiring: expiring.length,
  };

  const displayed = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("vi");
    const result = vouchers.filter((voucher) => {
      if (filter === "available" && (isUsed(voucher) || isEnded(voucher))) return false;
      if (filter === "used" && !isUsed(voucher)) return false;
      if (filter === "expiring" && !isVoucherExpiringSoon(voucher.endAt)) return false;
      if (!query) return true;
      return voucher.name.toLocaleLowerCase("vi").includes(query)
        || voucher.code.toLocaleLowerCase("vi").includes(query)
        || (voucher.description ?? "").toLocaleLowerCase("vi").includes(query);
    });

    return result.sort((first, second) => {
      if (sort === "value") return second.discountValue - first.discountValue;
      if (sort === "ending") {
        const firstEnd = first.endAt ? new Date(first.endAt).getTime() : Number.MAX_SAFE_INTEGER;
        const secondEnd = second.endAt ? new Date(second.endAt).getTime() : Number.MAX_SAFE_INTEGER;
        return firstEnd - secondEnd;
      }
      return new Date(second.claimedAt).getTime() - new Date(first.claimedAt).getTime();
    });
  }, [vouchers, filter, sort, search]);

  async function handleCopy(voucher: VoucherClaimResponse) {
    try {
      await navigator.clipboard.writeText(voucher.code);
      setCopiedId(voucher.id);
      showToast({ type: "success", title: t("wallet.copiedTitle"), message: voucher.code });
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast({ type: "error", title: t("errorTitle"), message: t("wallet.copyError") });
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 pb-8">
      <h1 className="sr-only">{t("wallet.pageTitle")}</h1>

      <PromotionSummaryBanner
        eyebrow={t("wallet.eyebrow")}
        title={t("wallet.title")}
        description={t("wallet.description")}
        action={
          <Link
            to="/customer/voucher-hunt"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-text-primary shadow-lg shadow-amber-500/25 transition hover:bg-amber-300"
          >
            <Sparkles className="h-4 w-4" /> {t("wallet.huntMore")}
          </Link>
        }
        stats={[
          { label: t("wallet.statAvailable"), value: String(available.length), icon: <Wallet className="h-4 w-4" /> },
          { label: t("wallet.statUsed"), value: String(used.length), icon: <Check className="h-4 w-4" />, tone: "emerald" },
          { label: t("wallet.statExpiring"), value: String(expiring.length), icon: <Clock className="h-4 w-4" />, tone: "amber" },
        ]}
      />

      <section aria-label={t("wallet.filtersAria")} className="rounded-2xl border border-ui-border/80 bg-surface-card p-3 shadow-sm sm:p-4 dark:border-ui-border dark:bg-surface-elevated">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <label className="relative block min-w-0 flex-1 xl:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("wallet.searchPlaceholder")}
              aria-label={t("wallet.searchAria")}
              className="h-11 w-full rounded-xl border border-ui-border bg-surface-base pl-10 pr-3 text-sm font-medium text-text-primary outline-none transition placeholder:font-normal placeholder:text-text-muted focus:border-violet-400 focus:bg-surface-card focus:ring-2 focus:ring-violet-100 dark:border-ui-border dark:bg-surface-elevated dark:text-white dark:focus:bg-surface-elevated dark:focus:ring-violet-500/10"
            />
          </label>

          <div className="hide-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {WALLET_FILTERS.map((item) => {
              const active = filter === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setFilter(item.value)}
                  aria-pressed={active}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold transition sm:text-sm ${active ? "bg-violet-700 text-white shadow-sm " : "bg-surface-subtle text-text-secondary hover:bg-surface-subtle dark:bg-surface-elevated dark:text-text-secondary dark:hover:bg-surface-subtle"}`}
                >
                  {t(item.labelKey)}
                  <span className={active ? "text-violet-200" : "text-text-muted"}>({filterCounts[item.value]})</span>
                </button>
              );
            })}
          </div>

          <label className="flex shrink-0 items-center gap-2 text-xs font-semibold text-text-muted dark:text-text-muted">
            <span className="hidden sm:inline">{t("wallet.sortLabel")}</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as WalletSort)}
              aria-label={t("wallet.sortAria")}
              className="h-10 rounded-xl border border-ui-border bg-surface-base px-3 text-xs font-bold text-text-secondary outline-none focus:border-violet-400 dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary"
            >
              <option value="newest">{t("wallet.sortNewest")}</option>
              <option value="ending">{t("wallet.sortEnding")}</option>
              <option value="value">{t("wallet.sortValue")}</option>
            </select>
          </label>
        </div>
      </section>

      {loading && (
        <div className="flex justify-center rounded-2xl border border-ui-border bg-surface-card py-16 dark:border-ui-border dark:bg-surface-elevated">
          <LoadingSpinner className="h-8 w-8" />
        </div>
      )}

      {!loading && vouchers.length === 0 && (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-ui-border-strong bg-surface-card px-5 py-14 text-center dark:border-ui-border dark:bg-surface-elevated">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300">
            <Wallet className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-base font-bold text-text-primary dark:text-white">{t("wallet.emptyTitle")}</h2>
          <p className="mt-1 max-w-md text-sm text-text-muted dark:text-text-muted">
            {t("wallet.emptyDescription")}
          </p>
          <Link to="/customer/voucher-hunt" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-violet-800">
            <Sparkles className="h-4 w-4" /> {t("wallet.emptyCta")}
          </Link>
        </div>
      )}

      {!loading && vouchers.length > 0 && (
        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary dark:text-white">
              {t("wallet.listTitle")}
              <span className="rounded-full bg-violet-100 px-2.5 py-1 text-caption font-bold text-violet-800 dark:bg-violet-500/15 dark:text-violet-300">
                {displayed.length}
              </span>
            </h2>
            <p className="text-xs text-text-muted dark:text-text-muted">
              {filter === "available" && t("wallet.hintAvailable")}
              {filter === "used" && t("wallet.hintUsed")}
              {filter === "expiring" && t("wallet.hintExpiring")}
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
                const usedVoucher = isUsed(voucher);
                const days = voucherDaysLeft(voucher.endAt);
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
                      endAt: voucher.endAt,
                      usageCount: voucher.usageCount,
                      maxUsageCount: voucher.maxUsageCount,
                      status: usedVoucher ? "used" : isEnded(voucher) ? "ended" : "active",
                      usedAt: voucher.usedAt,
                    }}
                    showCode
                    copied={copiedId === voucher.id}
                    onCopyCode={() => handleCopy(voucher)}
                    action={
                      usedVoucher
                        ? undefined
                        : {
                            label: t("wallet.useNow"),
                            icon: <TicketPercent className="h-3.5 w-3.5" />,
                            onClick: () => navigate("/vehicle"),
                          }
                    }
                    badge={
                      !usedVoucher && days !== null && days <= 7 ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-100 bg-amber-50 px-2.5 py-1 text-caption font-bold text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
                          <Clock className="h-3 w-3" /> {t("wallet.daysLeft", { days })}
                        </span>
                      ) : null
                    }
                  />
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
