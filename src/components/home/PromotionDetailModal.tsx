import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { CalendarDays, Car, Check, Clock3, Copy, Expand, TicketPercent, X } from "lucide-react";
import { cn } from "@/utils/cn";
import ImageLightbox from "@/components/common/ImageLightbox";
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
};

function formatDiscount(slide: PromotionDetailSlide) {
  if (slide.discountValue == null) return null;
  if (slide.discountType === "Fixed") return `${Number(slide.discountValue).toLocaleString("vi-VN")}đ`;
  return `${slide.discountValue}%`;
}

function formatCurrency(value: number) {
  return `${new Intl.NumberFormat("vi-VN").format(value)}đ`;
}

/** Rút gọn mức giảm cho thẻ nhỏ: 50000 -> 50k, 1500 -> 1.5k, 500 -> 500đ. */
function formatStubDiscount(slide: PromotionDetailSlide) {
  if (slide.discountValue == null) return "—";
  if (slide.discountType === "Percentage") return `${slide.discountValue}%`;
  const value = Number(slide.discountValue);
  if (value >= 1000) {
    const thousands = value / 1000;
    return `${Number.isInteger(thousands) ? thousands : thousands.toFixed(1)}k`;
  }
  return `${value}đ`;
}

function formatVehicleType(vehicleType?: string | null) {
  if (vehicleType === "Motorbike") return "Xe máy";
  if (vehicleType === "Car") return "Ô tô";
  if (vehicleType === "All") return "Tất cả xe";
  return null;
}

function formatDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

interface PromotionDetailModalProps {
  slide: PromotionDetailSlide | null;
  onClose: () => void;
}

