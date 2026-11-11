import { ArrowRight, CalendarDays, Car, CheckCircle2, ChevronLeft, ChevronRight, Clock3, Search, Sparkles, TicketPercent } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import Alert from "@/components/common/Alert";
import ImageLightbox from "@/components/common/ImageLightbox";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import PromotionDetailModal, { type PromotionDetailSlide } from "@/components/home/PromotionDetailModal";
import VoucherTicketCard from "@/features/promotions/components/VoucherTicketCard";
import { getHomepageBanners } from "@/features/banners/services/bannerService";
import type { HomepageBanner } from "@/features/banners/types";
import { getActivePromotions } from "@/features/promotions/services/promotionService";
import type { Promotion } from "@/features/promotions/types";
import i18n from "@/i18n";
import { getFormatLocale } from "@/i18n/formatLocale";

type VehicleFilter = "All" | "Car" | "Motorbike";
type SortOrder = "latest" | "ending";

const VEHICLE_FILTERS: { value: VehicleFilter; labelKey: string }[] = [
  { value: "All", labelKey: "promotions.filterAll" },
  { value: "Car", labelKey: "promotions.filterCar" },
  { value: "Motorbike", labelKey: "promotions.filterMotorbike" },
];

function formatCurrency(value: number) {
  return `${new Intl.NumberFormat(getFormatLocale()).format(value)}đ`;
}

function formatVehicleType(vehicleType: string) {
  if (vehicleType === "Motorbike") return i18n.t("motorbike", { ns: "common" });
  if (vehicleType === "Car") return i18n.t("car", { ns: "common" });
  return i18n.t("voucherCard.vehicleAll", { ns: "promo" });
}

function formatEndDate(endAt?: string) {
  if (!endAt) return null;
  const date = new Date(endAt);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(getFormatLocale(), { day: "2-digit", month: "2-digit", year: "numeric" });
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
    popupCtaLabel: i18n.t("promotions.ctaClaim", { ns: "promo" }),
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
  const { t } = useTranslation("promo");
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
      aria-label={t("promotions.featuredAria")}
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
              aria-label={slide.image ? t("promotions.viewImageAria", { title: slide.title }) : t("promotions.viewDetailAria", { title: slide.title })}
              className="group relative aspect-[16/8] w-full shrink-0 cursor-pointer snap-start overflow-hidden rounded-3xl bg-surface-subtle shadow-sm transition-shadow hover:shadow-xl sm:aspect-[16/7] sm:basis-[calc(50%-10px)] 2xl:basis-[calc(66.666%-14px)] dark:bg-surface-elevated"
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
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-2.5 py-1 text-caption font-bold uppercase tracking-[0.12em] text-white backdrop-blur-sm">
                    <Sparkles className="h-3 w-3 text-amber-300" /> {t("promotions.featuredBadge")}
                  </span>
                  <p className="mt-1.5 line-clamp-1 text-sm font-bold leading-tight text-white sm:text-lg">{slide.title}</p>
                </div>
                <button
                  type="button"
                  onClick={(event) => { event.stopPropagation(); onOpen(slide); }}
                  className="pointer-events-auto inline-flex shrink-0 items-center gap-2 rounded-xl bg-surface-card px-3.5 py-2 text-xs font-bold text-brand-700 shadow-md transition hover:bg-brand-50 sm:text-sm"
                >
                  {t("promotions.viewOffer")} <ArrowRight className="h-4 w-4" />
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
            aria-label={t("promotions.prevBanner")}
            className="absolute -left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface-card text-violet-700 shadow-lg transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-35 md:inline-flex dark:bg-surface-elevated dark:text-violet-300"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCard(1)}
            disabled={!canNext}
            aria-label={t("promotions.nextBanner")}
            className="absolute -right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface-card text-violet-700 shadow-lg transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-35 md:inline-flex dark:bg-surface-elevated dark:text-violet-300"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className="mt-3 flex items-center justify-center gap-1.5" aria-label={t("promotions.bannerPosition", { page: page + 1, total: pageCount })}>
            {Array.from({ length: pageCount }).map((_, index) => (
              <span key={index} className={`h-2 rounded-full transition-all ${index === page ? "w-6 bg-violet-600" : "w-2 bg-slate-300 dark:bg-surface-subtle"}`} />
            ))}
          </div>
        </>
      )}

      <ImageLightbox src={previewImage} alt={t("promotions.bannerImageAlt")} onClose={() => setPreviewImage(null)} />
    </section>
  );
}

function scopeLabel(promotion: Promotion) {
  if (promotion.scope === "OwnerSpecific" || promotion.ownerId != null) {
    return promotion.ownerName
      ? i18n.t("promotions.scope.ownerSpecific", { ns: "promo", owner: promotion.ownerName })
      : i18n.t("promotions.scope.ownerSpecificGeneric", { ns: "promo" });
  }
  if (promotion.scope === "GlobalOwnerCampaign") {
    return i18n.t("promotions.scope.globalOwner", { ns: "promo" });
  }
  if (promotion.scope === "GlobalSharedCampaign") {
    return i18n.t("promotions.scope.globalShared", { ns: "promo" });
  }
  return i18n.t("promotions.scope.system", { ns: "promo" });
}

function PromotionCard({ promotion, onOpen }: { promotion: Promotion; onOpen: (promotion: Promotion) => void }) {
  const startsLater = new Date(promotion.startAt).getTime() > Date.now();
  const ended = Boolean(promotion.endAt && new Date(promotion.endAt).getTime() < Date.now());

  return (
    <div className="space-y-1.5">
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
      <p className="px-1 text-xs text-text-muted dark:text-text-muted">{scopeLabel(promotion)}</p>
    </div>
  );
}

