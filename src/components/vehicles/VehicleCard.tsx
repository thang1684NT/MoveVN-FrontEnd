import { Bike, Car, Heart, MapPin, ShieldCheck, Sparkles, Star } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { VehicleListItemResponse } from "@/features/vehicles/types";

type VehicleCardProps = {
  vehicle: VehicleListItemResponse;
  onOpen: () => void;
  onBook: () => void;
  bookLabel: string;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  favoriteLoading?: boolean;
};

const currencyFormatterByLocale: Record<string, Intl.NumberFormat> = {};

function getCurrencyFormatter(locale: string) {
  currencyFormatterByLocale[locale] ??= new Intl.NumberFormat(locale);
  return currencyFormatterByLocale[locale];
}

function formatCurrency(
  price: number | null | undefined,
  contactLabel: string,
  locale: string,
  symbol: string,
) {
  return Number.isFinite(price) && Number(price) > 0
    ? `${getCurrencyFormatter(locale).format(Number(price))}${symbol}`
    : contactLabel;
}

function getPositivePrice(price: number | null | undefined) {
  return Number.isFinite(price) && Number(price) > 0 ? Number(price) : null;
}

function formatLocation(areaName: string | null, updatingLabel: string) {
  if (!areaName?.trim()) return updatingLabel;
  const [province, ...localParts] = areaName.split(" - ").map((part) => part.trim()).filter(Boolean);
  return localParts.length > 0 ? `${localParts.join(", ")}, ${province}` : province;
}

function getVehicleTitle(vehicle: VehicleListItemResponse) {
  return [vehicle.brandName, vehicle.modelName, vehicle.year].filter(Boolean).join(" ");
}

function getStatusLabel(vehicle: VehicleListItemResponse, newLabel: string, featuredLabel: string) {
  const createdAt = new Date(vehicle.createdAt);
  const ageInDays = Number.isNaN(createdAt.getTime())
    ? Number.POSITIVE_INFINITY
    : (Date.now() - createdAt.getTime()) / 86_400_000;

  if (ageInDays >= 0 && ageInDays <= 30) return newLabel;
  if (vehicle.averageRating >= 4.5 && vehicle.reviewCount > 0) return featuredLabel;
  return null;
}

function formatDistance(distanceKm: number | null | undefined, formatMeters: (v: number) => string, formatKm: (v: string) => string) {
  if (distanceKm == null || !Number.isFinite(distanceKm)) return null;
  if (distanceKm < 1) return formatMeters(Math.round(distanceKm * 1000));
  return formatKm(distanceKm.toFixed(distanceKm < 10 ? 1 : 0));
}

