import { Check, Clock, Copy, Search, Sparkles, TicketPercent, Wallet } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import PromotionSummaryBanner from "@/features/promotions/components/PromotionSummaryBanner";
import VoucherTicketCard, { isVoucherExpiringSoon, voucherDaysLeft } from "@/features/promotions/components/VoucherTicketCard";
import { getVoucherWallet } from "@/features/voucherClaims/services/voucherClaimService";
import type { VoucherClaimResponse } from "@/features/voucherClaims/types";
import { showToast } from "@/components/common/toastStore";

type WalletFilter = "all" | "available" | "used" | "expiring";
type WalletSort = "newest" | "ending" | "value";

const WALLET_FILTERS: { value: WalletFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "available", label: "Chưa dùng" },
  { value: "used", label: "Đã dùng" },
  { value: "expiring", label: "Sắp hết hạn" },
];

function isUsed(voucher: VoucherClaimResponse) {
  return Boolean(voucher.usedAt);
}

function isEnded(voucher: VoucherClaimResponse) {
  if (!voucher.endAt) return false;
  return new Date(voucher.endAt).getTime() < Date.now();
}

export default function CustomerVoucherWalletPage() {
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
      showToast({ type: "error", title: "Lỗi", message: "Không thể tải ví voucher." });
    } finally {
      setLoading(false);
    }
  }, []);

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
      showToast({ type: "success", title: "Đã sao chép mã", message: voucher.code });
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast({ type: "error", title: "Lỗi", message: "Không sao chép được mã voucher." });
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 pb-8">
      <DashboardHeader
        eyebrow="Voucher wallet"
        title="Ví voucher"
        description="Quản lý voucher đã nhận và sử dụng khi đặt xe."
        actions={
          <Link
            to="/customer/voucher-hunt"
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-300 dark:hover:bg-brand-500/20"
          >
            <Sparkles className="h-4 w-4" />
            Săn mã
          </Link>
        }
      />

      <PromotionSummaryBanner
        eyebrow="Ví khuyến mãi MoveVN"
        title="Voucher của bạn đang chờ dùng"
        description="Mỗi voucher đã nhận đều dùng được ngay khi đặt xe. Sao chép mã hoặc bấm “Dùng ngay” để áp dụng cho chuyến đi sắp tới."
        action={
          <Link
            to="/customer/voucher-hunt"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:bg-amber-300"
          >
            <Sparkles className="h-4 w-4" /> Săn thêm voucher
          </Link>
        }
        stats={[
          { label: "Chưa dùng", value: String(available.length), icon: <Wallet className="h-4 w-4" /> },
          { label: "Đã dùng", value: String(used.length), icon: <Check className="h-4 w-4" />, tone: "emerald" },
          { label: "Sắp hết hạn", value: String(expiring.length), icon: <Clock className="h-4 w-4" />, tone: "amber" },
        ]}
      />

      <section aria-label="Tìm và lọc voucher" className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm sm:p-4 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <label className="relative block min-w-0 flex-1 xl:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm voucher, mã ưu đãi..."
              aria-label="Tìm voucher trong ví"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm font-medium text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:ring-2 focus:ring-violet-100 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white dark:focus:bg-neutral-900 dark:focus:ring-violet-500/10"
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
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold transition sm:text-sm ${active ? "bg-violet-700 text-white shadow-sm shadow-violet-700/20" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"}`}
                >
                  {item.label}
                  <span className={active ? "text-violet-200" : "text-slate-400"}>({filterCounts[item.value]})</span>
                </button>
              );
            })}
          </div>

          <label className="flex shrink-0 items-center gap-2 text-xs font-semibold text-slate-500 dark:text-neutral-400">
            <span className="hidden sm:inline">Sắp xếp</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as WalletSort)}
              aria-label="Sắp xếp voucher"
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 outline-none focus:border-violet-400 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
            >
              <option value="newest">Mới nhận nhất</option>
              <option value="ending">Hạn gần nhất</option>
              <option value="value">Giảm nhiều nhất</option>
            </select>
          </label>
        </div>
      </section>

      {loading && (
        <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-16 dark:border-neutral-800 dark:bg-neutral-900">
          <LoadingSpinner className="h-8 w-8" />
        </div>
      )}

      {!loading && vouchers.length === 0 && (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center dark:border-neutral-700 dark:bg-neutral-900">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300">
            <Wallet className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-base font-bold text-slate-800 dark:text-white">Ví voucher còn trống</h2>
          <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-neutral-400">
            Hãy săn thêm voucher từ trung tâm ưu đãi, voucher đã nhận sẽ xuất hiện ở đây để dùng khi đặt xe.
          </p>
          <Link to="/customer/voucher-hunt" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-violet-800">
            <Sparkles className="h-4 w-4" /> Săn voucher ngay
          </Link>
        </div>
      )}

      {!loading && vouchers.length > 0 && (
        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
              Voucher trong ví
              <span className="rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-extrabold text-violet-800 dark:bg-violet-500/15 dark:text-violet-300">
                {displayed.length}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              {filter === "available" && "Các voucher bạn có thể dùng ngay."}
              {filter === "used" && "Lịch sử các voucher đã áp dụng."}
              {filter === "expiring" && "Những voucher sắp hết hạn, dùng sớm thôi!"}
              {filter === "all" && "Chọn một voucher để sao chép mã hoặc dùng ngay."}
            </p>
          </div>

          {displayed.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center dark:border-neutral-700 dark:bg-neutral-900">
              <TicketPercent className="mx-auto h-9 w-9 text-slate-300 dark:text-neutral-600" />
              <p className="mt-3 font-semibold text-slate-700 dark:text-neutral-200">Không có voucher phù hợp</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-neutral-400">Thử đổi bộ lọc hoặc từ khoá tìm kiếm.</p>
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
                            label: "Dùng ngay",
                            icon: <TicketPercent className="h-3.5 w-3.5" />,
                            onClick: () => navigate("/vehicle"),
                          }
                    }
                    badge={
                      !usedVoucher && days !== null && days <= 7 ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-100 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
                          <Clock className="h-3 w-3" /> Còn {days} ngày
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
