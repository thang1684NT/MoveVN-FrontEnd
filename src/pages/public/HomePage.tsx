import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  Car,
  Bike,
  TicketPercent,
  Search,
  Calendar,
  CarFront,
  PlayCircle,
  ShieldCheck,
} from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { getPublicVehicles } from "@/features/vehicles/services/publicVehicleService";
import { getCatalogAreas } from "@/features/vehicles/services/vehicleService";
import type { CatalogArea, VehicleListItemResponse } from "@/features/vehicles/types";
import { getBlogPosts } from "@/features/blog/blogPosts";
import heroBg from "@/assets/hero-movevn-light.webp";
import heroAirportTransfer from "@/assets/hero-airport-transfer.webp";
import heroCoastalSuv from "@/assets/hero-coastal-suv.webp";
import heroMistyScooters from "@/assets/hero-misty-scooters.webp";
import featureSafety from "@/assets/feature-safety.webp";
import featureBooking from "@/assets/feature-booking.webp";
import featureDigitalPaperwork from "@/assets/feature-digital-paperwork.webp";
import featurePayment from "@/assets/feature-payment.webp";
import featureDelivery from "@/assets/feature-delivery.webp";
import featureVehicleVariety from "@/assets/feature-vehicle-variety.webp";
import VehicleCard from "@/components/vehicles/VehicleCard";
import EmptyState from "@/components/common/EmptyState";
import PromotionCarousel, { type PromotionSlide } from "@/components/home/PromotionCarousel";
import { getHomepageBanners } from "@/features/banners/services/bannerService";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { useBookingTour } from "@/features/onboarding/bookingTour";



const destinations = [
  {
    name: "Hà Nội",
    nameKey: "destinations.items.hanoi.name",
    descriptionKey: "destinations.items.hanoi.description",
    image: "https://images.unsplash.com/photo-1529369623266-f5264b696110?auto=format&fit=crop&w=1400&q=85",
  },
  {
    name: "TP. Hồ Chí Minh",
    nameKey: "destinations.items.hcm.name",
    descriptionKey: "destinations.items.hcm.description",
    image: "https://images.unsplash.com/photo-1583417319070-4a69db38a482?auto=format&fit=crop&w=1400&q=85",
  },
  {
    name: "Đà Nẵng",
    nameKey: "destinations.items.danang.name",
    descriptionKey: "destinations.items.danang.description",
    image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1400&q=85",
  },
  {
    name: "Nha Trang",
    nameKey: "destinations.items.nhatrang.name",
    descriptionKey: "destinations.items.nhatrang.description",
    image: "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=1400&q=85",
  },
  {
    name: "Đà Lạt",
    nameKey: "destinations.items.dalat.name",
    descriptionKey: "destinations.items.dalat.description",
    image: "https://images.unsplash.com/photo-1583212292454-1fe6229603b7?auto=format&fit=crop&w=1400&q=85",
  },
  {
    name: "Phú Quốc",
    nameKey: "destinations.items.phuquoc.name",
    descriptionKey: "destinations.items.phuquoc.description",
    image: "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&w=1400&q=85",
  },
];

const features = [
  {
    image: featureSafety,
    titleKey: "features.items.transparency.title",
    textKey: "features.items.transparency.text",
  },
  {
    image: featurePayment,
    titleKey: "features.items.payment.title",
    textKey: "features.items.payment.text",
  },
  {
    image: featureDelivery,
    titleKey: "features.items.delivery.title",
    textKey: "features.items.delivery.text",
  },
  {
    image: featureVehicleVariety,
    titleKey: "features.items.variety.title",
    textKey: "features.items.variety.text",
  },
  {
    image: featureDigitalPaperwork,
    titleKey: "features.items.paperwork.title",
    textKey: "features.items.paperwork.text",
  },
  {
    image: featureBooking,
    titleKey: "features.items.support.title",
    textKey: "features.items.support.text",
  },
];

const steps = [
  {
    step: "01",
    titleKey: "howItWorks.steps.book.title",
    descKey: "howItWorks.steps.book.desc",
    icon: Search,
  },
  {
    step: "02",
    titleKey: "howItWorks.steps.pickup.title",
    descKey: "howItWorks.steps.pickup.desc",
    icon: Calendar,
  },
  {
    step: "03",
    titleKey: "howItWorks.steps.drive.title",
    descKey: "howItWorks.steps.drive.desc",
    icon: Car,
  },
  {
    step: "04",
    titleKey: "howItWorks.steps.return.title",
    descKey: "howItWorks.steps.return.desc",
    icon: CheckCircle2,
  },
];

const heroSlides = [
  { src: heroBg, position: "object-[62%_center]" },
  { src: heroCoastalSuv, position: "object-[70%_center]" },
  { src: heroMistyScooters, position: "object-[70%_center]" },
  { src: heroAirportTransfer, position: "object-[72%_center]" },
];

