import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import ImageLightbox from "@/components/common/ImageLightbox";
import type { PromotionDetailSlide } from "@/components/home/PromotionDetailModal";

type PromotionHeroCarouselProps = {
  slides: PromotionDetailSlide[];
  onOpen: (slide: PromotionDetailSlide) => void;
  paused?: boolean;
};

/** Banner campaign trượt trái/phải, lấy từ Banner API; không tự tạo nội dung khuyến mãi. */
export default function PromotionHeroCarousel({ slides, onOpen, paused }: PromotionHeroCarouselProps) {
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