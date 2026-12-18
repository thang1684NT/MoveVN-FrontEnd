import AvailabilityAlertForm from "@/features/availabilityAlerts/AvailabilityAlertForm";
import { isWholeDayUnavailable, isPickupUnavailable, rentalAvailabilityError, rentalTimestamp, type RentalAvailabilityMessages } from "@/features/vehicles/rentalAvailability";
import { ArrowLeft, Car, Bike, AlertCircle, MapPin, Gauge, BadgeInfo, Image as ImageIcon, CheckCircle, Phone, CalendarCheck, Star, CalendarDays, ChevronLeft, ChevronRight, User, Clock, ExternalLink, TicketPercent, Tag, X, Wallet, PenLine, CreditCard, DollarSign, Settings, Info } from "lucide-react";
import { useEffect, useState, useMemo, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams, useSearchParams, useLocation, Link } from "react-router-dom";
import { createPricingQuote, getPublicVehicleById, getPublicVehicleImages, getVehicleAvailability } from "@/features/vehicles/services/publicVehicleService";
import type { PricingQuoteResponse } from "@/features/vehicles/types";
import type { VehicleResponse, VehicleImageResponse, BusyPeriod } from "@/features/vehicles/types";
import { calcPricePreview } from "@/features/booking/bookingPricing";
import { showToast } from "@/components/common/toastStore";
import { Skeleton } from "@/components/common/Skeleton";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import type { ImagePreviewItem } from "@/components/common/ImagePreviewModal";
import Button from "@/components/common/Button";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import ReportViolationButton from "@/features/violations/ReportViolationButton";
import { getVehicleReviews, replyReview } from "@/features/review/reviewService";
import type { ReviewResponse } from "@/features/review/reviewService";
import ReviewCard from "@/features/review/components/ReviewCard";
import VehicleLocationMap from "@/features/locations/components/VehicleLocationMap";
import AddressAutocomplete from "@/features/locations/components/AddressAutocomplete";
import { createBooking } from "@/features/booking/bookingService";
import { getDeliveryConfig } from "@/features/systemConfig/configService";
import { calcDeliveryPreview, effectiveDeliveryConfig, type DeliveryCoords } from "@/features/locations/utils/delivery";
import { getEligibleVouchersForBooking } from "@/features/voucherClaims/services/voucherClaimService";
import { validatePromotion } from "@/features/promotions/services/promotionService";
import type { EligibleVoucherForBooking } from "@/features/voucherClaims/types";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { calculateRentalDays } from "@/features/vehicles/rentalPeriod";
import VehicleSurchargeSummary from "@/features/vehicles/components/VehicleSurchargeSummary";
import { formatTransmission } from "@/features/vehicles/transmission";
import { formatFuelType } from "@/features/vehicles/fuel";
import VehicleVariantFacts from "@/features/vehicles/components/VehicleVariantFacts";

