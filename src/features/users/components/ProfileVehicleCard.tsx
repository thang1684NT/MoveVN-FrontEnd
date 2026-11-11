import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Bike, Car, MapPin } from "lucide-react";
import type { PublicProfileVehicle } from "@/features/users/services/publicUserProfileService";
import { formatCurrency } from "@/features/booking/bookingStatus";

type ProfileVehicleCardProps = {
  vehicle: PublicProfileVehicle;
  layout?: "grid" | "list";
};

export default function ProfileVehicleCard({ vehicle, layout = "grid" }: ProfileVehicleCardProps) {
  const { t } = useTranslation("profile");
  const [imageFailed, setImageFailed] = useState(false);
  const isCar = vehicle.vehicleType === "Car";
  const TypeIcon = isCar ? Car : Bike;
  const name = [vehicle.brandName, vehicle.modelName, vehicle.variantName].filter(Boolean).join(" ");
  const showImage = Boolean(vehicle.primaryImage) && !imageFailed;
  const isList = layout === "list";
  const typeLabel = vehicle.vehicleType === "Car"
    ? t("typeCar")
    : vehicle.vehicleType === "Motorbike" || vehicle.vehicleType === "Motorcycle"
      ? t("typeMotorbike")
      : t("typeVehicle");

  return (
    <Link
      to={`/vehicle/${vehicle.id}`}
      className={`animate-fadeIn group flex overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-sm transition-all hover:border-brand-300 hover:shadow-md dark:border-ui-border dark:bg-surface-card dark:hover:border-brand-700 ${
        isList ? "flex-row" : "flex-col"
      }`}
    >
      {/* Image */}
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-surface-subtle dark:bg-surface-subtle ${
          isList ? "aspect-[4/3] w-32 self-stretch sm:w-44" : "aspect-[16/10] w-full"
        }`}
      >
        {showImage ? (
          <img
            src={vehicle.primaryImage as string}
            alt={name}
            loading="lazy"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <TypeIcon
            className={`${isList ? "h-8 w-8" : "h-10 w-10"} text-slate-300 dark:text-text-disabled`}
            aria-hidden
          />
        )}
        <span className="absolute left-2 top-2 rounded-lg border border-brand-100 bg-surface-card/95 px-2 py-0.5 text-caption font-semibold text-brand-700 shadow-sm dark:border-brand-800 dark:bg-surface-card/95 dark:text-brand-300">
          {typeLabel}
        </span>
      </div>

      {/* Info */}
      <div className={`flex min-w-0 flex-1 flex-col justify-between p-4`}>
        <div className="min-w-0">
          <h3 className="truncate text-sm font-bold text-text-primary transition-colors group-hover:text-brand-700 dark:text-text-primary dark:group-hover:text-brand-300 sm:text-base">
            {name}
          </h3>
          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-text-muted dark:text-text-secondary">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-text-muted dark:text-text-muted" aria-hidden />
            <span className="truncate">
              {vehicle.year} · {vehicle.address}
            </span>
          </div>
        </div>

        <div
          className={`flex items-baseline gap-1 border-t border-ui-border pt-3 dark:border-ui-border ${
            isList ? "mt-3" : "mt-4"
          }`}
        >
          <span className="text-base font-bold text-brand-700 dark:text-brand-300">
            {formatCurrency(vehicle.pricePerDay)}
          </span>
          <span className="text-xs text-text-muted dark:text-text-muted">{t("perDay")}</span>
        </div>
      </div>
    </Link>
  );
}
