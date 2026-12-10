import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CalendarDays, Car, Check, Clock3, Copy, Expand, Info, Lock, TicketPercent, X } from "lucide-react";
import { cn } from "@/utils/cn";
import ImageLightbox from "@/components/common/ImageLightbox";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { showToast } from "@/components/common/toastStore";
import type { PromotionSlide } from "@/components/home/PromotionCarousel";

/** Điểm đến dùng chung của CTA popup: trang nhận voucher. */
const VOUCHER_HUNT_URL = "/customer/voucher-hunt";

/** Slide cho modal: có thể chứa dữ liệu campaign hoặc banner độc lập. */
export type PromotionDetailSlide = Omit<PromotionSlide, "image"> & {
  image?: string | null;
  startAt?: string | null;
  minOrderAmount?: number | null;
  maxDiscountAmount?: number | null;
  usageCount?: number | null;
  maxUsageCount?: number | null;
  /** Campaign-level warning shown in the detail body (never a per-owner rejection). */
  warning?: string | null;
  /** Campaign scope and owner participation summary for the detail body. */
  scopeNote?: string | null;
};

function formatDiscount(slide: PromotionDetailSlide, locale: string, symbol: string) {
  if (slide.discountValue == null) return null;
  if (slide.discountType === "Fixed") return `${Number(slide.discountValue).toLocaleString(locale)}${symbol}`;
  return `${slide.discountValue}%`;
}

function formatCurrency(value: number, locale: string, symbol: string) {
  return `${new Intl.NumberFormat(locale).format(value)}${symbol}`;
}

/** Rút gọn mức giảm cho thẻ nhỏ: 50000 -> 50k, 1500 -> 1.5k, 500 -> 500đ. */
function formatStubDiscount(slide: PromotionDetailSlide, symbol: string) {
  if (slide.discountValue == null) return "—";
  if (slide.discountType === "Percentage") return `${slide.discountValue}%`;
  const value = Number(slide.discountValue);
  if (value >= 1000) {
    const thousands = value / 1000;
    return `${Number.isInteger(thousands) ? thousands : thousands.toFixed(1)}k`;
  }
  return `${value}${symbol}`;
}

