import { FileSpreadsheet } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import type { ReportFilters, VehicleScopeFilters } from "@/features/reporting/types";
import type { ReportKindId } from "../types";

export default function ReportExportLink({ kind, filters, keyword = "", status = "", onlyWithoutBookings = false, vehicleScope }: {
  kind: ReportKindId; filters: ReportFilters; keyword?: string; status?: string; onlyWithoutBookings?: boolean; vehicleScope?: VehicleScopeFilters;
}) {
  const { t } = useTranslation("reporting");
  const location = useLocation();
  const root = location.pathname.startsWith("/staff/") ? "/staff/reports" : "/admin/reports";
  const query = new URLSearchParams({ ...filters, kind });
  if (keyword) query.set("keyword", keyword);
  if (status) query.set("status", status);
  if (onlyWithoutBookings) query.set("onlyWithoutBookings", "true");
  if (kind === "vehicles" && vehicleScope) Object.entries(vehicleScope).forEach(([key, value]) => { if (value) query.set(key, String(value)); });
  return <Link to={`${root}/exports?${query}`} className="inline-flex min-h-9 items-center justify-center gap-2 rounded-md border border-ui-border bg-surface-card px-3 py-2 text-sm font-semibold text-text-primary shadow-sm transition hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"><FileSpreadsheet className="h-4 w-4" />{t("exportLink.label")}</Link>;
}
