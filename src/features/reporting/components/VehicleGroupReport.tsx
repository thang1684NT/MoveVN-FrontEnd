import { useState } from "react";
import { Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import { ReportDropdown as FormDropdown } from "./ReportDropdown";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { downloadCsv } from "@/features/finance/csv";
import { getFormatLocale } from "@/i18n/formatLocale";
import { moneyFormat, numberFormat, reportLabels } from "../reportUtils";
import type { ReportFilters, VehicleUsageSummary } from "../types";
import { EmptyExplorerRow, ExplorerPagination, ExplorerTable, explorerCell } from "./ExplorerCommon";
import VehicleGroupCharts from "./VehicleGroupCharts";

type Group = "brands" | "models" | "variants" | "types";
type Metric = "bookings" | "bookedDays" | "bookingValue";
type Props = { filters: ReportFilters; brands?: VehicleUsageSummary[]; models?: VehicleUsageSummary[];
  variants?: VehicleUsageSummary[]; types?: VehicleUsageSummary[]; loading: boolean };
const pageSize = 10;

export default function VehicleGroupReport({ filters, brands, models, variants, types, loading }: Props) {
  const { t } = useTranslation("reporting");
  const [group, setGroup] = useState<Group>("brands");
  const [metric, setMetric] = useState<Metric>("bookings");
  const [page, setPage] = useState(1);
  const data = { brands, models, variants, types }[group];
  function label(row: VehicleUsageSummary) {
    if (group === "types") return reportLabels[row.key] ?? row.name;
    if (group === "models") return [row.brandName, row.name].filter(Boolean).join(" · ");
    if (group === "variants") return [row.brandName, row.modelName, row.name || t("vehicleReport.groups.unspecifiedVariant")].filter(Boolean).join(" · ");
    return row.name;
  }
  const sorted = [...(data ?? [])].sort((a, b) => b[metric] - a[metric]
    || label(a).localeCompare(label(b), getFormatLocale()) || a.key.localeCompare(b.key));
  const currentPage = Math.min(page, Math.max(1, Math.ceil(sorted.length / pageSize)));
  const headers = [
    t("vehicleReport.groups.rank"), t(`vehicleReport.groups.${{ brands: "brand", models: "model", variants: "variant", types: "type" }[group]}`),
    t("vehicleReport.groups.vehicleCount"), t("vehicleReport.withBookings"),
    t("vehicleReport.headers.bookings"), t("vehicleReport.headers.bookedDays"), t("vehicleReport.groups.bookingValue"),
  ];

  function exportCsv() {
    const rows: (string | number)[][] = [[t("vehicleReport.groups.fromDate"), t("vehicleReport.groups.toDate"), ...headers]];
    sorted.forEach((row, index) => {
      const name = label(row);
      const safeName = /^\s*[=+@\-\t\r]/.test(name) ? `'${name}` : name;
      rows.push([filters.fromDate, filters.toDate, index + 1, safeName, row.vehicleCount,
        row.vehiclesWithBookings, row.bookings, row.bookedDays, row.bookingValue]);
    });
    downloadCsv(`movevn-vehicle-${group}-${filters.fromDate}-${filters.toDate}.csv`, rows);
  }

  return <SectionPanel title={t("vehicleReport.groups.title")} description={t("vehicleReport.groups.description")}
    action={<Button type="button" variant="outline" size="sm" disabled={loading || !sorted.length} onClick={exportCsv}>
      <Download size={16} aria-hidden="true" />{t("vehicleReport.groups.export")}
    </Button>}>
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div role="group" aria-label={t("vehicleReport.groups.groupBy")} className="flex flex-wrap gap-2">
        {(["brands", "models", "variants", "types"] as const).map(value => <Button key={value} type="button" size="sm"
          variant={group === value ? "primary" : "outline"} aria-pressed={group === value}
          onClick={() => { setGroup(value); setPage(1); }}>{t(`vehicleReport.groups.${value}`)}</Button>)}
      </div>
      <label className="flex w-full flex-col gap-1.5 text-sm text-text-secondary sm:w-auto sm:min-w-56">
        {t("vehicleReport.groups.sortBy")}
        <FormDropdown aria-label={t("vehicleReport.groups.sortBy")} className="!mt-0" value={metric} onChange={value => { setMetric(value as Metric); setPage(1); }}
          options={(["bookings", "bookedDays", "bookingValue"] as const).map(value => ({ value, label: t(`vehicleReport.groups.sort.${value}`) }))} />
      </label>
    </div>
    {loading ? <p role="status" className="p-4 text-sm text-text-secondary">{t("explorer.loading")}</p>
      : !data ? <p role="status" className="rounded-md bg-surface-subtle p-4 text-sm text-text-secondary">{t("vehicleReport.groups.unavailable")}</p> : <>
      {sorted.length > 0 && <VehicleGroupCharts key={`${group}-${metric}`} items={sorted} metric={metric} label={label} />}
      <ExplorerTable headers={headers} rightAlignedHeaders={headers.slice(2)} centeredHeaders={[headers[0]]}>
        {sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize).map((row, index) => <tr key={row.key}>
          <td className={`${explorerCell} text-center text-text-secondary`}>{(currentPage - 1) * pageSize + index + 1}</td>
          <td className={`${explorerCell} font-medium`}>{label(row)}</td>
          <td className={`${explorerCell} text-right`}>{numberFormat.format(row.vehicleCount)}</td>
          <td className={`${explorerCell} text-right`}>{numberFormat.format(row.vehiclesWithBookings)}</td>
          <td className={`${explorerCell} text-right`}>{numberFormat.format(row.bookings)}</td>
          <td className={`${explorerCell} text-right`}>{numberFormat.format(row.bookedDays)}</td>
          <td className={`${explorerCell} text-right`}>{moneyFormat.format(row.bookingValue)}</td>
        </tr>)}
        {!sorted.length && <EmptyExplorerRow columns={headers.length} />}
      </ExplorerTable>
      <ExplorerPagination page={currentPage} pageSize={pageSize} totalCount={sorted.length} onPage={setPage} />
    </>}
    <p className="mt-4 text-xs leading-5 text-text-secondary">{t("vehicleReport.groups.methodology")}</p>
  </SectionPanel>;
}