export default function PromotionDetailModal({ slide, onClose }: PromotionDetailModalProps) {
  const navigate = useNavigate();
  const [claimed, setClaimed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewImage, setPreviewImage] = useState(false);
  const timer = useRef<number | null>(null);
  const discount = slide ? formatDiscount(slide) : null;
  const vehicleLabel = formatVehicleType(slide?.vehicleType);
  const startLabel = formatDate(slide?.startAt);
  const endLabel = formatDate(slide?.endAt);
  const code = slide?.code || null;
  const usagePercent = slide?.maxUsageCount && slide.maxUsageCount > 0 && slide.usageCount != null
    ? Math.min(100, Math.max(0, (slide.usageCount / slide.maxUsageCount) * 100))
    : null;

  // Banner gắn promotion dùng tên campaign làm tên ưu đãi chính.
  const effectiveTitle = slide?.promotionName || slide?.popupTitle || slide?.title || "Chi tiết khuyến mãi";
  // Tiêu đề campaign của banner chỉ hiện ở thẻ mini khi khác tên ưu đãi để tránh lặp.
  const bannerHeadline = slide?.title && slide.title !== effectiveTitle ? slide.title : null;
  const hasPromotion = slide?.promotionId != null && (slide.code != null || slide.promotionName != null);
  const ctaTo = hasPromotion ? `${VOUCHER_HUNT_URL}?promotionId=${slide!.promotionId}` : VOUCHER_HUNT_URL;

  useEffect(() => {
    setClaimed(false);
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

  function handleCtaClick(event: React.MouseEvent) {
    event.preventDefault();
    if (claimed || !slide) return;
    setClaimed(true);
    timer.current = window.setTimeout(() => navigate(ctaTo), 380);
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
        ? `Giảm ${discount} trên mỗi chuyến đi hợp lệ, tối đa ${formatCurrency(slide.maxDiscountAmount)}.`
        : `Giảm ${discount} trên mỗi chuyến đi hợp lệ.`,
    );
  }
  conditions.push(
    slide.minOrderAmount != null && slide.minOrderAmount > 0
      ? `Chỉ áp dụng cho đơn chuyến đi có giá trị tối thiểu ${formatCurrency(slide.minOrderAmount)}.`
      : "Không yêu cầu giá trị đơn chuyến đi tối thiểu.",
  );
  if (vehicleLabel) conditions.push(`Áp dụng cho ${vehicleLabel.toLocaleLowerCase("vi")} của MoveVN.`);
  if (usagePercent !== null) {
    conditions.push(
      `Số lượt phát hành giới hạn ${slide.maxUsageCount?.toLocaleString("vi-VN")} lượt, hiện đã dùng ${slide.usageCount?.toLocaleString("vi-VN")} lượt.`,
    );
  }
  conditions.push("Mỗi tài khoản chỉ được dùng tối đa 1 lần cho mỗi mã ưu đãi.");
  conditions.push("Không áp dụng đồng thời với chương trình ưu đãi khác và không quy đổi được thành tiền mặt.");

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
        <div className="flex items-start gap-3 border-b border-ui-border bg-gradient-to-b from-brand-50/70 to-white px-4 py-3.5 dark:border-ui-border dark:from-neutral-900 dark:to-surface-modal">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            <TicketPercent className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-caption font-bold uppercase tracking-[0.16em] text-brand-700 dark:text-brand-400">Chi tiết ưu đãi</p>
            <h2 className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-text-primary dark:text-white">{effectiveTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="-mr-1 -mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-text-muted transition hover:bg-surface-subtle hover:text-text-secondary dark:hover:bg-surface-elevated dark:hover:text-text-secondary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="promotion-popup-scrollbar min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <div className="relative overflow-hidden rounded-xl p-3.5 ui-primary">
            <div className="relative">
              <div className="flex items-start justify-between gap-3">
                {bannerHeadline ? (
                  <p className="text-sm font-bold leading-snug text-white">{bannerHeadline}</p>
                ) : (
                  <span className="text-caption font-bold uppercase tracking-[0.16em] text-amber-300">Ưu đãi MoveVN</span>
                )}
                {slide.image && (
                  <button
                    type="button"
                    onClick={(event) => { event.stopPropagation(); setPreviewImage(true); }}
                    aria-label="Xem ảnh banner"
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
                <div className="flex w-[4.25rem] shrink-0 flex-col items-center justify-center rounded-lg border border-white/20 bg-white/15 px-1 py-1.5">
                  <span className="text-caption font-bold uppercase leading-none text-amber-300">Giảm</span>
                  <span className="mt-0.5 max-w-full truncate text-sm font-bold leading-none">{formatStubDiscount(slide)}</span>
                </div>
                <div className="min-w-0 flex-1">
                  {slide.popupDescription ? (
                    <p className="line-clamp-3 text-caption leading-4 text-white/85">{slide.popupDescription}</p>
                  ) : (
                    <p className="text-caption leading-4 text-white/85">Ưu đãi MoveVN đang diễn ra.</p>
                  )}
                  <p className="mt-1 text-caption font-semibold text-white/70">
                    Áp dụng cho {vehicleLabel ? vehicleLabel.toLocaleLowerCase("vi") : "tất cả xe"}.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {code && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-brand-300 bg-brand-50/70 px-3 py-2 dark:border-brand-500/30 dark:bg-brand-500/10">
              <div className="min-w-0">
                <p className="text-caption font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">Mã ưu đãi</p>
                <p className="truncate font-mono text-sm font-bold tracking-[0.12em] text-text-primary dark:text-white">{code}</p>
              </div>
              <button
                type="button"
                onClick={copyCode}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-caption font-bold text-white transition hover:bg-brand-700"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Đã sao chép" : "Sao chép"}
              </button>
            </div>
          )}

          {usagePercent !== null && (
            <div>
              <div className="mb-1 flex items-center justify-between text-caption font-semibold text-text-muted">
                <span>Đã dùng {Math.round(usagePercent)}%</span>
                <span className="text-brand-700 dark:text-brand-300">
                  {slide.usageCount?.toLocaleString("vi-VN")}/{slide.maxUsageCount?.toLocaleString("vi-VN")} lượt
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
                <CalendarDays className="h-3 w-3" /> Thời hạn
              </span>
              <span className="mt-0.5 block text-caption font-bold leading-4 text-text-primary dark:text-text-primary">
                {endLabel ? `Đến ${endLabel}` : startLabel ? `Từ ${startLabel}` : "Không giới hạn"}
              </span>
            </div>
            <div className="rounded-lg border border-ui-border bg-surface-base p-2.5">
              <span className="flex items-center gap-1 text-caption font-medium text-text-muted">
                <Car className="h-3 w-3" /> Phương tiện
              </span>
              <span className="mt-0.5 block text-caption font-bold leading-4 text-text-primary dark:text-text-primary">
                {vehicleLabel ?? "Tất cả xe"}
              </span>
            </div>
          </div>

          <div>
            <h3 className="flex items-center gap-1.5 text-caption font-bold uppercase tracking-wider text-text-primary dark:text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-500" /> Điều kiện áp dụng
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
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-ui-border bg-surface-base px-4 py-3 dark:border-ui-border dark:bg-surface-modal">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-ui-border bg-surface-card px-3.5 py-2 text-xs font-semibold text-text-secondary transition hover:bg-surface-subtle dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary"
          >
            Đóng
          </button>
          {hasPromotion && (
            <button
              type="button"
              onClick={handleCtaClick}
              disabled={claimed}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-white shadow-sm transition active:scale-[0.99]",
                claimed ? "bg-emerald-600" : "bg-brand-600 hover:bg-brand-700",
              )}
            >
              {claimed ? (
                <>Đang mở... <Check className="h-3.5 w-3.5 animate-pulse" /></>
              ) : (
                <><Clock3 className="h-3.5 w-3.5" /> {slide.popupCtaLabel || "Săn voucher ngay"}</>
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
