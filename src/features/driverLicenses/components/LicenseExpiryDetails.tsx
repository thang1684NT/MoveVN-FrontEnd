import { useTranslation } from "react-i18next";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { formatLicenseDate, getLicenseExpiryState, type LicenseExpiryInfo } from "../driverLicenseExpiry";

export default function LicenseExpiryDetails({ license, issueDate }: { license?: LicenseExpiryInfo | null; issueDate?: string | null }) {
  const { t } = useTranslation("accountVerification");
  const state = getLicenseExpiryState(license);
  return (
    <div className="space-y-2 rounded-md border border-ui-border bg-surface-base p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-text-muted">{t("licenseExpiry.state")}</span>
        <StatusBadge tone={state === "Expired" ? "rose" : state === "ExpiringSoon" || state === "Unknown" ? "amber" : "emerald"}>{t(`licenseExpiry.${state}`)}</StatusBadge>
      </div>
      <dl className="grid gap-2 sm:grid-cols-2">
        <div><dt className="text-xs text-text-muted">{t("licenseExpiry.issueDate")}</dt><dd className="font-medium text-text-primary">{formatLicenseDate(issueDate)}</dd></div>
        <div><dt className="text-xs text-text-muted">{t("licenseExpiry.expiryDate")}</dt><dd className="font-medium text-text-primary">{state === "Unlimited" ? t("licenseExpiry.Unlimited") : formatLicenseDate(license?.licenseExpiryDate ?? license?.expiryDate)}</dd></div>
      </dl>
      {state === "Expired" ? <p className="text-xs text-rose-700">{t("licenseExpiry.testHint")}</p> : null}
    </div>
  );
}