function formatDateTime(value: string | null | undefined, locale: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString(locale, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

interface PromotionDetailModalProps {
  slide: PromotionDetailSlide | null;
  onClose: () => void;
  /** Ghi đè điểm đến của CTA (ví voucher đã nhận điều hướng tới trang đặt xe). */
  ctaTo?: string;
  /** Ẩn CTA khi chỉ dùng modal để xem thông tin (vd. trang Lịch sử). */
  hideCta?: boolean;
  /** Chặn CTA (vd. voucher chưa tới ngày hiệu lực) và hiện lý do khi bấm. */
  ctaBlockedReason?: string | null;
  ctaAction?: { onClick: () => void; pendingLabel?: string };
}

export default function PromotionDetailModal({ slide, onClose, ctaTo, hideCta = false, ctaBlockedReason = null, ctaAction }: PromotionDetailModalProps) {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation("home");
  const locale = i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN";
  const currencySymbol = t("common:currencySymbol");
  const [opening, setOpening] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewImage, setPreviewImage] = useState(false);
  const timer = useRef<number | null>(null);
  const discount = slide ? formatDiscount(slide, locale, currencySymbol) : null;
  const vehicleLabel = !slide?.vehicleType
    ? null
    : slide.vehicleType === "Motorbike"
      ? t("common:motorbike")
      : slide.vehicleType === "Car"
        ? t("common:car")
        : slide.vehicleType === "All"
          ? t("promos.modal.allVehicles")
          : null;
  const startLabel = formatDateTime(slide?.startAt, locale);
  const endLabel = formatDateTime(slide?.endAt, locale);
  const code = slide?.code || null;
  const usagePercent = slide?.maxUsageCount && slide.maxUsageCount > 0 && slide.usageCount != null
    ? Math.min(100, Math.max(0, (slide.usageCount / slide.maxUsageCount) * 100))
    : null;

  // Banner gắn promotion dùng tên campaign làm tên ưu đãi chính.
  const effectiveTitle = slide?.promotionName || slide?.popupTitle || slide?.title || t("promos.modal.defaultTitle");
  // Tiêu đề campaign của banner chỉ hiện ở thẻ mini khi khác tên ưu đãi để tránh lặp.
  const bannerHeadline = slide?.title && slide.title !== effectiveTitle ? slide.title : null;
  const hasPromotion = slide?.promotionId != null && (slide.code != null || slide.promotionName != null);
  const ctaDestination = ctaTo ?? (hasPromotion ? `${VOUCHER_HUNT_URL}?promotionId=${slide!.promotionId}` : VOUCHER_HUNT_URL);
  const pendingLabel = ctaAction?.pendingLabel;

  useEffect(() => {
    setOpening(false);
    setCopied(false);
    setPreviewImage(false);
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [slide?.id]);

  useEffect(() => {
    if (!slide) return;
    function handleKey(event: KeyboardEvent) {
      // Khi đang xem ảnh banner, Esc chỉ đóng ảnh, không đóng luôn popup chi tiết.
      if (event.key === "Escape" && !previewImage) onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [slide, onClose, previewImage]);

  useEffect(() => {
    if (!slide || typeof document === "undefined") return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [slide]);

  function handleCtaClick() {
    if (opening || pendingLabel || !slide) return;
    if (ctaAction) {
      ctaAction.onClick();
      return;
    }
    setOpening(true);
    timer.current = window.setTimeout(() => navigate(ctaDestination), 380);
  }

  async function copyCode() {
    if (!code || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  if (!slide || typeof document === "undefined") return null;

  const conditions: string[] = [];
  if (discount) {
    conditions.push(
      slide.maxDiscountAmount != null && slide.maxDiscountAmount > 0
        ? t("promos.modal.conditionDiscountMax", {
            discount,
            maxDiscountAmount: formatCurrency(slide.maxDiscountAmount, locale, currencySymbol),
          })
        : t("promos.modal.conditionDiscount", { discount }),
    );
  }
  conditions.push(
    slide.minOrderAmount != null && slide.minOrderAmount > 0
      ? t("promos.modal.conditionMinOrder", {
          minOrderAmount: formatCurrency(slide.minOrderAmount, locale, currencySymbol),
        })
      : t("promos.modal.conditionNoMinOrder"),
  );
  if (vehicleLabel) {
    conditions.push(
      t("promos.modal.conditionVehicle", { vehicle: vehicleLabel.toLocaleLowerCase(locale) }),
    );
  }
  if (usagePercent !== null) {
    conditions.push(
      t("promos.modal.conditionUsageLimit", {
        maxUsage: slide.maxUsageCount!.toLocaleString(locale),
        usage: slide.usageCount!.toLocaleString(locale),
      }),
    );
  }
  conditions.push(t("promos.modal.conditionOncePerAccount"));
  conditions.push(t("promos.modal.conditionNoStacking"));

  const modal = createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={effectiveTitle}
    >
      <div
        className="relative my-auto flex max-h-[calc(100dvh-2rem)] w-full max-w-[480px] flex-col overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-2xl dark:border-ui-border dark:bg-surface-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-3 border-b border-ui-border bg-surface-base px-4 py-3.5 dark:border-ui-border dark:bg-surface-modal">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            <TicketPercent className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-caption font-bold uppercase tracking-[0.16em] text-brand-700 dark:text-brand-400">{t("promos.modal.eyebrow")}</p>
            <h2 className="mt-0.5 break-words text-sm font-bold leading-snug text-text-primary dark:text-white">{effectiveTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("promos.modal.close")}
            className="-mr-1 -mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-text-muted transition hover:bg-surface-subtle hover:text-text-secondary dark:hover:bg-surface-elevated dark:hover:text-text-secondary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="promotion-popup-scrollbar min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <div className="relative overflow-hidden rounded-lg border border-brand-100 bg-brand-50/70 p-3.5 text-text-primary dark:border-brand-500/20 dark:bg-brand-950/25 dark:text-white">
            <div className="relative">
              <div className="flex items-start justify-between gap-3">
                {bannerHeadline ? (
                  <p className="break-words text-sm font-bold leading-snug text-text-primary dark:text-white">{bannerHeadline}</p>
                ) : (
                  <span className="text-caption font-bold uppercase tracking-[0.16em] text-brand-700 dark:text-brand-300">{t("promos.modal.movevnBadge")}</span>
                )}
                {slide.image && (
                  <button
                    type="button"
                    onClick={(event) => { event.stopPropagation(); setPreviewImage(true); }}
                    aria-label={t("promos.modal.viewBannerImage")}
                    className="group relative -mr-1 -mt-1 h-11 w-16 shrink-0 overflow-hidden rounded-lg border border-white/25 bg-white/10 transition hover:border-white/60"
                  >
                    <img src={slide.image} alt="" aria-hidden="true" className="h-full w-full object-cover" />
                    <span className="absolute inset-0 flex items-center justify-center bg-slate-950/45 opacity-0 transition group-hover:opacity-100">
                      <Expand className="h-4 w-4 text-white" />
                    </span>
                  </button>
                )}
              </div>

              <div className="mt-2.5 flex items-start gap-2.5">
                <div className="flex w-[4.25rem] shrink-0 flex-col items-center justify-center rounded-md border border-brand-100 bg-surface-card px-1 py-1.5 text-brand-700 dark:border-brand-500/20 dark:bg-surface-elevated dark:text-brand-300">
                  <span className="text-caption font-bold uppercase leading-none">{t("promos.modal.discountLabel")}</span>
                  <span className="mt-0.5 max-w-full break-words text-sm font-bold leading-none">{formatStubDiscount(slide, currencySymbol)}</span>
                </div>
                <div className="min-w-0 flex-1">
                  {slide.popupDescription ? (
                    <p className="whitespace-pre-wrap break-words text-caption leading-5 text-text-secondary dark:text-text-secondary">{slide.popupDescription}</p>
                  ) : (
                    <p className="break-words text-caption leading-5 text-text-secondary dark:text-text-secondary">{t("promos.modal.fallbackDescription")}</p>
                  )}
                  <p className="mt-1 break-words text-caption font-semibold text-brand-700 dark:text-brand-300">
                    {t("promos.modal.applicableTo", {
                      vehicle: vehicleLabel ? vehicleLabel.toLocaleLowerCase(locale) : t("promos.modal.allVehiclesLower"),
                    })}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {slide.warning && (
            <p className="flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-caption leading-4 text-amber-800 dark:border-amber-700/50 dark:bg-amber-500/10 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{slide.warning}</span>
            </p>
          )}

          {code && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-brand-300 bg-brand-50/70 px-3 py-2 dark:border-brand-500/30 dark:bg-brand-500/10">
              <div className="min-w-0">
                <p className="text-caption font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">{t("promos.modal.codeLabel")}</p>
                <p className="break-all font-mono text-sm font-bold tracking-[0.12em] text-text-primary dark:text-white">{code}</p>
              </div>
              <button
                type="button"
                onClick={copyCode}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-caption font-bold text-white transition hover:bg-brand-700"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? t("promos.modal.copied") : t("promos.modal.copy")}
              </button>
            </div>
          )}

          {usagePercent !== null && (
            <div>
              <div className="mb-1 flex items-center justify-between text-caption font-semibold text-text-muted">
                <span>{t("promos.modal.usedPercent", { percent: Math.round(usagePercent) })}</span>
                <span className="text-brand-700 dark:text-brand-300">
                  {t("promos.modal.usageCount", {
                    used: slide.usageCount!.toLocaleString(locale),
                    maxUsage: slide.maxUsageCount!.toLocaleString(locale),
                  })}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle dark:bg-surface-elevated">
                <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-indigo-500" style={{ width: `${usagePercent}%` }} />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-ui-border bg-surface-base p-2.5">
              <span className="flex items-center gap-1 text-caption font-medium text-text-muted">
                <CalendarDays className="h-3 w-3" /> {t("promos.modal.validityLabel")}
              </span>
              <span className="mt-0.5 block text-caption font-bold leading-4 text-text-primary dark:text-text-primary">
                {startLabel && <span className="block">{t("promos.modal.fromDate", { date: startLabel })}</span>}
                {endLabel && <span className="block">{t("promos.modal.untilDate", { date: endLabel })}</span>}
                {!startLabel && !endLabel && t("promos.modal.unlimited")}
              </span>
            </div>
            <div className="rounded-lg border border-ui-border bg-surface-base p-2.5">
              <span className="flex items-center gap-1 text-caption font-medium text-text-muted">
                <Car className="h-3 w-3" /> {t("promos.modal.vehicleFieldLabel")}
              </span>
              <span className="mt-0.5 block text-caption font-bold leading-4 text-text-primary dark:text-text-primary">
                {vehicleLabel ?? t("promos.modal.allVehicles")}
              </span>
            </div>
          </div>

          <div>
            <h3 className="flex items-center gap-1.5 text-caption font-bold uppercase tracking-wider text-text-primary dark:text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-500" /> {t("promos.modal.conditionsTitle")}
            </h3>
            <ul className="mt-1.5 space-y-1 text-caption leading-4 text-text-secondary dark:text-text-secondary">
              {conditions.map((condition) => (
                <li key={condition} className="flex gap-1.5">
                  <span className="font-bold text-brand-500">•</span>
                  <span>{condition}</span>
                </li>
              ))}
            </ul>
          </div>

          {slide.scopeNote && (
            <p className="flex items-start gap-1.5 rounded-lg border border-ui-border bg-surface-base px-3 py-2 text-caption leading-4 text-text-secondary dark:bg-surface-elevated">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
              <span>{slide.scopeNote}</span>
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-ui-border bg-surface-base px-4 py-3 dark:border-ui-border dark:bg-surface-modal">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-ui-border bg-surface-card px-3.5 py-2 text-xs font-semibold text-text-secondary transition hover:bg-surface-subtle dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary"
          >
            {t("promos.modal.close")}
          </button>
          {hasPromotion && !hideCta && (
            <button
              type="button"
              onClick={() => {
                if (ctaBlockedReason) {
                  showToast({
                    type: "info",
                    title: slide.popupCtaLabel || t("promos.modal.ctaDefault"),
                    message: ctaBlockedReason,
                  });
                  return;
                }
                handleCtaClick();
              }}
              disabled={opening || Boolean(pendingLabel)}
              aria-busy={Boolean(pendingLabel) || undefined}
              aria-disabled={opening || Boolean(pendingLabel || ctaBlockedReason) || undefined}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-white shadow-sm transition active:scale-[0.99]",
                ctaBlockedReason
                  ? "cursor-not-allowed bg-slate-400 hover:bg-slate-400"
                  : opening ? "bg-emerald-600" : "bg-brand-600 hover:bg-brand-700",
              )}
            >
              {pendingLabel ? (
                <><LoadingSpinner variant="inline" className="h-3.5 w-3.5" /> {pendingLabel}</>
              ) : opening ? (
                <>{t("promos.modal.opening")} <Check className="h-3.5 w-3.5 animate-pulse" /></>
              ) : ctaBlockedReason ? (
                <><Lock className="h-3.5 w-3.5" /> {slide.popupCtaLabel || t("promos.modal.ctaDefault")}</>
              ) : (
                <><Clock3 className="h-3.5 w-3.5" /> {slide.popupCtaLabel || t("promos.modal.ctaDefault")}</>
              )}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );

  return (
    <>
      {modal}
      <ImageLightbox src={previewImage ? slide.image : null} alt={effectiveTitle} onClose={() => setPreviewImage(false)} />
    </>
  );
}