const MONTHS_VI = ["Thg 1", "Thg 2", "Thg 3", "Thg 4", "Thg 5", "Thg 6", "Thg 7", "Thg 8", "Thg 9", "Thg 10", "Thg 11", "Thg 12"];
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS_VI = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const DAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatShort(date: Date, locale: string): string {
  return date.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatDisplay(date: Date, locale: string): string {
  return date.toLocaleDateString(locale, {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
}

function parseRentalDateTimeParam(value: string) {
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    return { date: new Date(Number(year), Number(month) - 1, Number(day)), hour: null as string | null };
  }

  const parsed = new Date(rentalTimestamp(value) + 7 * 3600000);
  if (Number.isNaN(parsed.getTime())) return null;
  return {
    date: new Date(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()),
    hour: `${String(parsed.getUTCHours()).padStart(2, "0")}:${String(parsed.getUTCMinutes()).padStart(2, "0")}`,
  };
}

function formatCurrencyVND(n: number, locale: string, symbol: string) {
  return new Intl.NumberFormat(locale).format(n) + symbol;
}

type SelectionState = { start: Date | null; end: Date | null };

function AvailabilityCalendar({ busyPeriods, month, year, onPrev, onNext, selection, onSelect }: {
  busyPeriods: BusyPeriod[]; month: number; year: number;
  onPrev: () => void; onNext: () => void;
  selection: SelectionState;
  onSelect: (date: Date) => void;
}) {
  const { t, i18n } = useTranslation("vehicleDetail");
  const months = i18n.resolvedLanguage === "en" ? MONTHS_EN : MONTHS_VI;
  const weekDays = i18n.resolvedLanguage === "en" ? DAYS_EN : DAYS_VI;
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();
  const todayNorm = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  const busySet = useMemo(() => new Set(Array.from({ length: daysInMonth }, (_, i) => formatDate(new Date(year, month, i + 1)))
    .filter(day => isWholeDayUnavailable(day, busyPeriods))), [busyPeriods, month, year, daysInMonth]);

  const days: React.ReactNode[] = [];
  for (let i = 0; i < firstDay; i++) days.push(<div key={`e-${i}`} />);

  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d);
    const dateStr = formatDate(date);
    const isPast = date.getTime() < todayNorm.getTime();
    const isToday = date.getTime() === todayNorm.getTime();
    const choosingPickup = !selection.start || selection.end != null || date < selection.start;
    const isBusy = busySet.has(dateStr) || (choosingPickup && isToday &&
      Array.from({ length: 24 }, (_, h) => h).every(h =>
        isPickupUnavailable(`${dateStr}T${String(h).padStart(2, "0")}:00`, busyPeriods)));
    const isStart = selection.start && dateStr === formatDate(selection.start);
    const isEnd = selection.end && dateStr === formatDate(selection.end);
    const inRange = (() => {
      if (!selection.start || !selection.end) return false;
      const s = formatDate(selection.start);
      const e = formatDate(selection.end);
      return dateStr > s && dateStr < e;
    })();

    const selectable = !isPast && !isBusy;

    let cls = "relative flex h-9 w-full min-w-0 max-w-9 items-center justify-center text-xs transition-colors ";
    if (isStart) cls += "bg-brand-600 text-white font-bold rounded-l-full ";
    else if (isEnd) cls += "bg-brand-600 text-white font-bold rounded-r-full ";
    else if (inRange) cls += "bg-brand-100 text-brand-800 ";
    else if (isToday) cls += "font-bold ";
    else if (isPast) cls += "text-slate-200 cursor-not-allowed ";
    else if (isBusy) cls += "text-red-400 cursor-not-allowed ";
    else cls += "text-text-secondary dark:text-text-secondary hover:bg-brand-50 dark:bg-brand-900/30 hover:text-brand-700 dark:text-brand-400 cursor-pointer ";

    if ((isStart || isEnd) && dateStr === formatDate(new Date())) cls += "ring-2 ring-white ";

    days.push(
      <div key={d} className="flex min-w-0 justify-center">
        {selectable ? (
          <button type="button" onClick={() => onSelect(date)} className={cls}>
            {isStart && selection.start && selection.end && (
              <span className="absolute inset-y-0 left-1/2 w-1/2 bg-brand-600 -z-10" />
            )}
            {isEnd && selection.start && selection.end && (
              <span className="absolute inset-y-0 right-1/2 w-1/2 bg-brand-600 -z-10" />
            )}
            {d}
          </button>
        ) : (
          <span className={cls}>
            {d}
            {isBusy && !isPast && <span className="absolute -top-0.5 right-0.5 text-caption text-red-400">●</span>}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-ui-border bg-surface-card dark:border-ui-border dark:bg-surface-elevated p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[color:var(--color-action)] dark:text-brand-300">
          <CalendarDays className="mr-1.5 inline h-4 w-4" />
          {t("calendar.title")}
        </h2>
      </div>
      <div className="flex items-center justify-between mb-3">
        <button type="button" onClick={onPrev} className="rounded p-1 text-text-muted dark:text-text-muted hover:bg-surface-subtle dark:bg-surface-elevated"><ChevronLeft className="h-4 w-4" /></button>
        <span className="text-sm font-medium text-text-secondary dark:text-text-secondary">{months[month]} {year}</span>
        <button type="button" onClick={onNext} className="rounded p-1 text-text-muted dark:text-text-muted hover:bg-surface-subtle dark:bg-surface-elevated"><ChevronRight className="h-4 w-4" /></button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {weekDays.map((d) => <div key={d} className="text-xs font-medium text-text-muted dark:text-text-muted py-1">{d}</div>)}
        {days}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ui-border pt-3 text-xs leading-5 text-text-secondary">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-brand-600" />{t("calendar.selectedDay")}</span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full border border-brand-200 bg-brand-100 dark:border-brand-700 dark:bg-brand-900/40" />{t("calendar.inRange")}</span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full border border-red-200 bg-red-100 dark:border-red-700 dark:bg-red-900/40" />{t("calendar.busy")}</span>
      </div>
    </div>
  );
}

function VehicleDetailSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-app-page-start via-white to-app-page-end pb-16 text-text-primary dark:text-white transition-colors duration-300 dark:from-app-dark-start dark:via-black dark:to-app-dark-end dark:text-white">
      <div className="mx-auto max-w-6xl space-y-6 px-4 pt-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-9 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-6 w-64" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-6">
            <Skeleton className="aspect-[16/9] w-full rounded-xl" />
            <div className="rounded-xl border border-ui-border bg-surface-card dark:border-ui-border dark:bg-surface-elevated p-5">
              <Skeleton className="mb-4 h-5 w-28" />
              <div className="grid grid-cols-2 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="space-y-2">
                    <Skeleton className="h-3 w-16" />
                    <Skeleton className="h-4 w-32" />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="space-y-6">
            <Skeleton className="h-40 rounded-xl" />
            <Skeleton className="h-72 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VehicleDetailPage() {
  const { t, i18n } = useTranslation("vehicleDetail");
  const locale = i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN";
  const currencySymbol = t("common:currencySymbol");
  const money = useCallback((value: number) => formatCurrencyVND(value, locale, currencySymbol), [locale, currencySymbol]);
  const availabilityMessages = useMemo<RentalAvailabilityMessages>(() => ({
    endBeforeStart: t("booking.errors.endBeforeStart"),
    pickupInFuture: t("common:rentalPicker.pickupInFuture"),
    turnaround: t("common:rentalPicker.turnaround"),
  }), [t]);
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const vehicleListQuery = searchParams.toString();
  const vehicleListTarget = `/vehicle${vehicleListQuery ? `?${vehicleListQuery}` : ""}`;
  const token = useAuthStore((state) => state.token);
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const [vehicle, setVehicle] = useState<VehicleResponse | null>(null);
  const [vehicleLoadError, setVehicleLoadError] = useState<string | null>(null);
  const [vehicleImages, setVehicleImages] = useState<VehicleImageResponse[]>([]);
  const [imagesLoading, setImagesLoading] = useState(true);
  const [previewImages, setPreviewImages] = useState<ImagePreviewItem[]>([]);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [reviews, setReviews] = useState<ReviewResponse[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewLimit, setReviewLimit] = useState(5);
  const [busyPeriods, setBusyPeriods] = useState<BusyPeriod[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilityError, setAvailabilityError] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date().getMonth());
  const [calendarYear, setCalendarYear] = useState(() => new Date().getFullYear());
  const [selection, setSelection] = useState<SelectionState>({ start: null, end: null });

  const [pickupAddress, setPickupAddress] = useState("");
  const [returnAddress, setReturnAddress] = useState("");
  const [pickupCoords, setPickupCoords] = useState<DeliveryCoords | null>(null);
  const [returnCoords, setReturnCoords] = useState<DeliveryCoords | null>(null);
  const [deliveryConfig, setDeliveryConfig] = useState({ freeKm: 5, perKm: 10000, maxKm: 50 });
  const [customerNote, setCustomerNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [insurance, setInsurance] = useState(false);
  const [extraHelmet, setExtraHelmet] = useState(true);
  const [pickupHour, setPickupHour] = useState("08:00");
  const [returnHour, setReturnHour] = useState("08:00");
  const [pricingQuote, setPricingQuote] = useState<PricingQuoteResponse | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);

  const [promoCode, setPromoCode] = useState("");
  const [selectedVoucherClaimId, setSelectedVoucherClaimId] = useState<number | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoResult, setPromoResult] = useState<{ discountAmount: number; code: string; rentalAmount?: number } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);

  const [walletVouchers, setWalletVouchers] = useState<EligibleVoucherForBooking[]>([]);
  const [walletOpen, setWalletOpen] = useState(false);
  const [walletLoading, setWalletLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    setVehicleLoadError(null);
    getPublicVehicleById(Number(id))
      .then((data) => setVehicle(data))
      .catch(() => setVehicleLoadError(t("loadError")));
    setImagesLoading(true);
    getPublicVehicleImages(Number(id)).then(setVehicleImages).catch(() => {}).finally(() => setImagesLoading(false));
    setReviewsLoading(true);
    getVehicleReviews(Number(id)).then(setReviews).catch(() => {}).finally(() => setReviewsLoading(false));
    setAvailabilityLoading(true);
    setAvailabilityError(false);
    getVehicleAvailability(Number(id)).then((d) => { if (!d) throw new Error("Missing availability"); setBusyPeriods(d.busyPeriods); }).catch(() => setAvailabilityError(true)).finally(() => setAvailabilityLoading(false));
  }, [id, location.key, t]);

  async function handleReplyReview(reviewId: number, comment: string, version?: number) {
    const updated = await replyReview(reviewId, comment, version);
    setReviews((current) => current.map((review) => review.id === updated.id ? updated : review));
    showToast({ type: "success", title: t("reviews.replySavedTitle"), message: t("reviews.replySavedMessage") });
  }

  useEffect(() => {
    const sd = searchParams.get("startDate");
    const ed = searchParams.get("endDate");
    if (sd && ed) {
      const parsedStart = parseRentalDateTimeParam(sd);
      const parsedEnd = parseRentalDateTimeParam(ed);
      if (parsedStart && parsedEnd) {
        const startHour = parsedStart.hour ?? "08:00";
        const endHour = parsedEnd.hour ?? "08:00";
        const startDateTime = `${formatDate(parsedStart.date)}T${startHour}`;
        const endDateTime = `${formatDate(parsedEnd.date)}T${endHour}`;
        if (new Date(endDateTime) > new Date(startDateTime)) {
          setSelection({ start: parsedStart.date, end: parsedEnd.date });
          setPickupHour(startHour);
          setReturnHour(endHour);
          setCalendarMonth(parsedStart.date.getMonth());
          setCalendarYear(parsedStart.date.getFullYear());
        }
      }
    }
  }, [searchParams]);

  const handleSelectDate = useCallback((date: Date) => {
    const day = formatDate(date);
    const hours = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, "0") + ":00");
    if (!selection.start || selection.end || date < selection.start) {
      const available = [pickupHour, ...hours].find(hour => rentalTimestamp(day + "T" + hour) > Date.now()
        && !isPickupUnavailable(day + "T" + hour, busyPeriods));
      if (!available) { showToast({ type: "error", title: t("booking.errors.noPickupHourTitle"), message: availabilityMessages.turnaround }); return; }
      setPickupHour(available);
      setSelection({ start: date, end: null });
      return;
    }
    const start = formatDate(selection.start) + "T" + pickupHour;
    const available = [returnHour, ...hours].find(hour => !rentalAvailabilityError(start, day + "T" + hour, busyPeriods, availabilityMessages));
    if (!available) { showToast({ type: "error", title: t("booking.errors.noReturnHourTitle"), message: availabilityMessages.turnaround }); return; }
    setReturnHour(available);
    setSelection({ start: selection.start, end: date });
  }, [busyPeriods, selection, pickupHour, returnHour, t, availabilityMessages]);

  const startDateISO = useMemo(() => selection.start ? formatDate(selection.start) + "T" + pickupHour : "", [selection.start, pickupHour]);
  const endDateISO = useMemo(() => selection.end ? formatDate(selection.end) + "T" + returnHour : "", [selection.end, returnHour]);

  const totalDays = useMemo(() => {
    if (!startDateISO || !endDateISO) return 0;
    return calculateRentalDays(startDateISO, endDateISO);
  }, [startDateISO, endDateISO]);

  // A validated voucher is priced for a specific rental window (tier discount,
  // min order, percent value). When the window changes the old preview is no
  // longer valid, so drop it instead of showing a discount the server will not
  // apply on submit.
  useEffect(() => {
    setPromoResult(null);
    setPromoError(null);
  }, [startDateISO, endDateISO]);

  const dateError = availabilityError ? t("booking.errors.availabilityLoad") : rentalAvailabilityError(startDateISO, endDateISO, busyPeriods, availabilityMessages);

  useEffect(() => {
    if (!id || !startDateISO || !endDateISO || dateError) {
      setPricingQuote(null);
      return;
    }

    let cancelled = false;
    setQuoteLoading(true);
    const timer = window.setTimeout(() => {
      createPricingQuote(Number(id), startDateISO, endDateISO)
        .then((quote) => { if (!cancelled) setPricingQuote(quote); })
        .catch(() => { if (!cancelled) setPricingQuote(null); })
        .finally(() => { if (!cancelled) setQuoteLoading(false); });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [id, startDateISO, endDateISO, dateError]);

  useEffect(() => {
    void getDeliveryConfig().then(setDeliveryConfig).catch(() => {});
  }, []);

  const effectiveConfig = useMemo(() => effectiveDeliveryConfig(vehicle, deliveryConfig), [vehicle, deliveryConfig]);

  const deliveryPreview = useMemo(() => {
    return calcDeliveryPreview(vehicle?.latitude, vehicle?.longitude, pickupCoords, effectiveConfig);
  }, [vehicle, pickupCoords, effectiveConfig]);

  // Pricing must come from the same helper checkout uses, otherwise the detail
  // page drifts from the charged amount (e.g. the 4-day 5% tier disappeared
  // here because this page kept its own stale tier table).
  const pricePreview = useMemo(() => {
    if (!vehicle || totalDays <= 0) return null;
    const deliveryFee = deliveryPreview && !deliveryPreview.overMax ? deliveryPreview.fee : 0;
    return calcPricePreview(
      { ...vehicle, pricePerDay: vehicle.currentPricePerDay ?? vehicle.pricePerDay },
      totalDays,
      pricingQuote,
      promoResult?.discountAmount ?? 0,
      deliveryFee,
    );
  }, [vehicle, totalDays, promoResult, pricingQuote, deliveryPreview]);

  const handleValidatePromo = useCallback(async () => {
    if (!promoCode.trim() || !id || totalDays <= 0) return;
    setPromoLoading(true);
    setPromoError(null);
    setPromoResult(null);
    try {
      // Shared preview wrapper: the backend prices the order from the vehicle and
      // rental window, so no client-supplied amount is sent.
      const result = await validatePromotion(promoCode.trim(), Number(id), startDateISO, endDateISO);
      if (result.success) {
        setPromoResult({
          discountAmount: result.discountAmount,
          code: result.code,
          rentalAmount: result.rentalAmount,
        });
      } else {
        setPromoError(result.message || t("booking.errors.invalidPromo"));
      }
    } catch (err: any) {
      const msg = err?.response?.data?.errors?.[0] || err?.response?.data?.message || t("booking.errors.promoCheckFailed");
      setPromoError(msg);
    } finally {
      setPromoLoading(false);
    }
  }, [promoCode, id, totalDays, startDateISO, endDateISO, t]);

  const handleLoadWallet = useCallback(() => {
    setWalletOpen((open) => !open);
  }, []);

  useEffect(() => {
    if (!walletOpen) return;
    if (!id || !startDateISO || !endDateISO || totalDays <= 0) {
      setWalletVouchers([]);
      setWalletLoading(false);
      return;
    }

    let cancelled = false;
    setWalletLoading(true);
    setWalletVouchers([]);
    getEligibleVouchersForBooking(Number(id), startDateISO, endDateISO)
      .then((data) => {
        if (!cancelled) setWalletVouchers(data.filter((voucher) => voucher.isEligible));
      })
      .catch(() => {
        if (!cancelled) {
          showToast({ type: "error", title: t("booking.errors.walletLoadTitle"), message: t("booking.errors.walletLoadMessage") });
        }
      })
      .finally(() => {
        if (!cancelled) setWalletLoading(false);
      });

    return () => { cancelled = true; };
  }, [walletOpen, id, startDateISO, endDateISO, totalDays, t]);

  function handleSelectVoucher(v: EligibleVoucherForBooking) {
    setPromoCode(v.code);
    setSelectedVoucherClaimId(v.id);
    setPromoResult(null);
    setPromoError(null);
    setWalletOpen(false);
  }

  const handleSubmitBooking = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const currentError = dateError || rentalAvailabilityError(startDateISO, endDateISO, busyPeriods);
    if (availabilityLoading || currentError) {
      setBookingError(currentError || t("booking.errors.availabilityLoading"));
      return;
    }
    if (!id || !startDateISO || !endDateISO || !pickupAddress.trim()) {
      setBookingError(t("booking.errors.missingDatesAddress"));
      return;
    }
    if (!pickupCoords) {
      setBookingError(t("booking.errors.missingCoords"));
      return;
    }
    if (deliveryPreview?.overMax) {
      setBookingError(t("booking.errors.overMax", { max: effectiveConfig.maxKm }));
      return;
    }
    if (new Date(endDateISO) <= new Date(startDateISO)) {
      setBookingError(t("booking.errors.endBeforeStart"));
      return;
    }
    setIsSubmitting(true);
    setBookingError(null);
    try {
      const result = await createBooking({
        quoteId: pricingQuote?.quoteId,
        vehicleId: Number(id),
        startDate: startDateISO,
        endDate: endDateISO,
        pickupAddress: pickupAddress.trim(),
        returnAddress: returnAddress.trim() || undefined,
        pickupLatitude: pickupCoords.lat,
        pickupLongitude: pickupCoords.lng,
        returnLatitude: returnCoords?.lat ?? undefined,
        returnLongitude: returnCoords?.lng ?? undefined,
        customerNote: customerNote.trim() || undefined,
        promotionCode: promoResult ? promoCode.trim() : undefined,
        voucherClaimId: promoResult ? selectedVoucherClaimId ?? undefined : undefined,
      });
      const followUp = result.status === "Approved"
        ? t("booking.successApproved")
        : t("booking.successPending");
      showToast({ type: "success", title: t("booking.successTitle"), message: followUp });
      navigate(`/booking/${result.id}`);
    } catch (err: any) {
      const data = err?.response?.data;
      const msg = data?.errors?.length ? data.errors.join(", ") : data?.message || err?.message || t("booking.errors.createFailed");
      setBookingError(msg);
    } finally {
      setIsSubmitting(false);
    }
  }, [availabilityLoading, busyPeriods, dateError, id, startDateISO, endDateISO, pickupAddress, pickupCoords, returnAddress, returnCoords, customerNote, promoCode, selectedVoucherClaimId, promoResult, pricingQuote, deliveryPreview, effectiveConfig, navigate, t]);

  if (!vehicle) {
    if (vehicleLoadError) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-app-page-start via-white to-app-page-end pb-16 text-text-primary dark:text-white transition-colors duration-300 dark:from-app-dark-start dark:via-black dark:to-app-dark-end dark:text-white">
          <div className="mx-auto max-w-6xl px-4 pt-6">
            <div className="flex min-h-[400px] items-center justify-center">
              <div className="text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50">
                  <AlertCircle className="h-8 w-8 text-red-400" />
                </div>
                <p className="mt-4 text-sm text-red-600">{vehicleLoadError}</p>
                <button type="button" onClick={() => navigate(vehicleListTarget)} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-brand-700 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-brand-800">
                  <ArrowLeft className="h-4 w-4" /> {t("back")}
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }
    return <VehicleDetailSkeleton />;
  }

  const displayPrice = pricingQuote?.averageDailyPrice ?? vehicle.currentPricePerDay ?? vehicle.pricePerDay;
  const previewItems = vehicleImages.map((img, idx) => ({
    url: img.imageUrl,
    label: img.isPrimary ? t("photos.primary") : t("photos.numbered", { index: idx + 1 }),
  }));
  const avgRating = reviews.length > 0
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : null;

  function openPreview(images: ImagePreviewItem[], index = 0) {
    setPreviewImages(images);
    setPreviewIndex(index);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-app-page-start via-white to-app-page-end pb-16 text-text-primary dark:text-white transition-colors duration-300 dark:from-app-dark-start dark:via-black dark:to-app-dark-end dark:text-white">
      <div className="mx-auto max-w-6xl space-y-4 px-4 pt-6">
      <div className="flex items-start gap-3 sm:items-center">
        <button type="button" aria-label={t("backToListAria")} onClick={() => navigate(vehicleListTarget)} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-ui-border dark:border-ui-border text-text-muted dark:text-text-muted transition-all hover:bg-surface-subtle dark:bg-surface-elevated hover:text-text-secondary dark:text-text-secondary">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-text-primary dark:text-white">{vehicle.brandName} {vehicle.modelName}</h1>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-text-muted dark:text-text-muted">
            <span>{vehicle.licensePlate}</span>
            {avgRating != null && (
              <>
              <span aria-hidden="true" className="text-slate-300">|</span>
              <span className="flex items-center gap-1 text-amber-500">
                <Star className="h-3.5 w-3.5 fill-amber-400" /> {avgRating.toFixed(1)}
              </span>
              </>
            )}
            <span className="text-slate-300">|</span>
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${vehicle.vehicleType === "Car" ? "bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-400" : "bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400"}`}>
              {vehicle.vehicleType === "Car" ? <Car className="h-3 w-3" /> : <Bike className="h-3 w-3" />}
              {vehicle.vehicleType === "Car" ? t("common:car") : t("common:motorbike")}
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-green-50 dark:bg-green-900/30 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">
              <CheckCircle className="h-3 w-3" /> {t("verified")}
            </span>
          </div>
        </div>
        <div className="ml-auto shrink-0">
          <ReportViolationButton targetType="Vehicle" targetId={vehicle.id} ownerId={vehicle.ownerId} targetLabel={`${vehicle.brandName} ${vehicle.modelName} · ${vehicle.licensePlate}`} />
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          {imagesLoading ? (
            <Skeleton className="aspect-[16/9] w-full rounded-xl" />
          ) : vehicleImages.length > 0 ? (
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => openPreview(previewItems, 0)}
                className="col-span-4 overflow-hidden rounded-xl bg-surface-subtle dark:bg-surface-elevated"
              >
                <img src={vehicleImages[0].imageUrl} alt="" className="aspect-[16/9] w-full object-cover transition-transform duration-300 hover:scale-105" />
              </button>
              {vehicleImages.slice(1, 5).map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => openPreview(previewItems, idx + 1)}
                  className="overflow-hidden rounded-lg bg-surface-subtle dark:bg-surface-elevated"
                >
                  <img src={img.imageUrl} alt="" className="aspect-[4/3] w-full object-cover transition-transform duration-300 hover:scale-105" />
                </button>
              ))}
            </div>
          ) : (
            <div className="flex aspect-[16/9] items-center justify-center rounded-xl bg-surface-subtle dark:bg-surface-elevated">
              {vehicle.vehicleType === "Car" ? <Car className="h-16 w-16 text-slate-300" /> : <Bike className="h-16 w-16 text-slate-300" />}
            </div>
          )}

          <div className="rounded-xl border border-ui-border bg-surface-card dark:border-ui-border dark:bg-surface-elevated p-5">
            <div className="mb-4 flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-subtle dark:bg-surface-elevated">
                <Car className="h-3.5 w-3.5 text-[color:var(--color-action)] dark:text-brand-300" />
              </div>
              <h2 className="text-sm font-semibold text-[color:var(--color-action)] dark:text-brand-300">{t("infoTitle")}</h2>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-[color:var(--color-primary-hover)] dark:text-brand-300">{t("info.licensePlate")}</label>
                <p className="mt-1 font-semibold text-text-primary dark:text-text-secondary">{vehicle.licensePlate}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[color:var(--color-primary-hover)] dark:text-brand-300">{t("info.model")}</label>
                <p className="mt-1 font-medium text-text-primary dark:text-text-secondary">{vehicle.brandName} {vehicle.modelName}</p>
                {vehicle.variantName && <p className="text-xs text-text-muted dark:text-text-muted">{vehicle.variantName}</p>}
              </div>
              <div>
                <label className="block text-xs font-semibold text-[color:var(--color-primary-hover)] dark:text-brand-300">{t("info.year")}</label>
                <p className="mt-1 font-medium text-text-primary dark:text-text-secondary">{vehicle.year}</p>
              </div>
              {vehicle.odometerKm != null && (
                <div>
                  <label className="flex items-center gap-1 text-xs font-semibold text-[color:var(--color-primary-hover)] dark:text-brand-300"><Gauge className="h-3 w-3" /> {t("info.odometer")}</label>
                  <p className="mt-1 font-medium text-text-primary dark:text-text-secondary">{vehicle.odometerKm.toLocaleString(locale)} km</p>
                </div>
              )}
              {vehicle.vehicleType === "Car" && (
                <div>
                  <span className="block text-xs font-semibold text-[color:var(--color-primary-hover)] dark:text-brand-300">{t("common:transmission.label")}</span>
                  <p className="mt-1 font-medium text-text-primary dark:text-text-secondary">{formatTransmission(vehicle.transmission)}</p>
                </div>
              )}
              <div>
                <span className="block text-xs font-semibold text-[color:var(--color-primary-hover)] dark:text-brand-300">{t("common:fuel.label")}</span>
                <p className="mt-1 font-medium text-text-primary dark:text-text-secondary">{formatFuelType(vehicle.fuelType)}</p>
              </div>
              <VehicleVariantFacts vehicle={vehicle} publicView />
              <div>
                <label className="flex items-center gap-1 text-xs font-semibold text-[color:var(--color-primary-hover)] dark:text-brand-300"><User className="h-3 w-3" /> {t("info.owner")}</label>
                <button type="button" onClick={() => navigate(`/users/${vehicle.ownerId}`)} className="mt-1 font-medium text-brand-700 hover:text-brand-800 hover:underline">{vehicle.ownerName || t("info.ownerFallback", { id: vehicle.ownerId })}</button>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[color:var(--color-primary-hover)] dark:text-brand-300">{t("info.type")}</label>
                <p className="mt-1">
                  {vehicle.vehicleType === "Car" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 dark:bg-sky-900/30 px-2.5 py-1 text-xs font-medium text-sky-700 dark:text-sky-400"><Car className="h-3 w-3" /> {t("common:car")}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 dark:bg-violet-900/30 px-2.5 py-1 text-xs font-medium text-violet-700 dark:text-violet-400"><Bike className="h-3 w-3" /> {t("common:motorbike")}</span>
                  )}
                </p>
              </div>
              <div className="col-span-2">
                <label className="flex items-center gap-1 text-xs font-semibold text-[color:var(--color-primary-hover)] dark:text-brand-300"><MapPin className="h-3 w-3" /> {t("info.location")}</label>
                <p className="mt-1 text-sm text-text-primary dark:text-text-secondary">{vehicle.address}</p>
                {vehicle.areaName && <p className="mt-0.5 text-xs text-text-muted dark:text-text-muted">{vehicle.areaName}</p>}
              </div>
              {vehicle.description && (
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-[color:var(--color-primary-hover)] dark:text-brand-300">{t("info.description")}</label>
                  <p className="mt-1 text-sm leading-relaxed text-text-secondary dark:text-text-muted">{vehicle.description}</p>
                  {i18n.resolvedLanguage === "en" && vehicle.resolvedLocale === "vi" ? (
                    <p className="mt-1 text-caption text-text-muted dark:text-text-muted">{t("info.originalInVietnamese")}</p>
                  ) : null}
                </div>
              )}
            </div>
            {vehicle.features.length > 0 && (
              <>
                <hr className="my-4 border-ui-border dark:border-ui-border" />
                <div className="mb-3 flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-surface-subtle dark:bg-surface-elevated">
                    <BadgeInfo className="h-3 w-3 text-[color:var(--color-action)] dark:text-brand-300" />
                  </div>
                  <span className="text-xs font-semibold text-[color:var(--color-action)] dark:text-brand-300">{t("info.features", { total: vehicle.features.length })}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {vehicle.features.map((f) => (
                    <span key={f.id} className="inline-flex items-center gap-1 rounded-full border border-brand-200 dark:border-brand-800 bg-brand-50 dark:bg-brand-900/30 px-3 py-1.5 text-xs font-medium text-brand-700 dark:text-brand-400">
                      <CheckCircle className="h-3 w-3" /> {f.name}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>

          <VehicleSurchargeSummary policies={vehicle.surchargePolicies} />

          {vehicle.latitude != null && vehicle.longitude != null && (
            <div className="rounded-xl border border-ui-border bg-surface-card dark:border-ui-border dark:bg-surface-elevated p-5">
              <div className="mb-4 flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-subtle dark:bg-surface-elevated">
                <MapPin className="h-3.5 w-3.5 text-[color:var(--color-action)] dark:text-brand-300" />
                </div>
                <h2 className="text-sm font-semibold text-[color:var(--color-action)] dark:text-brand-300">{t("locationTitle")}</h2>
              </div>
              <p className="mb-3 text-sm text-text-secondary dark:text-text-secondary">{vehicle.address}</p>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(vehicle.address)}`}
                target="_blank"
                rel="noreferrer"
                className="mb-3 inline-flex items-center gap-1.5 rounded-lg border border-ui-border dark:border-ui-border px-3 py-2 text-xs font-medium text-text-secondary dark:text-text-secondary transition-colors hover:bg-surface-base dark:bg-surface-elevated hover:text-text-primary dark:text-white"
              >
                <MapPin className="h-3.5 w-3.5" />
                {t("openGoogleMaps")}
                <ExternalLink className="h-3 w-3 text-text-muted dark:text-text-muted" />
              </a>
              <VehicleLocationMap
                latitude={Number(vehicle.latitude)}
                longitude={Number(vehicle.longitude)}
                address={vehicle.address}
                title={`${vehicle.brandName} ${vehicle.modelName}`}
                className="h-80 w-full"
              />
            </div>
          )}

            <div className="rounded-xl border border-ui-border bg-surface-card dark:border-ui-border dark:bg-surface-elevated p-6">
            <div className="mb-4 flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-subtle dark:bg-surface-elevated">
                <Star className="h-3.5 w-3.5 text-yellow-500" />
              </div>
              <h2 className="text-sm font-semibold text-[color:var(--color-action)] dark:text-brand-300">
                {t("reviews.title")}
                {!reviewsLoading && avgRating != null && (
                  <span className="ml-2 text-sm font-normal text-text-muted dark:text-text-muted">
                    <Star className="mr-0.5 inline h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />
                    {t("reviews.summary", { rating: avgRating.toFixed(1), total: reviews.length })}
                  </span>
                )}
              </h2>
            </div>
            {reviewsLoading ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="space-y-2 rounded-lg bg-surface-base dark:bg-surface-elevated p-4">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-48" />
                    <Skeleton className="h-12 w-full" />
                  </div>
                ))}
              </div>
            ) : reviews.length > 0 ? (
              <div className="space-y-3">
                {reviews.slice(0, reviewLimit).map((r) => (
                  <ReviewCard
                    key={r.id}
                    review={r}
                    canReply={Boolean(user && vehicle && r.revieweeId === user.userId && user.roles.some((role) => role === "Owner" || role === "Customer"))}
                    onReply={(comment, version) => handleReplyReview(r.id, comment, version)}
                  />
                ))}
                {reviews.length > reviewLimit && (
                  <button type="button" onClick={() => setReviewLimit((v) => Math.min(v + 5, reviews.length))} className="text-sm font-semibold text-brand-700 hover:text-brand-800">
                    {t("reviews.loadMore")}
                  </button>
                )}
              </div>
            ) : (
              <p className="text-sm text-text-muted dark:text-text-muted">{t("reviews.empty")}</p>
            )}
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          <div className="rounded-xl border border-ui-border bg-surface-card dark:border-ui-border dark:bg-surface-elevated p-5 shadow-sm [&_label]:font-semibold [&_label]:text-text-primary">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2 className="text-sm font-semibold text-[color:var(--color-action)] dark:text-brand-300">{t("pricing.rentPrice")}</h2>
              <p className="min-w-0 max-w-full break-words text-2xl font-bold text-brand-700 dark:text-brand-400">
                {t("pricing.perDay", { price: money(displayPrice) })}
              </p>
            </div>
            <p className="mt-1 text-xs text-emerald-700">{t("pricing.includedFee")}</p>
            <div className="mt-2 rounded-lg bg-surface-base dark:bg-surface-elevated p-3 text-xs text-text-secondary dark:text-text-muted space-y-1.5">
              <div>
                <span className="font-semibold text-text-secondary dark:text-text-secondary">{t("pricing.deposit")} </span>
                {vehicle.depositPercent > 0 ? t("pricing.depositPercent", { percent: vehicle.depositPercent }) : t("pricing.notRequired")}
              </div>
              {vehicle.securityRequiresDeposit && (
                <div>
                  <span className="font-semibold text-text-secondary dark:text-text-secondary">{t("pricing.collateral")} </span>
                  {vehicle.securityDepositAmount > 0 ? t("pricing.collateralAmount", { amount: new Intl.NumberFormat(locale).format(vehicle.securityDepositAmount) }) : t("pricing.notRequired")}
                </div>
              )}
            </div>

            <p className="mt-3 text-xs text-text-muted">{t("pricing.turnaroundNote")}</p>
            {dateError && <p role="alert" className="mt-2 text-xs font-medium text-red-600">{dateError}</p>}
            <div className="mt-4"><AvailabilityAlertForm key={id} vehicleId={Number(id)} ownerId={vehicle.ownerId} startDate={startDateISO} endDate={endDateISO} /></div>
            <hr className="my-4 border-ui-border dark:border-ui-border" />

            {(selection.start || selection.end) && (
              <div className="mb-3 flex items-center gap-2 text-caption text-text-secondary dark:text-text-muted">
                <CalendarDays className="h-4 w-4 text-brand-600" />
                <span>
                  {selection.start && (
                    <span className="font-medium text-text-primary dark:text-text-secondary">
                      {formatDisplay(selection.start, locale)} {pickupHour}
                    </span>
                  )}
                  {selection.start && selection.end && <span> → </span>}
                  {selection.end && (
                    <span className="font-medium text-text-primary dark:text-text-secondary">
                      {formatDisplay(selection.end, locale)} {returnHour}
                    </span>
                  )}
                </span>
              </div>
            )}

            {availabilityLoading ? (
              <div className="rounded-xl border border-ui-border bg-surface-card dark:border-ui-border dark:bg-surface-elevated p-5">
                <Skeleton className="mb-3 h-5 w-28" />
                <div className="flex items-center justify-between mb-3">
                  <Skeleton className="h-6 w-6 rounded" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-6 w-6 rounded" />
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: 35 }).map((_, i) => (
                    <Skeleton key={i} className="mx-auto h-9 w-9 rounded" />
                  ))}
                </div>
              </div>
            ) : (
              <AvailabilityCalendar
                busyPeriods={busyPeriods}
                month={calendarMonth}
                year={calendarYear}
                onPrev={() => { if (calendarMonth === 0) { setCalendarMonth(11); setCalendarYear((y) => y - 1); } else setCalendarMonth((m) => m - 1); }}
                onNext={() => { if (calendarMonth === 11) { setCalendarMonth(0); setCalendarYear((y) => y + 1); } else setCalendarMonth((m) => m + 1); }}
                selection={selection}
                onSelect={handleSelectDate}
              />
            )}

            <hr className="my-4 border-ui-border dark:border-ui-border" />

            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-text-primary">{t("pricing.pickup")}</span>
                <span className="font-medium text-text-primary">
                  {selection.start ? `${formatShort(selection.start, locale)} ${pickupHour}` : t("pricing.notSelected")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-text-primary">{t("pricing.return")}</span>
                <span className="font-medium text-text-primary">
                  {selection.end ? `${formatShort(selection.end, locale)} ${returnHour}` : t("pricing.notSelected")}
                </span>
              </div>
              <hr className="border-ui-border dark:border-ui-border" />
              <div className="flex items-center justify-between">
                <span className="font-semibold text-text-primary">{t("pricing.days")}</span>
                <span className="font-medium text-text-primary dark:text-text-secondary">{totalDays > 0 ? t("pricing.daysCount", { days: totalDays }) : "-"}</span>
              </div>
              {pricePreview ? (
                <>
                  <div className="flex justify-between">
                    <span className="font-semibold text-text-primary">{t("pricing.lineItemDays", { name: `${vehicle.brandName} ${vehicle.modelName}`, days: totalDays })}</span>
                    <span className="font-medium text-text-primary">{money(pricePreview.base)}</span>
                  </div>
                  {quoteLoading && <p className="text-xs text-text-muted">{t("pricing.quoteLoading")}</p>}
                  {pricingQuote?.dailyPrices.map((day) => (
                    <div key={day.rentalDate} className="flex justify-between text-xs text-text-muted">
                      <span>{new Date(`${day.rentalDate}T00:00:00`).toLocaleDateString(locale)} · {day.appliedRuleNames.join(", ")}</span>
                      <span>{money(day.finalDailyPrice)}</span>
                    </div>
                  ))}
                  {pricePreview.discPct > 0 && (
                    <div className="flex justify-between">
                      <span className="text-text-muted">{t("pricing.discount", { percent: pricePreview.discPct })}</span>
                      <span className="font-medium text-green-600">-{money(pricePreview.discAmt)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-text-primary">{t("pricing.platformFee")}</span>
                    <span className="text-text-muted">{money(pricePreview.fee)}</span>
                  </div>
                  {promoResult && (
                    <div className="flex justify-between">
                      <span className="flex items-center gap-1 text-green-600">
                        <Tag className="h-3 w-3" /> {promoResult.code}
                      </span>
                      <span className="font-medium text-green-600">-{money(promoResult.discountAmount)}</span>
                    </div>
                  )}
                  {pricePreview.deliveryFee > 0 && (
                    <div className="flex justify-between">
                      <span className="font-semibold text-text-primary">{t("pricing.deliveryFee", { distance: deliveryPreview?.distanceKm ?? "-" })}</span>
                      <span className="font-medium text-text-primary">+{money(pricePreview.deliveryFee)}</span>
                    </div>
                  )}
                  <hr className="border-ui-border" />
                  <div className="flex items-center justify-between text-lg font-bold text-brand-700">
                    <span>{t("pricing.total")}</span>
                    <span>{money(pricePreview.total)}</span>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between text-lg font-bold text-brand-700 dark:text-brand-400">
                  <span>{t("pricing.totalShort")}</span>
                  <span>{money(displayPrice * totalDays)}</span>
                </div>
              )}
            </div>

            <hr className="my-4 border-ui-border dark:border-ui-border" />

            {!token || !user ? (
              <Button type="button" onClick={() => navigate("/login")} className="w-full">
                <Phone className="h-4 w-4" /> {t("booking.loginToBook")}
              </Button>
            ) : !selection.start || !selection.end ? (
              <Button type="button" disabled className="w-full">
                <CalendarCheck className="h-4 w-4" /> {t("booking.chooseDates")}
              </Button>
            ) : (
              <form onSubmit={handleSubmitBooking} className="space-y-4">
                {bookingError && (
                  <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">{bookingError}</div>
                )}

                <div className="flex gap-3">
                  <div className="flex-1 space-y-1.5">
                    <label className="text-xs font-semibold text-text-secondary">{t("booking.pickupHour")}</label>
                    <select
                      value={pickupHour}
                      onChange={(e) => setPickupHour(e.target.value)}
                      className="w-full rounded-lg border border-ui-border bg-surface-base px-2 py-1.5 text-xs text-text-primary outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                    >
                      {Array.from({ length: 24 }, (_, i) => i).map((h) => (
                        <option key={h} disabled={!selection.start || rentalTimestamp(formatDate(selection.start) + "T" + String(h).padStart(2, "0") + ":00") <= Date.now() || isPickupUnavailable(formatDate(selection.start) + "T" + String(h).padStart(2, "0") + ":00", busyPeriods)} value={`${String(h).padStart(2, "0")}:00`}>{`${String(h).padStart(2, "0")}:00`}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <label className="text-xs font-semibold text-text-secondary">{t("booking.returnHour")}</label>
                    <select
                      value={returnHour}
                      onChange={(e) => setReturnHour(e.target.value)}
                      className="w-full rounded-lg border border-ui-border bg-surface-base px-2 py-1.5 text-xs text-text-primary outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                    >
                      {Array.from({ length: 24 }, (_, i) => i).map((h) => (
                        <option key={h} disabled={!selection.end || Boolean(rentalAvailabilityError(startDateISO, formatDate(selection.end) + "T" + String(h).padStart(2, "0") + ":00", busyPeriods, availabilityMessages))} value={`${String(h).padStart(2, "0")}:00`}>{`${String(h).padStart(2, "0")}:00`}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <AddressAutocomplete
                    value={pickupAddress}
                    onChange={setPickupAddress}
                    onManualChange={() => setPickupCoords(null)}
                    onSelect={(addr) => {
                      setPickupAddress(addr.address);
                      setPickupCoords(addr.latitude !== null && addr.longitude !== null ? { lat: addr.latitude, lng: addr.longitude } : null);
                    }}
                    label={t("booking.pickupAddress")}
                    placeholder={t("booking.pickupAddressPlaceholder")}
                  />
                  {pickupAddress.trim() && !pickupCoords && (
                    <p className="text-caption font-medium text-amber-600">{t("booking.pickFromSuggestions")}</p>
                  )}
                  {vehicle && (vehicle.latitude == null || vehicle.longitude == null) && (
                    <p className="rounded-md bg-surface-base px-2.5 py-1.5 text-caption text-text-muted ring-1 ring-inset ring-slate-200">
                      {t("booking.noCoords")}
                    </p>
                  )}
                  {vehicle?.latitude != null && vehicle?.longitude != null && pickupCoords && deliveryPreview && (
                    deliveryPreview.overMax ? (
                      <p className="rounded-md bg-red-50 px-2.5 py-1.5 text-caption font-medium text-red-700 ring-1 ring-inset ring-red-200">
                        {t("booking.overMax", { distance: deliveryPreview.distanceKm, max: effectiveConfig.maxKm })}
                      </p>
                    ) : (
                      <p className="rounded-md bg-surface-base px-2.5 py-1.5 text-caption text-text-secondary ring-1 ring-inset ring-slate-200">
                        {t("booking.distance", { distance: deliveryPreview.distanceKm })}
                        {deliveryPreview.fee > 0 ? (
                          <> · {t("booking.deliveryFeeInline", { fee: money(deliveryPreview.fee) })}</>
                        ) : (
                          <> · <span className="font-medium text-emerald-700">{t("booking.freeDelivery", { km: effectiveConfig.freeKm })}</span></>
                        )}
                      </p>
                    )
                  )}
                </div>
                <div className="space-y-1.5">
                  <AddressAutocomplete
                    value={returnAddress}
                    onChange={setReturnAddress}
                    onManualChange={() => setReturnCoords(null)}
                    onSelect={(addr) => {
                      setReturnAddress(addr.address);
                      setReturnCoords(addr.latitude !== null && addr.longitude !== null ? { lat: addr.latitude, lng: addr.longitude } : null);
                    }}
                    label={t("booking.returnAddress")}
                    placeholder={t("booking.returnAddressPlaceholder")}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-secondary">{t("booking.promoCode")}</label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-muted" />
                      <input
                        type="text"
                        value={promoCode}
                        onChange={(e) => { setPromoCode(e.target.value.toUpperCase()); setSelectedVoucherClaimId(null); setPromoResult(null); setPromoError(null); }}
                        placeholder={t("booking.promoPlaceholder")}
                        className="w-full rounded-lg border border-ui-border bg-surface-base pl-8 pr-2 py-1.5 text-xs uppercase text-text-primary placeholder:text-text-muted outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      isLoading={promoLoading}
                      disabled={!promoCode.trim() || totalDays <= 0}
                      onClick={handleValidatePromo}
                      className="px-3 py-1.5 text-xs rounded-lg"
                    >
                      {t("booking.apply")}
                    </Button>
                  </div>
                  {promoError && <p className="text-caption text-red-500">{promoError}</p>}
                  <button
                    type="button"
                    onClick={handleLoadWallet}
                    className="flex items-center gap-1 text-caption font-medium text-brand-600 hover:text-brand-700"
                  >
                    <Wallet className="h-3 w-3" /> {t("booking.chooseFromWallet")}
                  </button>
                  <Link
                    to="/customer/voucher-hunt"
                    className="flex items-center gap-1 text-caption font-medium text-brand-600 hover:text-brand-700"
                  >
                    <TicketPercent className="h-3 w-3" /> {t("booking.viewPromotions")}
                  </Link>
                  {walletOpen && (
                    <div role="status" aria-live="polite" className="rounded-lg border border-ui-border bg-surface-base p-2 space-y-1.5 max-h-40 overflow-y-auto">
                      {walletLoading ? (
                        <LoadingSpinner />
                      ) : walletVouchers.length === 0 ? (
                        <p className="text-caption text-text-muted text-center py-1">
                          {!startDateISO || !endDateISO || totalDays <= 0
                            ? t("booking.walletNeedDates")
                            : <>{t("booking.walletNoEligible")} <Link to="/customer/voucher-hunt" className="text-brand-600 font-medium">{t("booking.huntVouchers")}</Link></>}
                        </p>
                      ) : (
                        walletVouchers.map(v => (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => handleSelectVoucher(v)}
                              className="w-full flex items-center justify-between rounded-lg border border-ui-border bg-surface-card px-2.5 py-1.5 text-left text-caption hover:border-brand-300 hover:bg-brand-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 transition-colors"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <TicketPercent className="h-3 w-3 shrink-0 text-brand-600" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-text-primary">{v.code}</span>
                                    <span className="text-text-muted truncate">{v.name}</span>
                                  </div>
                                </div>
                              </div>
                              <span className="font-bold text-brand-700 shrink-0">
                                {v.discountType === "Fixed" ? money(v.discountValue) : `-${v.discountValue}%`}
                              </span>
                            </button>
                        ))
                      )}
                    </div>
                  )}
                  {promoResult && (
                    <div className="flex items-center justify-between rounded-lg bg-green-50 border border-green-200 px-2.5 py-1.5 text-xs">
                      <span className="flex items-center gap-1 text-green-700 font-medium">
                        <TicketPercent className="h-3 w-3" /> {promoResult.code}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-green-700">-{money(promoResult.discountAmount)}</span>
                        <button type="button" onClick={() => { setPromoResult(null); setPromoCode(""); setSelectedVoucherClaimId(null); }} className="text-text-muted hover:text-red-500">
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {pricePreview && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 space-y-1.5 text-xs">
                    <p className="font-bold text-blue-800">{t("booking.paymentSchedule")}</p>
                    <div className="flex justify-between">
                      <span className="text-blue-700">{t("booking.depositLine", { percent: pricePreview.depositPercent })}</span>
                      <span className="font-bold text-blue-900">{money(pricePreview.deposit)}</span>
                    </div>
                    {pricePreview.remaining > 0 && (
                      <div className="flex justify-between">
                        <span className="text-blue-700">{t("booking.dueOnDelivery")}</span>
                        <span className="font-bold text-blue-900">{money(pricePreview.remaining)}</span>
                      </div>
                    )}
                    <p className="text-caption text-blue-600">{t("booking.payosNote")}</p>
                  </div>
                )}

                {vehicle.securityRequiresDeposit && (vehicle.securityDepositAmount ?? 0) > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-1 text-xs">
                    <p className="font-bold text-amber-800">{t("booking.collateralTitle")}</p>
                    <div className="flex justify-between">
                      <span className="text-amber-700">{t("booking.onPickup")}</span>
                      <span className="font-bold text-amber-900">{money(vehicle.securityDepositAmount!)}</span>
                    </div>
                    <p className="text-caption text-amber-600">{t("booking.collateralNote")}</p>
                  </div>
                )}

                <div>
                  <label className="text-xs font-semibold text-text-secondary block mb-1">{t("booking.noteLabel")}</label>
                  <textarea
                    placeholder={t("booking.notePlaceholder")}
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    className="w-full rounded-lg border border-ui-border bg-surface-base px-3 py-2 text-xs outline-none resize-none h-16 focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={availabilityLoading || !!dateError || !pickupAddress.trim() || !pickupCoords || deliveryPreview?.overMax === true}
                  isLoading={isSubmitting}
                  variant="primary"
                  className="w-full h-11 rounded-xl text-sm"
                >
                  <span className="flex items-center gap-2">
                    {t("booking.submit")}
                    {!isSubmitting && <CreditCard className="w-4 h-4" />}
                  </span>
                </Button>
              </form>
            )}
          </div>

          {vehicleImages.length > 1 && (
            <div className="rounded-xl border border-ui-border bg-surface-card dark:border-ui-border dark:bg-surface-elevated p-5">
              <div className="mb-3 flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-subtle dark:bg-surface-elevated">
                  <ImageIcon className="h-3.5 w-3.5 text-[color:var(--color-action)] dark:text-brand-300" />
                </div>
                <h2 className="text-sm font-semibold text-[color:var(--color-action)] dark:text-brand-300">{t("photos.allTitle", { total: vehicleImages.length })}</h2>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {vehicleImages.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => openPreview(previewItems, idx)}
                    className="overflow-hidden rounded-lg bg-surface-subtle dark:bg-surface-elevated"
                  >
                    <img src={img.imageUrl} alt="" className="aspect-square w-full object-cover transition-transform duration-300 hover:scale-105" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <ImagePreviewModal
        images={previewImages}
        index={previewIndex}
        onIndexChange={setPreviewIndex}
        onClose={() => setPreviewImages([])}
      />
    </div>
    </div>
  );
}