function HomeHeroSlideshow() {
  const { t } = useTranslation("home");
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setActiveIndex((index) => (index + 1) % heroSlides.length);
      }
    }, 6000);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <>
      <div className="absolute inset-0 z-0">
        {heroSlides.map((slide, index) => (
          <img
            key={slide.src}
            src={slide.src}
            alt=""
            aria-hidden="true"
            decoding="async"
            {...{ fetchpriority: index === 0 ? "high" : "auto" }}
            className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
              index === activeIndex ? "opacity-100" : "opacity-0"
            } ${slide.position}`}
          />
        ))}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/75 to-slate-950/25" />
      </div>
      <div className="absolute inset-x-0 bottom-6 z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          {heroSlides.map((slide, index) => (
            <button
              key={slide.src}
              type="button"
              onClick={() => { setActiveIndex(index); setPaused(true); }}
              className="flex h-11 w-11 items-center justify-center rounded-md hover:bg-white/10"
              aria-current={index === activeIndex ? "true" : undefined}
              aria-label={t("hero.selectSlide", { index: index + 1 })}
            ><span className={`h-2 rounded-full ${index === activeIndex ? "w-7 bg-white" : "w-2 bg-white/60"}`} /></button>
          ))}
        </div>
      </div>
    </>
  );
}

function toDateTimeLocalValue(date: Date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

export default function HomePage() {
  const { t, i18n } = useTranslation("home");
  const blogPosts = getBlogPosts(i18n.resolvedLanguage);
  const navigate = useNavigate();
  const [searchTab, setSearchTab] = useState<"car" | "motorbike">("car");
  const [searchProvince, setSearchProvince] = useState("");
  const [searchDistrict, setSearchDistrict] = useState("");
  const [searchStartDate, setSearchStartDate] = useState(() => toDateTimeLocalValue(new Date()));
  const [searchEndDate, setSearchEndDate] = useState(() => toDateTimeLocalValue(new Date(Date.now() + 86_400_000)));
  const [searchError, setSearchError] = useState("");
  const user = useAuthStore((state) => state.user);
  const startBookingTour = () => useBookingTour.getState().start(user?.userId ?? 0);

  const [vehicles, setVehicles] = useState<VehicleListItemResponse[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [vehicleError, setVehicleError] = useState(false);
  const [areas, setAreas] = useState<CatalogArea[]>([]);
  const [promoSlides, setPromoSlides] = useState<PromotionSlide[]>([]);

  const provinceOptions = useMemo(() => {
    const seen = new Set<string>();
    return areas
      .filter((area) => (seen.has(area.province) ? false : (seen.add(area.province), true)))
      .map((area) => ({ value: area.province, label: area.province }))
      .sort((a, b) => a.label.localeCompare(b.label, "vi"));
  }, [areas]);

  const wardOptions = useMemo(
    () =>
      areas
        .filter((area) => !searchProvince || area.province === searchProvince)
        .map((area) => ({ value: area.district, label: area.district }))
        .filter((option, index, self) => self.findIndex((o) => o.value === option.value) === index)
        .sort((a, b) => a.label.localeCompare(b.label, "vi")),
    [areas, searchProvince],
  );

  useEffect(() => {
    const fetchVehicles = async () => {
      try {
        setLoadingVehicles(true);
        const data = await getPublicVehicles({ page: 1, pageSize: 6 });
        setVehicles(data.items || []);
      } catch (err) {
        setVehicleError(true);
        console.error("Error fetching vehicles:", err);
      } finally {
        setLoadingVehicles(false);
      }
    };
    fetchVehicles();
  }, []);

  useEffect(() => {
    getCatalogAreas().then(setAreas).catch(() => setAreas([]));
  }, []);

  const [promoLoading, setPromoLoading] = useState(true);
  // Banner homepage do Admin quản lý tại /admin/banners: thứ tự và visibility do backend quyết định,
  // frontend render đúng thứ tự API trả về, không filter/sort lại.
  useEffect(() => {
    let cancelled = false;
    setPromoLoading(true);
    getHomepageBanners()
      .then((items) => {
        if (cancelled || !items || items.length === 0) return;
        setPromoSlides(
          items.map((b) => ({
            id: b.id,
            image: b.imageUrl,
            title: b.title,
            promotionId: b.promotionId ?? null,
            code: b.promotionCode ?? undefined,
            ctaLabel: t("promos.ctaLabel"),
            popupTitle: b.popupTitle,
            popupDescription: b.popupDescription,
            popupCtaLabel: b.popupCtaLabel,
            promotionName: b.promotionName,
            discountType: b.discountType,
            discountValue: b.discountValue,
            vehicleType: b.vehicleType,
            endAt: b.endAt,
          })),
        );
      })
      .catch(() => {
        // API lỗi: ẩn section để không hiện ảnh tĩnh cũ.
      })
      .finally(() => {
        if (!cancelled) setPromoLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setPromoSlides((current) => current.map((slide) => ({ ...slide, ctaLabel: t("promos.ctaLabel") })));
  }, [t]);

  const handleSearch = () => {
    const startDate = new Date(searchStartDate);
    const endDate = new Date(searchEndDate);

    if (!searchProvince || Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      setSearchError(t("search.errors.missingFields"));
      return;
    }

    if (endDate <= startDate) {
      setSearchError(t("search.errors.endBeforeStart"));
      return;
    }

    const params = new URLSearchParams({
      type: searchTab === "car" ? "Car" : "Motorbike",
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    });

    const selectedArea = searchProvince && searchDistrict
      ? areas.find((area) => area.province === searchProvince && area.district === searchDistrict)
      : undefined;

    if (selectedArea) {
      params.set("areaId", String(selectedArea.id));
    } else {
      if (searchProvince) {
        params.set("province", searchProvince);
      }
      if (searchDistrict) {
        params.set("district", searchDistrict);
      }
    }

    setSearchError("");
    navigate(`/vehicle?${params.toString()}`);
  };

  const focusVehicleSearch = () => {
    document.getElementById("homepage-vehicle-search")?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    window.setTimeout(() => {
      document.getElementById("homepage-search-location")?.focus();
    }, 450);
  };

  return (
    <div className="bg-surface-base dark:bg-surface-base text-text-primary dark:text-text-secondary transition-colors duration-300 font-sans selection:bg-brand-500 selection:text-white">
      {/* A focused introduction; rental search remains the primary action. */}
      <section className="relative isolate overflow-hidden bg-slate-950 text-white">
        <HomeHeroSlideshow />
        <div className="relative mx-auto w-full max-w-7xl px-4 pb-24 pt-14 sm:px-6 sm:pb-28 sm:pt-20 lg:px-8 lg:pb-32 lg:pt-24">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-purple-300/30 bg-purple-400/10 px-3.5 py-2 text-xs font-semibold tracking-wide text-purple-100 backdrop-blur-sm sm:text-sm"><CarFront className="h-4 w-4 text-purple-300" />MOVEVN · {t("hero.badge")}</p>
            <h1 className="mt-6 max-w-2xl pr-[0.12em] pb-[0.12em] text-[clamp(2.25rem,4.2vw,3.75rem)] font-extrabold leading-[1.12] tracking-[-0.035em] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.25)]">
              {t("hero.titleLine1")}
              <span className="mt-2 block w-fit bg-gradient-to-r from-purple-300 via-fuchsia-300 to-purple-200 bg-clip-text pr-[0.12em] pb-[0.12em] text-transparent sm:w-max sm:whitespace-nowrap">{t("hero.titleLine2")}</span>
            </h1>
            <p className="mt-6 max-w-lg text-base font-medium leading-7 text-slate-100 sm:text-lg sm:leading-8">{t("hero.subtitle")}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button type="button" onClick={focusVehicleSearch} className="ui-primary inline-flex min-h-12 items-center justify-center gap-2 px-6 text-sm font-semibold">{t("hero.primaryCta")}<ArrowRight className="h-4 w-4" /></button>
              <Link to="#process" className="inline-flex min-h-12 items-center justify-center rounded-md border border-white/50 bg-slate-950/30 px-5 text-sm font-medium text-white hover:bg-slate-950/50">{t("hero.secondaryCta")}</Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-white/90">
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4" />{t("hero.trustClearInfo")}</span>
              <span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4" />{t("hero.trustTrack")}</span>
              <Link to="/customer/voucher-hunt" className="inline-flex items-center gap-2 underline-offset-4 hover:underline"><TicketPercent className="h-4 w-4" />{t("hero.trustOffers")}</Link>
            </div>
          </div>
        </div>
      </section>

      {/* OVERLAPPING SEARCH BOX (Half on Banner, Half on Page Background) */}
      <div
        id="homepage-vehicle-search"
        className="relative z-20 mx-auto -mt-9 mb-8 w-[calc(100%-2rem)] max-w-5xl scroll-mt-28 sm:-mt-10 sm:w-[90%]"
      >
        <div data-tour="search" className="rounded-2xl border border-ui-border bg-surface-card/95 p-3 text-left shadow-lg backdrop-blur-2xl md:p-4">
          {/* Type Selector Tabs + tour replay */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex w-full max-w-[260px] gap-1.5 rounded-xl bg-surface-subtle p-1 shadow-inner dark:bg-surface-elevated">
              <button
                type="button"
                onClick={() => setSearchTab("car")}
                className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                  searchTab === "car"
                    ? "ui-primary"
                    : "text-text-muted hover:text-text-primary dark:hover:text-white"
                }`}
              >
                <Car className="w-4 h-4" /> {t("common:car")}
              </button>
              <button
                type="button"
                onClick={() => setSearchTab("motorbike")}
                className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                  searchTab === "motorbike"
                    ? "ui-primary"
                    : "text-text-muted hover:text-text-primary dark:hover:text-white"
                }`}
              >
                <Bike className="w-4 h-4" /> {t("common:motorbike")}
              </button>
            </div>
            <button
              type="button"
              onClick={startBookingTour}
              aria-label={t("tour:replayAria")}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-900/30"
            >
              <PlayCircle className="h-4 w-4" /> {t("tour:replay")}
            </button>
          </div>

          {/* Inputs Grid (Explicit single-row horizontal distribution on Desktop) */}
          <form
            className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-[1.35fr_1.25fr_1.25fr_150px]"
            onSubmit={(event) => {
              event.preventDefault();
              handleSearch();
            }}
          >
            {/* Location Selects */}
            <div className="grid min-w-0 gap-1.5 group">
              <label htmlFor="homepage-search-location" className="flex items-center gap-1.5 text-caption font-medium text-[color:var(--color-action)] dark:text-brand-300">
                <MapPin className="h-3.5 w-3.5" />
                {t("search.locationLabel")}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  id="homepage-search-location"
                  value={searchProvince}
                  onChange={(event) => {
                    setSearchProvince(event.target.value);
                    setSearchDistrict("");
                    setSearchError("");
                  }}
                  className="min-h-11 w-full cursor-pointer truncate rounded-xl border border-ui-border/80 bg-surface-base/90 px-3 text-sm font-medium leading-normal text-text-secondary outline-none transition-all hover:bg-surface-subtle focus:bg-surface-card focus:ring-2 focus:ring-brand-400 dark:border-ui-border dark:bg-surface-elevated/90 dark:text-white dark:hover:bg-surface-elevated/80 dark:focus:bg-surface-elevated"
                >
                  <option value="">{t("search.provincePlaceholder")}</option>
                  {provinceOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={t("search.wardAriaLabel")}
                  value={searchDistrict}
                  onChange={(event) => {
                    setSearchDistrict(event.target.value);
                    setSearchError("");
                  }}
                  disabled={!searchProvince}
                  className="min-h-11 w-full cursor-pointer truncate rounded-xl border border-ui-border/80 bg-surface-base/90 px-3 text-sm font-medium leading-normal text-text-secondary outline-none transition-all hover:bg-surface-subtle focus:bg-surface-card focus:ring-2 focus:ring-brand-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-ui-border dark:bg-surface-elevated/90 dark:text-white dark:hover:bg-surface-elevated/80 dark:focus:bg-surface-elevated"
                >
                  <option value="">{t("search.wardPlaceholder")}</option>
                  {searchProvince &&
                    wardOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {/* Start Date */}
            <div data-tour="dates" className="relative grid min-w-0 gap-1.5 group">
              <label htmlFor="homepage-search-start" className="block text-caption font-medium text-[color:var(--color-action)] dark:text-brand-300">
                {t("search.startLabel")}
              </label>
              <Calendar className="pointer-events-none absolute left-3.5 bottom-3.5 z-10 h-4 w-4 text-text-muted transition-colors group-focus-within:text-brand-500" />
              <input
                id="homepage-search-start"
                type="datetime-local"
                value={searchStartDate}
                onChange={(event) => {
                  setSearchStartDate(event.target.value);
                  setSearchError("");
                }}
                className="min-h-11 w-full cursor-pointer rounded-xl border border-ui-border/80 bg-surface-base/90 py-2 pl-10 pr-3 text-xs font-medium leading-normal text-text-secondary outline-none transition-all hover:bg-surface-subtle focus:bg-surface-card focus:ring-2 focus:ring-brand-400 dark:border-ui-border dark:bg-surface-elevated/90 dark:text-white dark:hover:bg-surface-elevated/80 dark:focus:bg-surface-elevated sm:text-sm"
              />
            </div>

            {/* End Date */}
            <div data-tour="dates" className="relative grid min-w-0 gap-1.5 group">
              <label htmlFor="homepage-search-end" className="block text-caption font-medium text-[color:var(--color-action)] dark:text-brand-300">
                {t("search.endLabel")}
              </label>
              <Calendar className="pointer-events-none absolute left-3.5 bottom-3.5 z-10 h-4 w-4 text-text-muted transition-colors group-focus-within:text-brand-500" />
              <input
                id="homepage-search-end"
                type="datetime-local"
                min={searchStartDate || undefined}
                value={searchEndDate}
                onChange={(event) => {
                  setSearchEndDate(event.target.value);
                  setSearchError("");
                }}
                className="min-h-11 w-full cursor-pointer rounded-xl border border-ui-border/80 bg-surface-base/90 py-2 pl-10 pr-3 text-xs font-medium leading-normal text-text-secondary outline-none transition-all hover:bg-surface-subtle focus:bg-surface-card focus:ring-2 focus:ring-brand-400 dark:border-ui-border dark:bg-surface-elevated/90 dark:text-white dark:hover:bg-surface-elevated/80 dark:focus:bg-surface-elevated sm:text-sm"
              />
            </div>

            {/* Submit Button */}
            <div className="flex items-end">
              <button
                type="submit"
                className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold tracking-wide transition-all hover:scale-[1.01] active:scale-95 ui-primary"
              >
                <Search className="h-4 w-4" /> {t("search.submit")}
              </button>
            </div>
            {searchError && (
              <p className="sm:col-span-2 lg:col-span-4 -mt-1 text-sm font-medium text-rose-600" role="alert">
                {searchError}
              </p>
            )}
          </form>
        </div>
      </div>

      {/* 2. PROMOTIONS CAROUSEL — chỉ hiện khi có banner thật từ API, không fallback ảnh tĩnh */}
      {(promoLoading || promoSlides.length > 0) && (
      <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="text-center sm:text-left">
            <span className="text-caption font-bold uppercase tracking-[0.18em] text-brand-500 dark:text-brand-400">
              {t("promos.eyebrow")}
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-text-primary dark:text-white">
              {t("promos.title")}
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-text-muted dark:text-text-muted max-w-md font-normal">
              {t("promos.subtitle")}
            </p>
          </div>
          <Link
            to="/customer/voucher-hunt"
            className="inline-flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-600 transition hover:text-brand-500 dark:text-brand-400 sm:justify-end"
          >
            <TicketPercent className="h-4 w-4" />
            {t("promos.viewAll")}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {promoLoading && promoSlides.length === 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label={t("promos.loadingAriaLabel")}>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className={`aspect-[16/9] animate-pulse rounded-2xl bg-surface-subtle dark:bg-surface-elevated ${
                  i === 0 ? "" : i === 1 ? "hidden sm:block" : "hidden lg:block"
                }`}
              />
            ))}
          </div>
        ) : (
          <PromotionCarousel slides={promoSlides} intervalMs={5000} />
        )}
      </section>
      )}

      {/* 3. DESTINATIONS */}
      <section className="border-y border-ui-border/70 bg-surface-card py-20 dark:border-ui-border/80 dark:bg-surface-subtle">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="mb-10 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
            <div className="max-w-xl">
              <span className="text-caption font-bold uppercase tracking-[0.18em] text-brand-500 dark:text-brand-400">
                {t("destinations.eyebrow")}
              </span>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-text-primary dark:text-white sm:text-4xl">
                {t("destinations.title")}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-text-secondary dark:text-text-muted">
                {t("destinations.subtitle")}
              </p>
            </div>
            <Link
              to="/vehicle"
              className="inline-flex items-center gap-2 text-sm font-bold text-brand-600 transition hover:text-brand-500 dark:text-brand-400"
            >
              {t("destinations.viewAll")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {destinations.map((dest) => (
            <Link
              key={dest.name}
              to={`/vehicle?keyword=${encodeURIComponent(dest.name)}`}
              className="group relative aspect-[16/10] min-w-0 overflow-hidden rounded-xl border border-ui-border bg-slate-950 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-brand-300 hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500 motion-reduce:transform-none"
            >
              <img
                src={dest.image}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transform-none"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-6">
                <div className="min-w-0">
                  <span className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-purple-200">
                    <MapPin className="h-3.5 w-3.5" />
                    {t("destinations.lovedBadge")}
                  </span>
                  <h3 className="text-2xl font-bold tracking-tight text-white">{t(dest.nameKey)}</h3>
                  <p className="mt-1 max-w-sm text-sm leading-relaxed text-slate-100">{t(dest.descriptionKey)}</p>
                </div>
                <span aria-hidden="true" className="mb-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white transition-colors group-hover:border-brand-500 group-hover:bg-brand-600 group-focus-visible:border-brand-500 group-focus-visible:bg-brand-600">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </div>
            </Link>
          ))}
          </div>
        </div>
      </section>

      {/* 5. FEATURES */}
      <section className="relative overflow-hidden bg-violet-50 py-20 transition-colors dark:bg-surface-subtle sm:py-24">
        <div className="absolute inset-x-0 top-0 h-px bg-brand-200 dark:bg-brand-900" />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-2xl text-center sm:mb-16">
            <span className="text-caption font-bold tracking-widest text-brand-500 dark:text-brand-400 uppercase block mb-1">
              {t("features.eyebrow")}
            </span>
            <h2 className="text-3xl font-bold tracking-tight text-text-primary dark:text-white sm:text-4xl">
              {t("features.title")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary dark:text-text-secondary sm:text-base">
              {t("features.subtitle")}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((item) => (
              <article key={item.titleKey} className="group flex min-w-0 flex-col items-center text-center">
                <div className="relative aspect-square w-full max-w-[220px] sm:max-w-[235px]">
                  <img
                    src={item.image}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-contain drop-shadow-[0_22px_18px_rgba(91,33,182,0.18)] transition duration-500 group-hover:-translate-y-1 motion-reduce:transform-none"
                  />
                </div>
                <div className="max-w-[300px] px-2 pt-5">
                  <h3 className="text-lg font-bold tracking-tight text-text-primary transition-colors group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-300">
                    {t(item.titleKey)}
                  </h3>
                  <p className="mt-2 max-w-sm text-sm leading-6 text-text-secondary dark:text-text-secondary">
                    {t(item.textKey)}
                  </p>
                  <div aria-hidden="true" className="mx-auto mt-4 h-0.5 w-11 bg-brand-500 transition-all duration-300 group-hover:w-20" />
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 6. SERVICES (Self-Drive vs Chauffeur) */}
      <section className="py-16 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary dark:text-white">
            {t("services.title")}
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-text-muted dark:text-text-muted max-w-md mx-auto">
            {t("services.subtitle")}
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Service 1: Tự lái */}
          <div className="relative rounded-3xl overflow-hidden h-72 sm:h-80 md:h-96 group shadow-md border border-ui-border/50 dark:border-ui-border">
            <img
              src={heroCoastalSuv}
              alt={t("services.selfDrive.alt")}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/55 to-transparent flex flex-col justify-end p-8 text-white">
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight mb-2 text-purple-100 drop-shadow-sm">
                {t("services.selfDrive.title")}
              </h3>
              <p className="text-xs sm:text-sm text-white max-w-sm font-medium leading-relaxed mb-6 drop-shadow-sm">
                {t("services.selfDrive.description")}
              </p>
              <div>
                <Link
                  to="/vehicle?type=car"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-xs tracking-wider uppercase transition-all ui-primary"
                >
                  {t("services.selfDrive.cta")}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>

          {/* Service 2: Có Tài xế */}
          <div className="relative rounded-3xl overflow-hidden h-72 sm:h-80 md:h-96 group shadow-md border border-ui-border/50 dark:border-ui-border">
            <img
              src={heroAirportTransfer}
              alt={t("services.withDriver.alt")}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/55 to-transparent flex flex-col justify-end p-8 text-white">
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight mb-2 text-purple-100 drop-shadow-sm">
                {t("services.withDriver.title")}
              </h3>
              <p className="text-xs sm:text-sm text-white max-w-sm font-medium leading-relaxed mb-6 drop-shadow-sm">
                {t("services.withDriver.description")}
              </p>
              <div>
                <Link
                  to="/vehicle?type=car"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-surface-card text-text-primary hover:bg-surface-subtle font-bold text-xs tracking-wider uppercase shadow-lg transition-all"
                >
                  {t("services.withDriver.cta")}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. HOW IT WORKS */}
      <section className="border-y border-ui-border/80 bg-app-violet-50 py-20 transition-colors dark:border-ui-border dark:bg-surface-subtle sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-2xl text-center sm:mb-14">
            <span className="text-caption font-bold tracking-widest text-brand-500 dark:text-brand-400 uppercase block mb-1">
              {t("howItWorks.eyebrow")}
            </span>
            <h2 className="text-3xl font-bold tracking-tight text-text-primary dark:text-white sm:text-4xl">
              {t("howItWorks.title")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary dark:text-text-secondary sm:text-base">
              {t("howItWorks.subtitle")}
            </p>
          </div>

          <div className="overflow-hidden rounded-lg border border-ui-border bg-surface-card shadow-[0_22px_40px_-34px_rgba(76,29,149,0.45)] dark:border-ui-border dark:bg-surface-subtle">
            <div className="grid grid-cols-1 divide-y divide-ui-border dark:divide-ui-border sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              {steps.map((s) => {
                const IconComponent = s.icon;

                return (
                  <article key={s.step} className="group relative min-h-[218px] overflow-hidden p-7 sm:p-8">
                    <div className="relative z-10 mb-7 flex items-center justify-between">
                      <span className="text-4xl font-bold leading-none tracking-[-0.05em] tabular-nums text-brand-500 dark:text-brand-300 sm:text-5xl">
                        {s.step}
                      </span>
                      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-brand-100 bg-brand-50 text-brand-600 dark:border-brand-900/60 dark:bg-brand-950/30 dark:text-brand-300">
                        <IconComponent className="h-5 w-5 stroke-[2]" />
                      </div>
                    </div>
                    <h3 className="relative z-10 text-lg font-bold tracking-tight text-text-primary dark:text-white">
                      {t(s.titleKey)}
                    </h3>
                    <p className="relative z-10 mt-2 text-sm leading-6 text-text-secondary dark:text-text-secondary">
                      {t(s.descKey)}
                    </p>
                    <div className="absolute bottom-0 left-0 h-1 w-0 bg-brand-500 transition-all duration-300 group-hover:w-full" />
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 8. FEATURED VEHICLES */}
      <section className="py-16 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary dark:text-white">
              {t("featuredVehicles.title")}
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-text-muted dark:text-text-muted">
              {t("featuredVehicles.subtitle")}
            </p>
          </div>
          <Link
            to="/vehicle"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-500 hover:text-brand-600 dark:text-brand-400 transition-colors group"
          >
            {t("featuredVehicles.viewAll")}
            <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {loadingVehicles ? (
            <div className="col-span-full flex justify-center py-16">
              <div className="h-8 w-8 rounded-full border-4 border-brand-500 border-t-transparent animate-spin" />
            </div>
          ) : vehicles.length === 0 ? (
            <div className="col-span-full"><EmptyState title={vehicleError ? t("featuredVehicles.errorTitle") : t("featuredVehicles.emptyTitle")} description={vehicleError ? t("featuredVehicles.errorDescription") : t("featuredVehicles.emptyDescription")} action={<Link to="/vehicle" className="ui-primary inline-flex min-h-11 items-center px-5">{t("featuredVehicles.emptyAction")}</Link>} /></div>
          ) : (
            vehicles.map(vehicle => <VehicleCard key={vehicle.id} vehicle={vehicle} onOpen={() => navigate(`/vehicle/${vehicle.id}`)} onBook={() => navigate(`/vehicle/${vehicle.id}`)} bookLabel={t("common:viewVehicle")} />)
          )}
        </div>
      </section>

      {/* 9. DUAL CTA BANNERS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid gap-5 lg:grid-cols-2">
          <article className="overflow-hidden rounded-lg border border-brand-100 bg-app-violet-175 shadow-[0_20px_45px_-32px_rgba(109,40,217,0.38)] dark:border-brand-900/60 dark:bg-surface-card">
            <div className="grid min-h-[300px] sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
              <div className="flex flex-col justify-center px-7 py-8 sm:px-6 sm:py-10">
                <span className="text-caption font-bold uppercase tracking-widest text-brand-700 dark:text-brand-300">
                  {t("dualCta.renter.eyebrow")}
                </span>
                <h3 className="mt-3 text-2xl font-bold tracking-tight text-text-primary dark:text-white sm:text-3xl">
                  {t("dualCta.renter.title")}
                </h3>
                <p className="mt-3 text-sm leading-6 text-text-secondary dark:text-text-secondary">
                  {t("dualCta.renter.description")}
                </p>
                <Link
                  to="/how-it-works"
                  className="ui-primary mt-7 inline-flex w-fit items-center gap-2 rounded-lg px-5 py-3 text-xs font-semibold uppercase tracking-wider transition"
                >
                  {t("dualCta.renter.cta")}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="relative flex min-h-56 items-center justify-center overflow-hidden border-t border-brand-100 bg-brand-50 p-4 sm:min-h-0 sm:border-l sm:border-t-0 dark:border-brand-900/60 dark:bg-brand-950/30">
                <img
                  src={featureBooking}
                  alt={t("dualCta.renter.imageAlt")}
                  loading="lazy"
                  decoding="async"
                  className="aspect-square w-full max-w-[280px] object-contain"
                />
              </div>
            </div>
          </article>

          <article className="overflow-hidden rounded-lg border border-fuchsia-100 bg-app-violet-150 shadow-[0_20px_45px_-32px_rgba(192,38,211,0.34)] dark:border-fuchsia-900/50 dark:bg-surface-card">
            <div className="grid min-h-[300px] sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
              <div className="flex flex-col justify-center px-7 py-8 sm:px-6 sm:py-10">
                <span className="text-caption font-bold uppercase tracking-widest text-fuchsia-700 dark:text-fuchsia-300">
                  {t("dualCta.owner.eyebrow")}
                </span>
                <h3 className="mt-3 text-2xl font-bold tracking-tight text-text-primary dark:text-white sm:text-3xl">
                  {t("dualCta.owner.title")}
                </h3>
                <p className="mt-3 text-sm leading-6 text-text-secondary dark:text-text-secondary">
                  {t("dualCta.owner.description")}
                </p>
                <Link
                  to="/how-it-works"
                  className="mt-7 inline-flex w-fit items-center gap-2 rounded-lg border border-brand-200 bg-surface-card px-5 py-3 text-xs font-bold uppercase tracking-wider text-brand-800 shadow-sm transition hover:border-brand-300 hover:bg-brand-50 dark:border-brand-800 dark:bg-brand-950/40 dark:text-brand-200 dark:hover:bg-brand-950/70"
                >
                  {t("dualCta.owner.cta")}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="relative flex min-h-56 items-center justify-center overflow-hidden border-t border-fuchsia-100 bg-fuchsia-50 p-4 sm:min-h-0 sm:border-l sm:border-t-0 dark:border-fuchsia-900/50 dark:bg-fuchsia-950/20">
                <img
                  src={featureVehicleVariety}
                  alt={t("dualCta.owner.imageAlt")}
                  loading="lazy"
                  decoding="async"
                  className="aspect-square w-full max-w-[280px] object-contain"
                />
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* 10. APP DOWNLOAD BANNER */}
      <section className="mx-auto mb-14 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-lg border border-brand-100 bg-app-violet-125 shadow-[0_24px_54px_-36px_rgba(109,40,217,0.46)] dark:border-brand-900/60 dark:bg-surface-card">
          <div className="grid items-center gap-10 px-7 py-10 sm:px-10 lg:grid-cols-[1.15fr_0.85fr] lg:px-14 lg:py-12">
            <div className="max-w-xl text-center lg:text-left">
              <span className="text-caption font-bold uppercase tracking-widest text-brand-700 dark:text-brand-300">
                {t("appBanner.eyebrow")}
              </span>
              <h3 className="mt-3 text-3xl font-bold tracking-tight text-text-primary dark:text-white sm:text-4xl">
                {t("appBanner.title")}
              </h3>
              <p className="mt-4 text-sm leading-6 text-text-secondary dark:text-text-secondary sm:text-base">
                {t("appBanner.description")}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs font-bold text-text-secondary dark:text-text-secondary lg:justify-start">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  {t("appBanner.checkManage")}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  {t("appBanner.checkChat")}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  {t("appBanner.checkNotify")}
                </span>
              </div>
              <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
                <button
                  type="button"
                  onClick={() => alert(t("appBanner.appStoreAlert"))}
                  className="flex items-center gap-3 rounded-lg border border-brand-200 bg-surface-card px-4 py-3 text-left text-text-primary shadow-sm transition hover:border-brand-300 hover:bg-brand-50 dark:border-ui-border-strong dark:bg-surface-elevated dark:text-white dark:hover:border-brand-700 dark:hover:bg-app-dark-hover"
                >
                  <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor" className="h-7 w-7 shrink-0 text-text-primary dark:text-white">
                    <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.45 7.59 8.99 7.31c1.35.07 2.29.77 3.08.83 1.18-.24 2.31-.96 3.57-.87 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.48 4.09ZM12.03 7.25c-.15-2.23 1.66-4.06 3.74-4.24.29 2.58-2.34 4.5-3.74 4.24Z" />
                  </svg>
                  <span>
                    <span className="block text-caption font-bold uppercase tracking-widest text-text-muted dark:text-text-muted">{t("appBanner.downloadOn")}</span>
                    <span className="block text-sm font-bold">App Store</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => alert(t("appBanner.googlePlayAlert"))}
                  className="flex items-center gap-3 rounded-lg border border-brand-200 bg-surface-card px-4 py-3 text-left text-text-primary shadow-sm transition hover:border-brand-300 hover:bg-brand-50 dark:border-ui-border-strong dark:bg-surface-elevated dark:text-white dark:hover:border-brand-700 dark:hover:bg-app-dark-hover"
                >
                  <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="h-7 w-7 shrink-0">
                    <path fill="#4285F4" d="M3 2 13 12 3 22Z" />
                    <path fill="#34A853" d="M3 2 17 9.6 13 12Z" />
                    <path fill="#FBBC04" d="m17 9.6 4.4 2.4-4.4 2.4L13 12Z" />
                    <path fill="#EA4335" d="M3 22 13 12l4 2.4Z" />
                  </svg>
                  <span>
                    <span className="block text-caption font-bold uppercase tracking-widest text-text-muted dark:text-text-muted">{t("appBanner.downloadOn")}</span>
                    <span className="block text-sm font-bold">Google Play</span>
                  </span>
                </button>
              </div>
            </div>

            <div className="flex justify-center lg:justify-end">
              <div className="w-[220px] overflow-hidden rounded-[28px] border-[7px] border-brand-200 bg-surface-card shadow-[0_24px_50px_-24px_rgba(109,40,217,0.55)] dark:border-brand-800 dark:bg-surface-elevated sm:w-[240px]">
                <div className="mx-auto h-5 w-24 rounded-b-xl bg-brand-200 dark:bg-brand-800" />
                <img
                  src={featureDigitalPaperwork}
                  alt={t("appBanner.imageAlt")}
                  loading="lazy"
                  decoding="async"
                  className="aspect-square w-full object-cover"
                />
                <div className="flex items-center justify-between border-t border-brand-100 px-4 py-3 text-caption font-bold text-text-muted dark:border-brand-900/60 dark:text-text-muted">
                  <span className="text-text-secondary dark:text-text-secondary">MoveVN</span>
                  <span className="text-brand-700 dark:text-brand-300">{t("appBanner.readyLabel")}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 11. BLOG */}
      <section className="border-t border-ui-border/70 bg-surface-base py-16 dark:border-ui-border/80 dark:bg-surface-base">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-9 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <span className="mb-2 block text-caption font-bold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-400">
                {t("blog.eyebrow")}
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-text-primary dark:text-white sm:text-3xl">
                {t("blog.title")}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary dark:text-text-secondary">
                {t("blog.subtitle")}
              </p>
            </div>
            <Link
              to="/blog"
              className="inline-flex items-center gap-2 text-sm font-bold text-brand-700 transition hover:text-brand-800 dark:text-brand-300"
            >
              {t("blog.viewAll")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {blogPosts.map((post) => (
              <Link
                key={post.slug}
                to={`/blog/${post.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-lg border border-ui-border bg-surface-card shadow-sm transition duration-300 hover:-translate-y-1 hover:border-brand-300 hover:shadow-lg dark:border-ui-border dark:bg-surface-elevated dark:hover:border-brand-700"
              >
                <div className="aspect-[16/10] overflow-hidden bg-surface-subtle dark:bg-surface-elevated">
                  <img
                    src={post.heroImage}
                    alt={post.heroAlt}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-3 text-caption font-bold">
                    <span className="uppercase tracking-[0.12em] text-brand-700 dark:text-brand-300">
                      {post.category}
                    </span>
                    <span className="text-text-muted dark:text-text-muted">
                      {post.publishedAt}
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold leading-snug text-text-primary transition-colors group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-300">
                    {post.title}
                  </h3>
                  <p className="mt-3 line-clamp-2 text-sm leading-6 text-text-secondary dark:text-text-secondary">
                    {post.excerpt}
                  </p>
                  <span className="mt-auto inline-flex items-center gap-2 pt-5 text-sm font-bold text-brand-700 dark:text-brand-300">
                    {t("blog.readMore")}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

    </div>
  );
}
