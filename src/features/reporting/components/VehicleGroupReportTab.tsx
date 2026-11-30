import { Trans, useTranslation } from "react-i18next";
import { getVehicleExplorer } from "../reportService";
import type { ReportFilters } from "../types";
import { useReportExplorer } from "../useReportExplorer";
import { ExplorerState } from "./ExplorerCommon";
import VehicleGroupReport from "./VehicleGroupReport";

export default function VehicleGroupReportTab({ filters }: { filters: ReportFilters }) {
  const { t } = useTranslation("reporting");
  const result = useReportExplorer(getVehicleExplorer, { ...filters, page: 1, pageSize: 1 });
  return <div className="space-y-5" aria-busy={result.loading}>
    <p className="rounded-md bg-surface-subtle p-4 text-sm text-text-secondary">
      <Trans t={t} i18nKey="vehicleReport.summary" components={{ strong: <strong /> }} />
    </p>
    <ExplorerState {...result} />
    {result.data && <VehicleGroupReport filters={filters} brands={result.data.brands} models={result.data.models}
      variants={result.data.variants} types={result.data.types} loading={result.loading} />}
  </div>;
}
