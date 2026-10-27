import { money, number, percent, type VehicleAnalytics } from "./types";

export default function VehicleAnalyticsTable({ items, system, onSelect }: {
  items: VehicleAnalytics[]; system: boolean; onSelect: (id: number) => void;
}) {
  const cell = "px-3 py-4 text-center text-sm";
  return <>
    <div className="mt-4 hidden xl:block"><table className="w-full"><thead className="border-b border-ui-border text-xs text-text-secondary"><tr>
      {["Xe", "Đơn hợp lệ", "Hoàn tất", "Thu nhập chủ xe", ...(system ? ["Phí nền tảng"] : []), "Tranh chấp", "Lịch thuê", "Đánh giá", "Thao tác"].map(h => <th key={h} className="px-2 py-3 text-center font-semibold">{h}</th>)}
    </tr></thead><tbody className="divide-y divide-ui-border">{items.map(v => <tr key={v.vehicleId}>
      <td className={cell}><button type="button" onClick={() => onSelect(v.vehicleId)} className="text-left font-semibold text-brand-700">{v.name}<span className="mt-1 block text-xs font-normal text-text-secondary">{v.licensePlate} · #{v.vehicleId}</span></button></td>
      <td className={cell}>{v.confirmedBookings}<span className="mt-1 block text-xs text-text-secondary">{v.bookingsCreated} yêu cầu</span></td>
      <td className={cell}>{v.completedTrips}</td><td className={cell + " whitespace-nowrap font-semibold tabular-nums text-brand-700"}>{money(v.walletIncome)}</td>
      {system && <td className={cell + " whitespace-nowrap font-semibold tabular-nums text-emerald-700"}>{money(v.platformRevenue)}</td>}
      <td className={cell}><button type="button" onClick={() => onSelect(v.vehicleId)} className="rounded-lg bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-700">{v.disputesCreated} hồ sơ</button><span className="mt-1 block text-xs text-text-secondary">{v.openDisputes} đang xử lý</span></td>
      <td className={cell}>{percent(v.utilizationRate)}<span className="mt-1 block text-xs text-text-secondary">{v.bookedDays}/{v.fleetDays} ngày</span></td>
      <td className={cell}>{v.averageRating === null ? "—" : number(v.averageRating) + " ★"}<span className="mt-1 block text-xs text-text-secondary">{v.reviewCount} lượt</span></td>
      <td className={cell}><button type="button" onClick={() => onSelect(v.vehicleId)} className="whitespace-nowrap font-semibold text-brand-700">Chi tiết →</button></td>
    </tr>)}</tbody></table></div>
    <div className="mt-4 grid gap-3 md:grid-cols-2 xl:hidden">{items.map(v => <div key={v.vehicleId} className="rounded-xl border border-ui-border p-4">
      <button type="button" onClick={() => onSelect(v.vehicleId)} className="text-left text-sm font-semibold text-brand-700">{v.name}<span className="mt-1 block text-xs font-normal text-text-secondary">{v.licensePlate} · #{v.vehicleId}</span></button>
      <dl className="my-4 grid grid-cols-2 gap-3 text-xs">{[["Thu nhập chủ xe", money(v.walletIncome)], ["Đơn hợp lệ", `${v.confirmedBookings}/${v.bookingsCreated} yêu cầu`], ["Tranh chấp trong kỳ", `${v.disputesCreated} hồ sơ · ${v.openDisputes} đang xử lý`], ["Lịch thuê", `${v.bookedDays}/${v.fleetDays} ngày`], ["Đánh giá", v.averageRating === null ? "Chưa có" : `${number(v.averageRating)}/5`], ...(system ? [["Phí nền tảng", money(v.platformRevenue)]] : [])].map(([label, value]) => <div key={label}><dt className="text-text-secondary">{label}</dt><dd className="mt-1 font-semibold text-text-primary">{value}</dd></div>)}</dl>
      <button type="button" onClick={() => onSelect(v.vehicleId)} className="text-sm font-semibold text-brand-700">Xem thống kê chi tiết →</button>
    </div>)}</div>
  </>;
}
