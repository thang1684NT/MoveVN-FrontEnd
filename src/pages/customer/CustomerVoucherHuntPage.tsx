import { Clock3, Copy, Loader2, Search, Sparkles, TicketPercent, Zap } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import PromotionDetailModal, { type PromotionDetailSlide } from "@/components/home/PromotionDetailModal";
import PromotionSummaryBanner from "@/features/promotions/components/PromotionSummaryBanner";
import VoucherTicketCard, { isVoucherExpiringSoon, voucherDaysLeft } from "@/features/promotions/components/VoucherTicketCard";
import { claimVoucher, getVoucherHunt } from "@/features/voucherClaims/services/voucherClaimService";
import type { VoucherHuntItem } from "@/features/voucherClaims/types";
import { showToast } from "@/components/common/toastStore";

type HuntFilter = "All" | "Car" | "Motorbike" | "expiring" | "deep";
type HuntSort = "value" | "ending" | "remaining";

const HUNT_FILTERS: { value: HuntFilter; label: string }[] = [
  { value: "All", label: "Tất cả" },
  { value: "Car", label: "Ô tô" },
  { value: "Motorbike", label: "Xe máy" },
  { value: "expiring", label: "Sắp hết hạn" },
  { value: "deep", label: "Giảm sâu >30%" },
];

function toDetailSlide(item: VoucherHuntItem): PromotionDetailSlide {
  return {
    id: item.promotionId,
    promotionId: item.promotionId,
    title: item.name,
    caption: item.description,
    code: item.code,
    popupTitle: item.name,
    popupDescription: item.description ?? null,
    popupCtaLabel: "Nhận voucher ngay",
    promotionName: item.name,
    discountType: item.discountType,
    discountValue: item.discountValue,
    vehicleType: item.vehicleType,
    endAt: item.endAt,
    minOrderAmount: item.minOrderAmount,
    maxDiscountAmount: item.maxDiscountAmount,
    usageCount: item.usageCount,
    maxUsageCount: item.maxUsageCount,
  };
}

