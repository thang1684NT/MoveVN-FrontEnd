import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import ReportExportLink from "@/features/reportCenter/components/ReportExportLink";
import { Car, CalendarCheck, CircleParking } from "lucide-react";
import Button from "@/components/common/Button";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatCard from "@/components/dashboard/StatCard";
import { getVehicleExplorer } from "../reportService";
import { useReportExplorer } from "../useReportExplorer";
import { reportLabels, vehicleReportLabels } from "../reportUtils";
import type { ReportFilters } from "../types";
import { EmptyExplorerRow, ExplorerPagination, ExplorerState, ExplorerTable, explorerControl } from "./ExplorerCommon";
import ExplorerSeries from "./ExplorerSeries";

const vehicleCell = "px-4 py-3 align-middle text-center text-sm tabular-nums";

export default function VehicleReportTab({ filters }: { filters: ReportFilters }) {
  const { t } = useTranslation("reporting");
  const [page, setPage] = useState(1);
  const [keyword, setKeyword] = useState("");
  const [search, setSearch] = useState("");
  const [onlyWithoutBookings, setOnlyWithoutBookings] = useState(false);
  const result = useReportExplorer(getVehicleExplorer, { ...filters, page, pageSize: 10, keyword: search, onlyWithoutBookings });
  const data = result.data;
  return <div className="space-y-5" aria-busy={result.loading}>
    <p className="rounded-md bg-surface-subtle p-4 text-sm text-text-secondary"><Trans t={t} i18nKey="vehicleReport.summary" components={{ strong: <strong /> }} /></p>
    <ExplorerState {...result} />
    {data && <>
      <div className="grid gap-4 sm:grid-cols-3"><StatCard label={t("vehicleReport.total")} value={data.totalVehicles} icon={Car} description={t("vehicleReport.totalDescription")} /><StatCard label={t("vehicleReport.withBookings")} value={data.vehiclesWithBookings} icon={CalendarCheck} tone="emerald" /><StatCard label={t("vehicleReport.withoutBookings")} value={data.vehiclesWithoutBookings} icon={CircleParking} tone="amber" description={t("vehicleReport.withoutBookingsDescription")} /></div>
      <ExplorerSeries title={t("vehicleReport.chartTitle")} firstLabel={t("vehicleReport.chartFirstLabel")} secondLabel={t("vehicleReport.chartSecondLabel")} points={data.daily.map(point => ({ date: point.date, first: point.vehiclesWithBookings, second: point.bookings }))} />
    </>}
    <SectionPanel title={t("vehicleReport.tableTitle")} description={t("vehicleReport.tableDescription")} action={<ReportExportLink kind="vehicles" filters={filters} keyword={search} onlyWithoutBookings={onlyWithoutBookings} />}>
      <form className="mb-4 flex flex-wrap gap-3" onSubmit={event => { event.preventDefault(); setPage(1); setSearch(keyword); }}><input aria-label={t("vehicleReport.searchAria")} maxLength={100} value={keyword} onChange={event => setKeyword(event.target.value)} placeholder={t("vehicleReport.searchPlaceholder")} className={`${explorerControl} sm:max-w-sm`} /><Button type="submit">{t("vehicleReport.search")}</Button><Button type="button" variant="outline" onClick={() => { setPage(1); setKeyword(""); setSearch(""); setOnlyWithoutBookings(false); }}>{t("vehicleReport.clear")}</Button><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyWithoutBookings} onChange={event => { setOnlyWithoutBookings(event.target.checked); setPage(1); }} />{t("vehicleReport.onlyWithoutBookings")}</label></form>
      {data && !result.loading && <><ExplorerTable centered headers={[t("vehicleReport.headers.vehicleId"), t("vehicleReport.headers.vehicle"), t("vehicleReport.headers.licensePlate"), t("vehicleReport.headers.typeStatus"), t("vehicleReport.headers.bookings"), t("vehicleReport.headers.bookedDays")]}>{data.vehicles.items.map(vehicle => <tr key={vehicle.vehicleId}><td className={`${vehicleCell} whitespace-nowrap font-mono text-xs`}>#{vehicle.vehicleId}</td><td className={vehicleCell}><strong>{vehicle.vehicleName}</strong></td><td className={`${vehicleCell} whitespace-nowrap`}>{vehicle.licensePlate}</td><td className={vehicleCell}>{reportLabels[vehicle.vehicleType] ?? vehicle.vehicleType} · {vehicleReportLabels[vehicle.status] ?? vehicle.status}</td><td className={vehicleCell}>{vehicle.bookings}</td><td className={vehicleCell}>{vehicle.bookedDays}</td></tr>)}{!data.vehicles.items.length && <EmptyExplorerRow columns={6} />}</ExplorerTable><ExplorerPagination {...data.vehicles} onPage={setPage} /></>}
    </SectionPanel>
  </div>;
}
