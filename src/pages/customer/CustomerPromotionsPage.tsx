import {
  ArrowRight,
  CalendarDays,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Search,
  Sparkles,
  TicketPercent,
  Wallet,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Alert from "@/components/common/Alert";
import ImageLightbox from "@/components/common/ImageLightbox";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import PromotionDetailModal, { type PromotionDetailSlide } from "@/components/home/PromotionDetailModal";
import VoucherTicketCard from "@/features/promotions/components/VoucherTicketCard";
import { getHomepageBanners } from "@/features/banners/services/bannerService";
import type { HomepageBanner } from "@/features/banners/types";
import { getActivePromotions } from "@/features/promotions/services/promotionService";
import type { Promotion } from "@/features/promotions/types";

type VehicleFilter = "All" | "Car" | "Motorbike";
type SortOrder = "latest" | "ending";

const VEHICLE_FILTERS: { value: VehicleFilter; label: string }[] = [
  { value: "All", label: "Tất cả" },
  { value: "Car", label: "Ô tô" },
  { value: "Motorbike", label: "Xe máy" },
];

function formatCurrency(value: number) {
  return `${new Intl.NumberFormat("vi-VN").format(value)}đ`;
}

function formatVehicleType(vehicleType: string) {
  if (vehicleType === "Motorbike") return "Xe máy";
  if (vehicleType === "Car") return "Ô tô";
  return "Tất cả phương tiện";
}

function formatEndDate(endAt?: string) {
  if (!endAt) return null;
  const date = new Date(endAt);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatDiscount(promotion: Promotion) {
  return promotion.discountType === "Fixed"
    ? formatCurrency(promotion.discountValue)
    : `${promotion.discountValue}%`;
}

function formatStubDiscount(promotion: Promotion) {
  if (promotion.discountType === "Percentage") return `${promotion.discountValue}%`;
  const value = promotion.discountValue;
  return value >= 1000 && value % 1000 === 0 ? `${value / 1000}k` : formatCurrency(value);
}

function isExpiringSoon(endAt?: string) {
  if (!endAt) return false;
  const diff = new Date(endAt).getTime() - Date.now();
  return diff > 0 && diff <= 3 * 24 * 60 * 60 * 1000;
}

function toDetailSlide(promotion: Promotion): PromotionDetailSlide {
  return {
    id: promotion.id,
    promotionId: promotion.id,
    title: promotion.name,
    caption: promotion.description,
    code: promotion.code,
    popupTitle: promotion.name,
    popupDescription: promotion.description ?? null,
    popupCtaLabel: "Săn voucher ngay",
    promotionName: promotion.name,
    discountType: promotion.discountType,
    discountValue: promotion.discountValue,
    vehicleType: promotion.vehicleType,
    startAt: promotion.startAt,
    endAt: promotion.endAt,
    minOrderAmount: promotion.minOrderAmount,
    maxDiscountAmount: promotion.maxDiscountAmount,
    usageCount: promotion.usageCount,
    maxUsageCount: promotion.maxUsageCount,
  };
}

/** Banner campaign lấy từ Banner API; không tự tạo nội dung khuyến mãi. */
function HeroCarousel({ slides, onOpen, paused }: { slides: PromotionDetailSlide[]; onOpen: (slide: PromotionDetailSlide) => void; paused?: boolean }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [autoPaused, setAutoPaused] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  function updateNav() {
    const element = trackRef.current;
    if (!element || element.clientWidth === 0) return;
    const count = Math.max(1, Math.ceil(element.scrollWidth / element.clientWidth));
    setPageCount(count);
    setPage(Math.min(count - 1, Math.max(0, Math.round(element.scrollLeft / element.clientWidth))));
    setCanPrev(element.scrollLeft > 4);
    setCanNext(element.scrollLeft + element.clientWidth < element.scrollWidth - 4);
  }

  useEffect(() => {
    updateNav();
    window.addEventListener("resize", updateNav);
    return () => window.removeEventListener("resize", updateNav);
  }, [slides.length]);

  function scrollByCard(direction: 1 | -1) {
    const element = trackRef.current;
    if (!element) return;
    const card = element.querySelector<HTMLElement>(":scope > article");
    const step = (card?.clientWidth ?? element.clientWidth) + 20;
    element.scrollBy({ left: direction * step, behavior: "smooth" });
  }

  // Tự động chuyển banner sau mỗi 5 giây; dừng khi người dùng rê chuột/focus vào carousel hoặc khi tab bị ẩn.
  useEffect(() => {
    if (slides.length < 2 || autoPaused || paused) return;
    const id = window.setInterval(() => {
      const element = trackRef.current;
      if (!element) return;
      const maxScroll = element.scrollWidth - element.clientWidth;
      if (maxScroll <= 4) return;
      if (element.scrollLeft + element.clientWidth >= maxScroll - 4) {
        element.scrollTo({ left: 0, behavior: "smooth" });
        return;
      }
      const card = element.querySelector<HTMLElement>(":scope > article");
      const step = (card?.clientWidth ?? element.clientWidth) + 20;
      element.scrollBy({ left: step, behavior: "smooth" });
    }, 5000);
    return () => window.clearInterval(id);
  }, [slides.length, autoPaused, paused]);

  useEffect(() => {
    function handleVisibility() {
      setAutoPaused(document.hidden);
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  const showNav = slides.length > 0 && (canPrev || canNext || pageCount > 1);

  return (
    <section
      aria-label="Ưu đãi nổi bật"
      className="group/hero relative"
      onMouseEnter={() => setAutoPaused(true)}
      onMouseLeave={() => setAutoPaused(false)}
      onFocusCapture={() => setAutoPaused(true)}
      onBlurCapture={() => setAutoPaused(false)}
    >
      <div className="overflow-hidden rounded-3xl">
        <div
          ref={trackRef}
          onScroll={updateNav}
          className={`hide-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth ${slides.length < 3 ? "justify-center" : ""}`}
        >
          {slides.map((slide) => (
            <article
              key={slide.id}
              onClick={() => { if (slide.image) setPreviewImage(slide.image); else onOpen(slide); }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  if (slide.image) setPreviewImage(slide.image);
                  else onOpen(slide);
                }
              }}
              role="button"
              tabIndex={0}
              aria-label={slide.image ? `Xem ảnh ${slide.title}` : `Xem chi tiết ${slide.title}`}
              className="group relative aspect-[16/8] w-full shrink-0 cursor-pointer snap-start overflow-hidden rounded-3xl bg-slate-200 shadow-sm transition-shadow hover:shadow-xl sm:aspect-[16/7] sm:basis-[calc(50%-10px)] 2xl:basis-[calc(66.666%-14px)] dark:bg-neutral-800"
              style={{ scrollSnapAlign: "start" }}
            >
              {slide.image && (
                <img
                  src={slide.image}
                  alt={slide.title}
                  loading="lazy"
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-5">
                <div className="min-w-0">
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-white backdrop-blur-sm">
                    <Sparkles className="h-3 w-3 text-amber-300" /> Ưu đãi nổi bật
                  </span>
                  <p className="mt-1.5 line-clamp-1 text-sm font-extrabold leading-tight text-white sm:text-lg">{slide.title}</p>
                </div>
                <button
                  type="button"
                  onClick={(event) => { event.stopPropagation(); onOpen(slide); }}
                  className="pointer-events-auto inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-brand-700 shadow-md transition hover:bg-brand-50 sm:text-sm"
                >
                  Xem ưu đãi <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      {showNav && (
        <>
          <button
            type="button"
            onClick={() => scrollByCard(-1)}
            disabled={!canPrev}
            aria-label="Banner trước"
            className="absolute -left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-violet-700 shadow-lg transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-35 md:inline-flex dark:bg-neutral-800 dark:text-violet-300"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCard(1)}
            disabled={!canNext}
            aria-label="Banner tiếp theo"
            className="absolute -right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-violet-700 shadow-lg transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-35 md:inline-flex dark:bg-neutral-800 dark:text-violet-300"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className="mt-3 flex items-center justify-center gap-1.5" aria-label={`Banner ${page + 1} trên ${pageCount}`}>
            {Array.from({ length: pageCount }).map((_, index) => (
              <span key={index} className={`h-2 rounded-full transition-all ${index === page ? "w-6 bg-violet-600" : "w-2 bg-slate-300 dark:bg-neutral-700"}`} />
            ))}
          </div>
        </>
      )}

      <ImageLightbox src={previewImage} alt="Ảnh banner ưu đãi" onClose={() => setPreviewImage(null)} />
    </section>
  );
}

function PromotionCard({ promotion, onOpen }: { promotion: Promotion; onOpen: (promotion: Promotion) => void }) {
  const startsLater = new Date(promotion.startAt).getTime() > Date.now();
  const ended = Boolean(promotion.endAt && new Date(promotion.endAt).getTime() < Date.now());

  return (
    <VoucherTicketCard
      data={{
        key: String(promotion.id),
        code: promotion.code,
        name: promotion.name,
        description: promotion.description,
        discountType: promotion.discountType,
        discountValue: promotion.discountValue,
        maxDiscountAmount: promotion.maxDiscountAmount,
        minOrderAmount: promotion.minOrderAmount,
        vehicleType: promotion.vehicleType,
        endAt: promotion.endAt,
        usageCount: promotion.usageCount,
        maxUsageCount: promotion.maxUsageCount,
        status: ended ? "ended" : startsLater ? "upcoming" : "active",
      }}
      onOpenDetail={() => onOpen(promotion)}
    />
  );
}

export default function CustomerPromotionsPage() {
  const [items, setItems] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [vehicleFilter, setVehicleFilter] = useState<VehicleFilter>("All");
  const [expiringOnly, setExpiringOnly] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>("latest");
  const [selected, setSelected] = useState<PromotionDetailSlide | null>(null);
  const [banners, setBanners] = useState<HomepageBanner[]>([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    Promise.all([
      getActivePromotions(),
      getHomepageBanners().catch(() => [] as HomepageBanner[]),
    ])
      .then(([promotions, bannerList]) => {
        if (cancelled) return;
        setItems(Array.isArray(promotions) ? promotions : []);
        setBanners(Array.isArray(bannerList) ? bannerList : []);
      })
      .catch(() => {
        if (!cancelled) setError("Không thể tải danh sách khuyến mãi. Vui lòng thử lại sau.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("vi");
    const result = items.filter((promotion) => {
      if (vehicleFilter !== "All" && promotion.vehicleType !== "All" && promotion.vehicleType !== vehicleFilter) return false;
      if (expiringOnly && !isExpiringSoon(promotion.endAt)) return false;
      if (!query) return true;
      return promotion.name.toLocaleLowerCase("vi").includes(query)
        || promotion.code.toLocaleLowerCase("vi").includes(query)
        || (promotion.description ?? "").toLocaleLowerCase("vi").includes(query);
    });

    return result.sort((first, second) => {
      const firstDate = sortOrder === "latest" ? new Date(first.startAt).getTime() : (first.endAt ? new Date(first.endAt).getTime() : Number.MAX_SAFE_INTEGER);
      const secondDate = sortOrder === "latest" ? new Date(second.startAt).getTime() : (second.endAt ? new Date(second.endAt).getTime() : Number.MAX_SAFE_INTEGER);
      return sortOrder === "latest" ? secondDate - firstDate : firstDate - secondDate;
    });
  }, [items, search, vehicleFilter, expiringOnly, sortOrder]);

  const heroSlides = useMemo<PromotionDetailSlide[]>(() => {
    const promotionsById = new Map(items.map((promotion) => [promotion.id, promotion]));
    return banners.map((banner) => {
      const promotion = banner.promotionId != null ? promotionsById.get(banner.promotionId) : undefined;
      return {
        id: `banner-${banner.id}`,
        image: banner.imageUrl,
        title: banner.title,
        code: banner.promotionCode ?? promotion?.code ?? undefined,
        popupTitle: banner.popupTitle,
        popupDescription: banner.popupDescription,
        popupCtaLabel: banner.popupCtaLabel,
        promotionId: promotion?.id,
        promotionName: banner.promotionName ?? promotion?.name ?? null,
        discountType: banner.discountType ?? promotion?.discountType ?? null,
        discountValue: banner.discountValue ?? promotion?.discountValue ?? null,
        vehicleType: banner.vehicleType ?? promotion?.vehicleType ?? null,
        startAt: promotion?.startAt,
        endAt: banner.endAt ?? promotion?.endAt ?? null,
        minOrderAmount: promotion?.minOrderAmount,
        maxDiscountAmount: promotion?.maxDiscountAmount,
        usageCount: promotion?.usageCount,
        maxUsageCount: promotion?.maxUsageCount,
      };
    });
  }, [banners, items]);

  const carCount = items.filter((promotion) => promotion.vehicleType === "Car" || promotion.vehicleType === "All").length;
  const motorbikeCount = items.filter((promotion) => promotion.vehicleType === "Motorbike" || promotion.vehicleType === "All").length;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 pb-8">
      <DashboardHeader
        eyebrow="Trung tâm ưu đãi MoveVN"
        title="Khuyến mãi & voucher độc quyền"
        description="Khám phá ưu đãi cho hành trình của bạn, chọn voucher phù hợp và lưu vào ví trước khi đặt xe."
        actions={
          <>
            <Link
              to="/customer/voucher-wallet"
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-300 dark:hover:bg-brand-500/20"
            >
              <Wallet className="h-4 w-4" /> Ví voucher
            </Link>
            <Link
              to="/customer/voucher-hunt"
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
            >
              <Sparkles className="h-4 w-4" /> Săn voucher
            </Link>
          </>
        }
      />

      {!loading && !error && heroSlides.length > 0 && <HeroCarousel slides={heroSlides} onOpen={setSelected} paused={selected !== null} />}

      <section aria-label="Tìm và lọc ưu đãi" className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm sm:p-4 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <label className="relative block min-w-0 flex-1 xl:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm ưu đãi, mã voucher..."
              aria-label="Tìm ưu đãi hoặc mã voucher"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm font-medium text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:ring-2 focus:ring-violet-100 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white dark:focus:bg-neutral-900 dark:focus:ring-violet-500/10"
            />
          </label>

          <div className="hide-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {VEHICLE_FILTERS.map((filter) => {
              const count = filter.value === "All" ? items.length : filter.value === "Car" ? carCount : motorbikeCount;
              const active = vehicleFilter === filter.value && !expiringOnly;
              return (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => { setVehicleFilter(filter.value); setExpiringOnly(false); }}
                  aria-pressed={active}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold transition sm:text-sm ${active ? "bg-violet-700 text-white shadow-sm shadow-violet-700/20" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"}`}
                >
                  {filter.value === "Car" ? <Car className="h-4 w-4" /> : filter.value === "Motorbike" ? <span aria-hidden="true">🛵</span> : <TicketPercent className="h-4 w-4" />}
                  {filter.label}<span className={active ? "text-violet-200" : "text-slate-400"}>({count})</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setExpiringOnly((value) => !value)}
              aria-pressed={expiringOnly}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition sm:text-sm ${expiringOnly ? "bg-amber-500 text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-amber-50 hover:text-amber-800 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-amber-500/10 dark:hover:text-amber-300"}`}
            >
              <Clock3 className="h-4 w-4" /> Sắp hết hạn
            </button>
          </div>

          <label className="flex shrink-0 items-center gap-2 text-xs font-semibold text-slate-500 dark:text-neutral-400">
            <span className="hidden sm:inline">Sắp xếp</span>
            <select
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value as SortOrder)}
              aria-label="Sắp xếp ưu đãi"
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 outline-none focus:border-violet-400 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
            >
              <option value="latest">Mới nhất</option>
              <option value="ending">Hạn gần nhất</option>
            </select>
          </label>
        </div>
      </section>

      {loading && <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-16 dark:border-neutral-800 dark:bg-neutral-900"><LoadingSpinner className="h-8 w-8" /></div>}
      {!loading && error && <Alert variant="error">{error}</Alert>}

      {!loading && !error && items.length === 0 && (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center dark:border-neutral-700 dark:bg-neutral-900">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300"><TicketPercent className="h-7 w-7" /></span>
          <h2 className="mt-4 text-base font-bold text-slate-800 dark:text-white">Chưa có ưu đãi đang diễn ra</h2>
          <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-neutral-400">Các chương trình mới sẽ xuất hiện tại đây. Bạn có thể xem những voucher hiện đang chờ nhận.</p>
          <Link to="/customer/voucher-hunt" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-violet-800"><Sparkles className="h-4 w-4" /> Khám phá voucher</Link>
        </div>
      )}

      {!loading && !error && items.length > 0 && (
        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
                Các ưu đãi đang diễn ra
                <span className="rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-extrabold text-violet-800 dark:bg-violet-500/15 dark:text-violet-300">{filtered.length}</span>
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-neutral-400">Chọn một voucher để xem điều kiện và cách nhận.</p>
            </div>
            {expiringOnly && <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">Đang lọc ưu đãi sắp hết hạn</span>}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center dark:border-neutral-700 dark:bg-neutral-900">
              <CheckCircle2 className="mx-auto h-9 w-9 text-slate-300 dark:text-neutral-600" />
              <p className="mt-3 font-semibold text-slate-700 dark:text-neutral-200">Không tìm thấy ưu đãi phù hợp</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-neutral-400">Thử đổi từ khóa hoặc chọn bộ lọc khác.</p>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
              {filtered.map((promotion) => <PromotionCard key={promotion.id} promotion={promotion} onOpen={(item) => setSelected(toDetailSlide(item))} />)}
            </div>
          )}
        </section>
      )}

      <PromotionDetailModal slide={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