export default function CustomerVoucherHuntPage() {
  const [vouchers, setVouchers] = useState<VoucherHuntItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchParams] = useSearchParams();
  const [filter, setFilter] = useState<HuntFilter>("All");
  const [sort, setSort] = useState<HuntSort>("value");
  const [search, setSearch] = useState("");
  const [claimingId, setClaimingId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [selected, setSelected] = useState<PromotionDetailSlide | null>(null);
  const [highlightId, setHighlightId] = useState<number | null>(null);
  const cardRefs = useRef(new Map<number, HTMLDivElement>());
  const highlightTimer = useRef<number | null>(null);

  const deepPromotionId = (() => {
    const raw = searchParams.get("promotionId");
    if (!raw || !/^\d+$/.test(raw.trim())) return null;
    const id = Number(raw.trim());
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  })();

  const fetchVouchers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getVoucherHunt();
      setVouchers(data);
    } catch {
      showToast({ type: "error", title: "Lỗi", message: "Không thể tải danh sách voucher." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchVouchers(); }, [fetchVouchers]);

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

  function handleClaimed(promotionId: number) {
    setVouchers((prev) => prev.filter((v) => v.promotionId !== promotionId));
  }

  function setCardRef(promotionId: number) {
    return (el: HTMLDivElement | null) => {
      if (el) cardRefs.current.set(promotionId, el);
      else cardRefs.current.delete(promotionId);
    };
  }

  const carCount = vouchers.filter((v) => v.vehicleType === "Car" || v.vehicleType === "All").length;
  const motorbikeCount = vouchers.filter((v) => v.vehicleType === "Motorbike" || v.vehicleType === "All").length;
  const expiringCount = vouchers.filter((v) => isVoucherExpiringSoon(v.endAt)).length;
  const totalRemaining = vouchers.reduce((sum, v) => sum + Math.max(0, v.maxUsageCount - v.usageCount), 0);
  const nearestEnd = vouchers
    .map((v) => voucherDaysLeft(v.endAt))
    .filter((days): days is number => days !== null && days > 0)
    .sort((a, b) => a - b)[0];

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
    setClaimingId(item.promotionId);
    try {
      await claimVoucher(item.promotionId);
      showToast({ type: "success", title: "Nhận thành công!", message: `${item.name} đã thêm vào ví voucher.` });
      handleClaimed(item.promotionId);
    } catch (err: unknown) {
      const response = (err as { response?: { data?: { message?: string; errors?: string[] } } })?.response?.data;
      const msg = response?.message || response?.errors?.[0] || "Không thể nhận voucher.";
      showToast({ type: "error", title: "Lỗi", message: msg });
    } finally {
      setClaimingId(null);
    }
  }

  async function handleCopy(item: VoucherHuntItem) {
    try {
      await navigator.clipboard.writeText(item.code);
      setCopiedId(item.promotionId);
      showToast({ type: "success", title: "Đã sao chép mã", message: item.code });
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast({ type: "error", title: "Lỗi", message: "Không sao chép được mã voucher." });
    }
  }

  const deepMissed = !loading && deepPromotionId !== null && !vouchers.some((v) => v.promotionId === deepPromotionId);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 pb-8">
      <h1 className="sr-only">Săn voucher</h1>

      <PromotionSummaryBanner
        eyebrow="Flash voucher MoveVN"
        title="Săn mã ưu đãi để đi xa hơn"
        description="Nhận voucher miễn phí, dùng ngay cho chuyến xe kế tiếp. Số lượng có hạn nên hãy nhanh tay thu thập mã nhé!"
        action={
          <button
            type="button"
            onClick={() => document.getElementById("voucher-hunt-list")?.scrollIntoView({ behavior: "smooth", block: "start" })}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-text-primary shadow-lg shadow-amber-500/30 transition hover:bg-amber-300"
          >
            <Zap className="h-4 w-4" /> Thu thập ngay
          </button>
        }
        stats={[
          { label: "Voucher đang mở", value: String(vouchers.length), icon: <Sparkles className="h-4 w-4" /> },
          { label: "Lượt còn lại", value: String(totalRemaining), icon: <TicketPercent className="h-4 w-4" />, tone: "emerald" },
          {
            label: "Hết hạn sớm nhất",
            value: nearestEnd != null ? `${nearestEnd} ngày` : "—",
            icon: <Clock3 className="h-4 w-4" />,
            tone: "amber",
          },
        ]}
      />

      {deepMissed && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">
          Voucher này có thể bạn đã nhận hoặc hiện không còn khả dụng.{" "}
          <Link to="/customer/voucher-wallet" className="font-semibold underline underline-offset-2 hover:text-amber-900">
            Xem voucher đã nhận
          </Link>
        </div>
      )}

      <section aria-label="Tìm và lọc voucher" className="rounded-2xl border border-ui-border/80 bg-surface-card p-3 shadow-sm sm:p-4 dark:border-ui-border dark:bg-surface-elevated">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <label className="relative block min-w-0 flex-1 xl:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm tên ưu đãi, mã voucher..."
              aria-label="Tìm voucher đang mở"
              className="h-11 w-full rounded-xl border border-ui-border bg-surface-base pl-10 pr-3 text-sm font-medium text-text-primary outline-none transition placeholder:font-normal placeholder:text-text-muted focus:border-violet-400 focus:bg-surface-card focus:ring-2 focus:ring-violet-100 dark:border-ui-border dark:bg-surface-elevated dark:text-white dark:focus:bg-surface-elevated dark:focus:ring-violet-500/10"
            />
          </label>

          <div className="hide-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {HUNT_FILTERS.map((item) => {
              const count =
                item.value === "All" ? vouchers.length
                  : item.value === "Car" ? carCount
                    : item.value === "Motorbike" ? motorbikeCount
                      : item.value === "expiring" ? expiringCount
                        : vouchers.filter((v) => v.discountType === "Percentage" && v.discountValue > 30).length;
              const active = filter === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setFilter(item.value)}
                  aria-pressed={active}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold transition sm:text-sm ${active ? "bg-violet-700 text-white shadow-sm " : "bg-surface-subtle text-text-secondary hover:bg-surface-subtle dark:bg-surface-elevated dark:text-text-secondary dark:hover:bg-surface-subtle"}`}
                >
                  {item.label}
                  <span className={active ? "text-violet-200" : "text-text-muted"}>({count})</span>
                </button>
              );
            })}
          </div>

          <label className="flex shrink-0 items-center gap-2 text-xs font-semibold text-text-muted dark:text-text-muted">
            <span className="hidden sm:inline">Sắp xếp</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as HuntSort)}
              aria-label="Sắp xếp voucher"
              className="h-10 rounded-xl border border-ui-border bg-surface-base px-3 text-xs font-bold text-text-secondary outline-none focus:border-violet-400 dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary"
            >
              <option value="value">Giảm nhiều nhất</option>
              <option value="ending">Hạn gần nhất</option>
              <option value="remaining">Còn nhiều lượt</option>
            </select>
          </label>
        </div>
      </section>

      {loading && (
        <div className="flex justify-center rounded-2xl border border-ui-border bg-surface-card py-16 dark:border-ui-border dark:bg-surface-elevated">
          <LoadingSpinner className="h-8 w-8" />
        </div>
      )}

      {!loading && vouchers.length === 0 && deepPromotionId === null && (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-ui-border-strong bg-surface-card px-5 py-14 text-center dark:border-ui-border dark:bg-surface-elevated">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300">
            <TicketPercent className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-base font-bold text-text-primary dark:text-white">Tất cả voucher đã được nhận hết</h2>
          <p className="mt-1 max-w-md text-sm text-text-muted dark:text-text-muted">Quay lại sau nhé, các đợt săn mã mới sẽ xuất hiện ở đây.</p>
          <Link to="/customer/promotions" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-violet-800">
            <Sparkles className="h-4 w-4" /> Xem trung tâm ưu đãi
          </Link>
        </div>
      )}

      {!loading && vouchers.length > 0 && (
        <section id="voucher-hunt-list" className="scroll-mt-24">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary dark:text-white">
              Voucher khả dụng
              <span className="rounded-full bg-violet-100 px-2.5 py-1 text-caption font-bold text-violet-800 dark:bg-violet-500/15 dark:text-violet-300">
                {displayed.length}
              </span>
            </h2>
            <p className="text-xs text-text-muted dark:text-text-muted">Nhận voucher để lưu vào ví và dùng khi đặt xe.</p>
          </div>

          {displayed.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-ui-border-strong bg-surface-card px-4 py-12 text-center dark:border-ui-border dark:bg-surface-elevated">
              <TicketPercent className="mx-auto h-9 w-9 text-slate-300 dark:text-text-muted" />
              <p className="mt-3 font-semibold text-text-secondary dark:text-text-secondary">Không có voucher phù hợp</p>
              <p className="mt-1 text-sm text-text-muted dark:text-text-muted">Thử đổi bộ lọc hoặc từ khoá tìm kiếm.</p>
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
                      endAt: item.endAt,
                      usageCount: item.usageCount,
                      maxUsageCount: item.maxUsageCount,
                      status: "active",
                    }}
                    showCode
                    copied={copiedId === item.promotionId}
                    onCopyCode={() => handleCopy(item)}
                    highlight={highlightId === item.promotionId}
                    badge={
                      highlightId === item.promotionId ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-100 px-2.5 py-1 text-caption font-bold text-brand-700">
                          <Sparkles className="h-3 w-3" /> Voucher bạn đang tìm
                        </span>
                      ) : null
                    }
                    onOpenDetail={() => setSelected(toDetailSlide(item))}
                    action={{
                      label: "Nhận voucher",
                      icon: claimingId === item.promotionId ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />,
                      pending: claimingId === item.promotionId,
                      onClick: () => handleClaim(item),
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <PromotionDetailModal slide={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
