import { useTranslation } from "react-i18next";
import { getVehicleExplorer } from "@/features/reporting/reportService";
import { validateReportFilters } from "@/features/reporting/reportUtils";
import type { ReportFilters, VehicleScopeFilters as Scope } from "@/features/reporting/types";
import { useReportExplorer } from "@/features/reporting/useReportExplorer";
import { ExplorerState } from "@/features/reporting/components/ExplorerCommon";
import VehicleScopeFilters from "@/features/reporting/components/VehicleScopeFilters";
import { resolveRange } from "../reportCenterUtils";
import type { ReportDefinition } from "../types";

function LoadedFilters({ filters, value, onChange }: { filters: ReportFilters; value: Scope; onChange: (value: Scope) => void }) {
  const { t } = useTranslation("reporting");
  const result = useReportExplorer(getVehicleExplorer, { ...filters, page: 1, pageSize: 1 });
  return <div className="space-y-3">
    <ExplorerState {...result} />
    <VehicleScopeFilters value={value} options={result.data?.filterOptions} onChange={onChange} />
    {result.data && !result.loading && !result.data.filterOptions && <p role="status" className="text-xs text-text-secondary">{t("vehicleReport.scope.unavailable")}</p>}
  </div>;
}

export default function VehicleExportFilters({ definition, onChange }: { definition: ReportDefinition; onChange: (value: Scope) => void }) {
  const { t } = useTranslation("reporting");
  const filters = { ...resolveRange(definition), granularity: definition.granularity };
  if (validateReportFilters(filters)) return <p className="text-sm text-text-secondary">{t("vehicleReport.scope.choosePeriod")}</p>;
  return <LoadedFilters filters={filters} value={definition} onChange={onChange} />;
}