export default function CustomerPromotionsPage() {
  const { t } = useTranslation("promo");
  const [searchParams] = useSearchParams();
  const parsedVehicleId = Number(searchParams.get("vehicleId"));
  const vehicleId =
    Number.isInteger(parsedVehicleId) && parsedVehicleId > 0 ? parsedVehicleId : undefined;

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
      getActivePromotions(vehicleId),
      getHomepageBanners().catch(() => [] as HomepageBanner[]),
    ])
      .then(([promotions, bannerList]) => {
        if (cancelled) return;
        setItems(Array.isArray(promotions) ? promotions : []);
        setBanners(Array.isArray(bannerList) ? bannerList : []);
      })
      .catch(() => {
        if (!cancelled) setError(t("promotions.loadError"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [vehicleId]);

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
      <h1 className="sr-only">{t("promotions.pageTitle")}</h1>

      {!loading && !error && heroSlides.length > 0 && <HeroCarousel slides={heroSlides} onOpen={setSelected} paused={selected !== null} />}

      <section aria-label={t("promotions.filtersAria")} className="rounded-2xl border border-ui-border/80 bg-surface-card p-3 shadow-sm sm:p-4 dark:border-ui-border dark:bg-surface-elevated">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <label className="relative block min-w-0 flex-1 xl:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("promotions.searchPlaceholder")}
              aria-label={t("promotions.searchAria")}
              className="h-11 w-full rounded-xl border border-ui-border bg-surface-base pl-10 pr-3 text-sm font-medium text-text-primary outline-none transition placeholder:font-normal placeholder:text-text-muted focus:border-violet-400 focus:bg-surface-card focus:ring-2 focus:ring-violet-100 dark:border-ui-border dark:bg-surface-elevated dark:text-white dark:focus:bg-surface-elevated dark:focus:ring-violet-500/10"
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
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold transition sm:text-sm ${active ? "bg-violet-700 text-white shadow-sm " : "bg-surface-subtle text-text-secondary hover:bg-surface-subtle dark:bg-surface-elevated dark:text-text-secondary dark:hover:bg-surface-subtle"}`}
                >
                  {filter.value === "Car" ? <Car className="h-4 w-4" /> : filter.value === "Motorbike" ? <span aria-hidden="true">🛵</span> : <TicketPercent className="h-4 w-4" />}
                  {filter.labelKey ? t(filter.labelKey) : filter.value}<span className={active ? "text-violet-200" : "text-text-muted"}>({count})</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setExpiringOnly((value) => !value)}
              aria-pressed={expiringOnly}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition sm:text-sm ${expiringOnly ? "bg-amber-500 text-white shadow-sm" : "bg-surface-subtle text-text-secondary hover:bg-amber-50 hover:text-amber-800 dark:bg-surface-elevated dark:text-text-secondary dark:hover:bg-amber-500/10 dark:hover:text-amber-300"}`}
            >
              <Clock3 className="h-4 w-4" /> {t("promotions.expiring")}
            </button>
          </div>

          <label className="flex shrink-0 items-center gap-2 text-xs font-semibold text-text-muted dark:text-text-muted">
            <span className="hidden sm:inline">{t("promotions.sortLabel")}</span>
            <select
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value as SortOrder)}
              aria-label={t("promotions.sortAria")}
              className="h-10 rounded-xl border border-ui-border bg-surface-base px-3 text-xs font-bold text-text-secondary outline-none focus:border-violet-400 dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary"
            >
              <option value="latest">{t("promotions.sortLatest")}</option>
              <option value="ending">{t("promotions.sortEnding")}</option>
            </select>
          </label>
        </div>
      </section>

      {loading && <div className="flex justify-center rounded-2xl border border-ui-border bg-surface-card py-16 dark:border-ui-border dark:bg-surface-elevated"><LoadingSpinner className="h-8 w-8" /></div>}
      {!loading && error && <Alert variant="error">{error}</Alert>}

      {!loading && !error && items.length === 0 && (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-ui-border-strong bg-surface-card px-5 py-14 text-center dark:border-ui-border dark:bg-surface-elevated">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300"><TicketPercent className="h-7 w-7" /></span>
          <h2 className="mt-4 text-base font-bold text-text-primary dark:text-white">{t("promotions.emptyTitle")}</h2>
          <p className="mt-1 max-w-md text-sm text-text-muted dark:text-text-muted">{t("promotions.emptyDescription")}</p>
          <Link to="/customer/voucher-hunt" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-violet-800"><Sparkles className="h-4 w-4" /> {t("promotions.exploreVouchers")}</Link>
        </div>
      )}

      {!loading && !error && items.length > 0 && (
        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary dark:text-white">
                {t("promotions.activeTitle")}
                <span className="rounded-full bg-violet-100 px-2.5 py-1 text-caption font-bold text-violet-800 dark:bg-violet-500/15 dark:text-violet-300">{filtered.length}</span>
              </h2>
              <p className="mt-1 text-xs text-text-muted dark:text-text-muted">
                {vehicleId
                  ? t("promotions.filteredByVehicle")
                  : t("promotions.selectHint")}
              </p>
            </div>
            {expiringOnly && <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">{t("promotions.filteringExpiring")}</span>}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-ui-border-strong bg-surface-card px-4 py-12 text-center dark:border-ui-border dark:bg-surface-elevated">
              <CheckCircle2 className="mx-auto h-9 w-9 text-slate-300 dark:text-text-muted" />
              <p className="mt-3 font-semibold text-text-secondary dark:text-text-secondary">{t("promotions.noMatchTitle")}</p>
              <p className="mt-1 text-sm text-text-muted dark:text-text-muted">{t("promotions.noMatchDescription")}</p>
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
