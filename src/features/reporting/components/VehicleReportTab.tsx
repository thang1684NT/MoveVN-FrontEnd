import { useState } from "react";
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
  const [page, setPage] = useState(1);
  const [keyword, setKeyword] = useState("");
  const [search, setSearch] = useState("");
  const [onlyWithoutBookings, setOnlyWithoutBookings] = useState(false);
  const result = useReportExplorer(getVehicleExplorer, { ...filters, page, pageSize: 10, keyword: search, onlyWithoutBookings });
  const data = result.data;
  return <div className="space-y-5" aria-busy={result.loading}>
    <p className="rounded-md bg-surface-subtle p-4 text-sm text-text-secondary">Khai thác tính theo <strong>thời gian thuê giao với kỳ đã chọn</strong>, gồm booking Đã duyệt/Đã cọc/Đã xác nhận/Đang chạy/Hoàn tất. Loại đơn chờ duyệt, hủy, từ chối. Mỗi xe chỉ tính một lần trong một ngày dù có nhiều booking.</p>
    <ExplorerState {...result} />
    {data && <>
      <div className="grid gap-4 sm:grid-cols-3"><StatCard label="Tổng xe trong phạm vi" value={data.totalVehicles} icon={Car} description="Xe được tạo trước cuối kỳ, gồm mọi trạng thái" /><StatCard label="Xe có booking" value={data.vehiclesWithBookings} icon={CalendarCheck} tone="emerald" /><StatCard label="Xe chưa có booking" value={data.vehiclesWithoutBookings} icon={CircleParking} tone="amber" description="Chưa có đơn hợp lệ giao với kỳ này" /></div>
      <ExplorerSeries title="Xe có booking theo ngày" firstLabel="Số xe có booking" secondLabel="Số booking" points={data.daily.map(point => ({ date: point.date, first: point.vehiclesWithBookings, second: point.bookings }))} />
    </>}
    <SectionPanel title="Số booking từng xe" description="Số booking hợp lệ giao với kỳ. Ngày khai thác là số ngày có booking, được giới hạn trong kỳ." action={<ReportExportLink kind="vehicles" filters={filters} keyword={search} onlyWithoutBookings={onlyWithoutBookings} />}>
      <form className="mb-4 flex flex-wrap gap-3" onSubmit={event => { event.preventDefault(); setPage(1); setSearch(keyword); }}><input aria-label="Tìm xe báo cáo" maxLength={100} value={keyword} onChange={event => setKeyword(event.target.value)} placeholder="Tên xe hoặc biển số…" className={`${explorerControl} sm:max-w-sm`} /><Button type="submit">Tìm kiếm</Button><Button type="button" variant="outline" onClick={() => { setPage(1); setKeyword(""); setSearch(""); setOnlyWithoutBookings(false); }}>Xóa lọc</Button><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyWithoutBookings} onChange={event => { setOnlyWithoutBookings(event.target.checked); setPage(1); }} />Chỉ xe chưa có booking</label></form>
      {data && !result.loading && <><ExplorerTable centered headers={["Mã xe", "Xe", "Biển số", "Loại / Trạng thái", "Số booking", "Ngày khai thác"]}>{data.vehicles.items.map(vehicle => <tr key={vehicle.vehicleId}><td className={`${vehicleCell} whitespace-nowrap font-mono text-xs`}>#{vehicle.vehicleId}</td><td className={vehicleCell}><strong>{vehicle.vehicleName}</strong></td><td className={`${vehicleCell} whitespace-nowrap`}>{vehicle.licensePlate}</td><td className={vehicleCell}>{reportLabels[vehicle.vehicleType] ?? vehicle.vehicleType} · {vehicleReportLabels[vehicle.status] ?? vehicle.status}</td><td className={vehicleCell}>{vehicle.bookings}</td><td className={vehicleCell}>{vehicle.bookedDays}</td></tr>)}{!data.vehicles.items.length && <EmptyExplorerRow columns={6} />}</ExplorerTable><ExplorerPagination {...data.vehicles} onPage={setPage} /></>}
    </SectionPanel>
  </div>;
}
