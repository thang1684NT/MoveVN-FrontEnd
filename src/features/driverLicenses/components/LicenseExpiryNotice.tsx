import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import { formatLicenseDate, getLicenseExpiryState, type LicenseExpiryInfo } from "../driverLicenseExpiry";

export default function LicenseExpiryNotice({ license, vehicleType, showRenew = true }: {
  license?: LicenseExpiryInfo | null;
  vehicleType: string;
  showRenew?: boolean;
}) {
  const { t } = useTranslation("accountVerification");
  if (!license) return null;
  const state = getLicenseExpiryState(license);
  const date = formatLicenseDate(license.licenseExpiryDate ?? license.expiryDate);
  if (state === "Valid" || state === "Unlimited") return null;
  return (
    <div role={state === "Expired" ? "alert" : "status"} className={`flex items-start gap-2 rounded-md border p-3 text-sm ${
      state === "Expired" ? "border-rose-200 bg-rose-50 text-rose-800" : "border-amber-200 bg-amber-50 text-amber-800"
    }`}>
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <p className="font-semibold">{t(`licenseExpiry.${state}`)}</p>
        <p className="mt-1 leading-6">{t(`licenseExpiry.${state === "Expired" ? date === "-" ? "bookingBlocked" : "expiredNotice" : state === "ExpiringSoon" ? "expiringNotice" : "unknownNotice"}`, {
          type: t(vehicleType === "Car" ? "driverLicense.vehicleCar" : "driverLicense.vehicleMotorbike"),
          date,
        })}</p>
        {showRenew ? <Link className="mt-2 inline-block font-semibold underline" to={`/account/verification/drivers-license?vehicleType=${encodeURIComponent(vehicleType)}`}>{t("licenseExpiry.renew")}</Link> : null}
      </div>
    </div>
  );
}
