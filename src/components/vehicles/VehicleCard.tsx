import { BatteryCharging, Bike, Car, Fuel, Heart, MapPin, Settings2, ShieldCheck, Sparkles, Star, UsersRound } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { VehicleListItemResponse } from "@/features/vehicles/types";
import { formatFuelType } from "@/features/vehicles/fuel";
import { formatTransmission } from "@/features/vehicles/transmission";
import { getVehicleVariantFacts } from "@/features/vehicles/variantSpecifications";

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
  const isCar = vehicle.vehicleType === "Car";
  const variantFacts = getVehicleVariantFacts(vehicle);
  const specifications = [
    {
      key: "fuel",
      label: t("common:fuel.label"),
      value: vehicle.fuelType?.trim() ? formatFuelType(vehicle.fuelType) : null,
      icon: vehicle.fuelType?.trim().toLowerCase() === "electric" ? BatteryCharging : Fuel,
    },
    ...(isCar ? [
      {
        key: "seats",
        label: t("common:vehicleSpecs.seatCount"),
        value: vehicle.seatCount != null && vehicle.seatCount > 0
          ? t("common:vehicleSpecs.seats", { count: vehicle.seatCount }) : null,
        icon: UsersRound,
      },
      {
        key: "transmission",
        label: t("common:transmission.label"),
        value: vehicle.transmission?.trim() ? formatTransmission(vehicle.transmission) : null,
        icon: Settings2,
      },
    ] : vehicle.vehicleType === "Motorbike" ? [
      {
        key: "bikeType",
        label: t("common:vehicleSpecs.bikeType"),
        value: vehicle.bikeType?.trim()
          ? variantFacts.find((fact) => fact.key === "bikeType")?.value : null,
        icon: Bike,
      },
    ] : []),
  ];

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
        {!vehicle.securityRequiresDeposit ? (
          <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full border border-emerald-100 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 shadow-sm dark:border-emerald-500/20 dark:bg-surface-card dark:text-emerald-300">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
            {t("noDeposit")}
          </span>
        ) : null}
      </button>

      <div className="flex flex-1 flex-col p-3">
        <button
          type="button"
          onClick={onOpen}
          className="block w-full truncate text-left text-base font-bold text-text-primary transition-colors hover:text-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-white dark:hover:text-brand-300"
          title={title}
        >
          {title}
        </button>

        <div className="mt-1 flex min-h-5 min-w-0 items-center gap-2 text-xs text-text-muted dark:text-text-muted">
          {vehicle.variantName ? (
            <span className="inline-flex min-w-0 items-center gap-1.5" title={vehicle.variantName}>
              <VehicleIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{vehicle.variantName}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-subtle px-2 py-1 dark:bg-surface-card/[0.06]">
              <VehicleIcon className="h-3.5 w-3.5" />
              {vehicle.vehicleType === "Car" ? t("car") : t("motorbike")}
            </span>
          )}
        </div>

        <dl className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-surface-subtle/60 px-2 py-1.5 text-[11px] text-text-secondary">
          {specifications.map(({ key, label, value, icon: Icon }) => (
            <div key={key} className="min-w-0" title={`${label}: ${value || t("common:vehicleSpecs.unknown")}`}>
              <dt className="sr-only">{label}</dt>
              <dd className="flex min-w-0 items-center gap-1 whitespace-nowrap">
                <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-brand-500" />
                <span className="truncate font-medium" aria-label={value ? undefined : t("common:vehicleSpecs.unknown")}>{value || "—"}</span>
              </dd>
            </div>
          ))}
        </dl>

        <p className="mb-2 mt-2 flex items-center gap-1.5 text-xs leading-5 text-text-secondary" title={locationLabel}>
          <MapPin className="h-4 w-4 shrink-0 text-brand-500" />
          <span className="truncate">{distanceLabel ? `${distanceLabel} - ${locationLabel}` : locationLabel}</span>
        </p>

        <div className="mt-auto border-t border-ui-border pt-2 dark:border-ui-border">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-0.5">
            <div className="flex min-h-6 min-w-0 items-center gap-1.5 text-xs text-text-secondary">
              {hasRating ? (
                <>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-50 px-1.5 py-1 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                    <Star aria-hidden="true" className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
                    <strong className="font-semibold tabular-nums">
                      {vehicle.averageRating.toFixed(1)}
                    </strong>
                  </span>
                  <span className="truncate" title={t("reviewsCount", { count: vehicle.reviewCount })} aria-label={t("reviewsCount", { count: vehicle.reviewCount })}>
                    ({vehicle.reviewCount})
                  </span>
                </>
              ) : (
                <>
                  <Star aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                  <span className="truncate text-text-muted">{t("noReviews")}</span>
                </>
              )}
            </div>

            <p className="whitespace-nowrap text-right text-base font-semibold leading-tight tabular-nums text-[color:var(--color-action)] dark:text-brand-300">
              {totalPriceLabel}
            </p>
            {totalPrice && totalPrice > 0 ? (
              <span className="col-span-2 text-right text-[11px] leading-5 text-text-muted dark:text-text-muted">
                {t("rentalDaysSummary", { days, price: avgPriceLabel })}
              </span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onBook}
            className="ui-primary mt-2 inline-flex min-h-10 w-full items-center justify-center gap-2 !rounded-lg px-3 py-2 text-sm font-semibold transition-[background-color,box-shadow] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            aria-label={`${bookLabel} ${title}`}
          >
            {bookLabel}
          </button>
        </div>
      </div>
    </article>
  );
}