export default function VehicleCard({
  vehicle,
  onOpen,
  onBook,
  bookLabel,
  isFavorite = false,
  onToggleFavorite,
  favoriteLoading = false,
}: VehicleCardProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN";
  const currencySymbol = t("currencySymbol");
  const [imageFailed, setImageFailed] = useState(false);
  const title = getVehicleTitle(vehicle);
  const statusLabel = getStatusLabel(vehicle, t("new"), t("featuredBadge"));
  const hasRating = vehicle.averageRating > 0 && vehicle.reviewCount > 0;
  const distanceLabel = formatDistance(
    vehicle.distanceKm,
    (value) => t("distanceMeters", { value }),
    (value) => t("distanceKm", { value }),
  );
  const VehicleIcon = vehicle.vehicleType === "Car" ? Car : Bike;
  const totalPrice = getPositivePrice(vehicle.totalDynamicPrice) ?? getPositivePrice(vehicle.pricePerDay);
  const avgPrice = getPositivePrice(vehicle.averageDailyPrice) ?? getPositivePrice(vehicle.pricePerDay);
  const days = vehicle.rentalDays || 1;
  const locationLabel = formatLocation(vehicle.areaName, t("areaUpdating"));
  const totalPriceLabel = formatCurrency(totalPrice, t("contact"), locale, currencySymbol);
  const avgPriceLabel = formatCurrency(avgPrice, t("contact"), locale, currencySymbol);

  return (
    <article className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-ui-border bg-surface-card shadow-sm [contain-intrinsic-size:auto_340px] [content-visibility:auto] hover:border-brand-200 hover:shadow-md dark:border-ui-border dark:bg-surface-card dark:hover:border-brand-500/40">
      {onToggleFavorite ? (
        <button
          type="button"
          disabled={favoriteLoading}
          onClick={onToggleFavorite}
          aria-label={isFavorite ? t("unfavoriteVehicle", { title }) : t("favoriteVehicle", { title })}
          className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/80 bg-surface-card text-text-muted shadow-sm hover:text-rose-500 disabled:cursor-wait disabled:opacity-60 dark:border-ui-border dark:bg-surface-base"
        >
          <Heart className={`h-4.5 w-4.5 ${isFavorite ? "fill-rose-500 text-rose-500" : ""}`} />
        </button>
      ) : null}
      <button
        type="button"
        onClick={onOpen}
        className="relative block aspect-video w-full overflow-hidden bg-surface-subtle text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-500 dark:bg-surface-hover"
        aria-label={t("viewDetails", { title })}
      >
        {vehicle.featuredImage && !imageFailed ? (
          <img
            src={vehicle.featuredImage}
            alt={title}
            loading="lazy"
            decoding="async"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-100 to-slate-200/70 text-text-muted dark:from-surface-hover dark:to-surface-elevated dark:text-text-muted">
            <VehicleIcon className="h-11 w-11" />
            <span className="text-xs">{t("noImage")}</span>
          </span>
        )}

        {statusLabel ? (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-surface-card px-2.5 py-1 text-xs font-medium text-text-primary shadow-sm dark:border-ui-border dark:bg-surface-base dark:text-white">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {statusLabel}
          </span>
        ) : null}
      </button>

      <div className="flex flex-1 flex-col p-3.5">
        <div className="mb-2.5 min-h-7">
          {!vehicle.securityRequiresDeposit ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              {t("noDeposit")}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onOpen}
          className="block w-full truncate text-left text-base font-bold text-text-primary transition-colors hover:text-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-white dark:hover:text-brand-300"
          title={title}
        >
          {title}
        </button>

        <div className="mt-1.5 flex min-h-6 flex-wrap items-center gap-2 text-xs text-text-muted dark:text-text-muted">
          {vehicle.variantName ? (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-subtle px-2 py-1 dark:bg-surface-card/[0.06]">
              <VehicleIcon className="h-3.5 w-3.5" />
              {vehicle.variantName}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-subtle px-2 py-1 dark:bg-surface-card/[0.06]">
              <VehicleIcon className="h-3.5 w-3.5" />
              {vehicle.vehicleType === "Car" ? t("car") : t("motorbike")}
            </span>
          )}
        </div>

        <p className="mt-2.5 flex items-center gap-2 text-sm text-text-muted dark:text-text-muted" title={locationLabel}>
          <MapPin className="h-4 w-4 shrink-0 text-brand-500" />
          <span className="truncate">{distanceLabel ? `${distanceLabel} - ${locationLabel}` : locationLabel}</span>
        </p>

        <div className="mt-auto border-t border-ui-border pt-3 dark:border-ui-border">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0 text-xs text-text-muted dark:text-text-muted">
              {hasRating ? (
                <span className="flex items-center gap-1.5">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  <strong className="font-semibold text-text-primary dark:text-text-primary">
                    {vehicle.averageRating.toFixed(1)}
                  </strong>
                  <span>({t("reviewsCount", { count: vehicle.reviewCount })})</span>
                </span>
              ) : (
                <span>{t("noReviews")}</span>
              )}
            </div>

            <p className="shrink-0 text-right text-lg font-bold leading-tight tabular-nums text-[color:var(--color-action)] dark:text-brand-300">
              {totalPriceLabel}
              {totalPrice && totalPrice > 0 ? (
                <span className="block text-xs font-medium text-text-muted dark:text-text-muted">
                  {t("rentalDaysSummary", { days, price: avgPriceLabel })}
                </span>
              ) : null}
            </p>
          </div>

          <button
            type="button"
            onClick={onBook}
            className="ui-primary mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 !rounded-xl px-4 py-2 text-sm font-semibold transition-[background-color,box-shadow] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            aria-label={`${bookLabel} ${title}`}
          >
            {bookLabel}
          </button>
        </div>
      </div>
    </article>
  );
}
