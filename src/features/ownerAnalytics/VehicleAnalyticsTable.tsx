import { useTranslation } from "react-i18next";
import { money, number, percent, revenueChannels, type VehicleAnalytics } from "./types";

export default function VehicleAnalyticsTable({ items, system, onSelect }: {
  items: VehicleAnalytics[]; system: boolean; onSelect: (id: number) => void;
}) {
  const { t } = useTranslation("owner");
  const cell = "px-3 py-4 text-center text-sm";
  const income = (vehicle: VehicleAnalytics) => system ? money(vehicle.totalReceived) : vehicle.revenue ? money(vehicle.revenue.afterFee) : "—";
  const wallet = (vehicle: VehicleAnalytics) => system ? money(vehicle.walletIncome) : vehicle.revenue ? money(revenueChannels(vehicle.revenue).wallet) : "—";
  return <>
    <div className="mt-4 hidden xl:block"><table className="w-full"><thead className="border-b border-ui-border text-xs text-text-secondary"><tr>
      {["analytics.table.vehicle", "analytics.table.confirmedBookings", "analytics.table.completed", system ? "analytics.metrics.totalReceived" : "analytics.income.total", ...(system ? ["analytics.table.platformFee"] : []), "analytics.table.disputes", "analytics.table.rentalCalendar", "analytics.table.rating", "analytics.table.actions"].map(h => <th key={h} className="px-2 py-3 text-center font-semibold">{t(h)}</th>)}
    </tr></thead><tbody className="divide-y divide-ui-border">{items.map(v => <tr key={v.vehicleId}>
      <td className={cell}><button type="button" onClick={() => onSelect(v.vehicleId)} className="text-left font-semibold text-brand-700">{v.name}<span className="mt-1 block text-xs font-normal text-text-secondary">{v.licensePlate} · #{v.vehicleId}</span></button></td>
      <td className={cell}>{v.confirmedBookings}<span className="mt-1 block text-xs text-text-secondary">{t("analytics.table.requests", { count: v.bookingsCreated })}</span></td>
      <td className={cell}>{v.completedTrips}</td><td className={cell + " whitespace-nowrap font-semibold tabular-nums text-brand-700"}>{income(v)}<span className="mt-1 block text-xs font-normal text-text-secondary">{t("analytics.table.walletPart", { amount: wallet(v) })}</span>{!system && <span className="mt-1 block text-xs font-normal text-text-secondary">{t("analytics.table.directPart", { amount: v.revenue ? money(v.revenue.direct) : "—" })}</span>}</td>
      {system && <td className={cell + " whitespace-nowrap font-semibold tabular-nums text-emerald-700"}>{money(v.platformRevenue)}</td>}
      <td className={cell}><button type="button" onClick={() => onSelect(v.vehicleId)} className="rounded-lg bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-700">{t("analytics.table.records", { count: v.disputesCreated })}</button><span className="mt-1 block text-xs text-text-secondary">{t("analytics.table.open", { count: v.openDisputes })}</span></td>
      <td className={cell}>{percent(v.utilizationRate)}<span className="mt-1 block text-xs text-text-secondary">{t("analytics.table.days", { booked: v.bookedDays, fleet: v.fleetDays })}</span></td>
      <td className={cell}>{v.averageRating === null ? "—" : number(v.averageRating) + " ★"}<span className="mt-1 block text-xs text-text-secondary">{t("analytics.table.reviews", { count: v.reviewCount })}</span></td>
      <td className={cell}><button type="button" onClick={() => onSelect(v.vehicleId)} className="whitespace-nowrap font-semibold text-brand-700">{t("analytics.table.details")}</button></td>
    </tr>)}</tbody></table></div>
    <div className="mt-4 grid gap-3 md:grid-cols-2 xl:hidden">{items.map(v => <div key={v.vehicleId} className="rounded-xl border border-ui-border p-4">
      <button type="button" onClick={() => onSelect(v.vehicleId)} className="text-left text-sm font-semibold text-brand-700">{v.name}<span className="mt-1 block text-xs font-normal text-text-secondary">{v.licensePlate} · #{v.vehicleId}</span></button>
      <dl className="my-4 grid grid-cols-2 gap-3 text-xs">{[[system ? "analytics.metrics.totalReceived" : "analytics.income.total", income(v)], [system ? "analytics.table.walletIncome" : "analytics.income.wallet", wallet(v)], ...(!system ? [["analytics.income.direct", v.revenue ? money(v.revenue.direct) : "—"]] : []), ["analytics.table.confirmedBookings", t("analytics.table.mobileRequests", { confirmed: v.confirmedBookings, created: v.bookingsCreated })], ["analytics.table.disputesInPeriod", t("analytics.table.mobileDisputes", { created: v.disputesCreated, open: v.openDisputes })], ["analytics.table.rentalCalendar", t("analytics.table.days", { booked: v.bookedDays, fleet: v.fleetDays })], ["analytics.table.rating", v.averageRating === null ? t("analytics.table.noRating") : `${number(v.averageRating)}/5`], ...(system ? [["analytics.table.platformFee", money(v.platformRevenue)]] : [])].map(([label, value]) => <div key={label}><dt className="text-text-secondary">{t(label)}</dt><dd className="mt-1 font-semibold text-text-primary">{value}</dd></div>)}</dl>
      <button type="button" onClick={() => onSelect(v.vehicleId)} className="text-sm font-semibold text-brand-700">{t("analytics.table.viewDetails")}</button>
    </div>)}</div>
  </>;
}
