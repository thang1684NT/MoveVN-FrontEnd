import { BarChart3, ChartPie } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DonutChart } from "@/features/operations/OperationsCharts";
import { getFormatLocale } from "@/i18n/formatLocale";
import AnalyticsPanel from "./AnalyticsPanel";
import { money, revenueChannels, type OwnerAnalytics } from "./types";

const colors = ["#0284c7", "#38bdf8", "#14b8a6", "#fbbf24"];

export default function OwnerCashCharts({ report }: { report: OwnerAnalytics }) {
  const { t } = useTranslation("owner");
  const revenue = report.summary.revenue;
  const walletLabel = t("analytics.income.wallet");
  const directLabel = t("analytics.income.direct");
  const slices = revenue ? [
    { key: "walletRental", label: t("analytics.income.walletRental"), value: revenueChannels(revenue).walletRental, color: colors[0] },
    { key: "walletSurcharge", label: t("analytics.revenue.walletSurcharge"), value: revenue.walletSurcharge, color: colors[1] },
    { key: "directRental", label: t("analytics.income.directRental"), value: revenue.directRental, color: colors[2] },
    { key: "externalSurcharge", label: t("analytics.income.externalSurcharge"), value: revenue.externalSurcharge, color: colors[3] },
  ] : [];
  const vehicles = report.topIncomeVehicles.flatMap(vehicle => vehicle.revenue ? [{
    ...vehicle, amounts: [revenueChannels(vehicle.revenue).wallet, vehicle.revenue.direct], total: vehicle.revenue.afterFee,
  }] : []);
  const min = Math.min(0, ...vehicles.map(vehicle => vehicle.amounts.reduce((sum, amount) => sum + Math.min(0, amount), 0)));
  const max = Math.max(1, ...vehicles.map(vehicle => vehicle.amounts.reduce((sum, amount) => sum + Math.max(0, amount), 0)));
  const position = (amount: number) => (amount - min) / (max - min) * 100;
  const signed = slices.some(slice => slice.value < 0);
  const formatTotal = (amount: number) => new Intl.NumberFormat(getFormatLocale(), {
    style: "currency", currency: "VND", notation: "compact", maximumFractionDigits: 1,
  }).format(amount);

  return <div className="grid gap-4 xl:grid-cols-2">
    <AnalyticsPanel icon={ChartPie} tone="teal" title={t("analytics.cashCharts.composition")}
      description={t("analytics.cashCharts.compositionDescription")}>
      {slices.some(slice => slice.value !== 0) ? signed ? <>
        <dl className="divide-y divide-ui-border">{slices.map(slice => <div key={slice.key} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
          <dt className="text-text-secondary">{slice.label}</dt><dd className="font-semibold tabular-nums">{money(slice.value)}</dd>
        </div>)}</dl>
        <p className="mt-3 text-xs text-text-muted">{t("analytics.cash.signedComposition")}</p>
      </> : <DonutChart data={slices} totalLabel={t("analytics.income.total")} formatValue={money} formatTotal={formatTotal} vertical />
        : <p className="py-12 text-center text-sm text-text-muted">{t("analytics.cashCharts.empty")}</p>}
    </AnalyticsPanel>
    <AnalyticsPanel icon={BarChart3} tone="sky" title={t("analytics.cashCharts.vehicles")}
      description={t("analytics.cashCharts.vehiclesDescription")}>
      {vehicles.length ? <>
        <ul className="space-y-4">{vehicles.map(vehicle => <li key={vehicle.vehicleId} className="min-w-0">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <div className="min-w-0"><p className="break-words font-semibold">{vehicle.name}</p><p className="text-xs text-text-muted">{vehicle.licensePlate}</p></div>
            <strong className="whitespace-nowrap tabular-nums">{money(vehicle.total)}</strong>
          </div>
          <div role="img" aria-label={`${vehicle.name}: ${walletLabel} ${money(vehicle.amounts[0])}; ${directLabel} ${money(vehicle.amounts[1])}`}
            className="relative h-3 overflow-hidden rounded bg-surface-subtle">
            {vehicle.amounts.map((amount, index) => {
              const before = vehicle.amounts.slice(0, index).reduce((sum, value) => Math.sign(value) === Math.sign(amount) ? sum + value : sum, 0);
              return <span key={index} aria-hidden="true" className="absolute inset-y-0" style={{
                left: `${position(Math.min(before, before + amount))}%`, width: `${Math.abs(amount) / (max - min) * 100}%`,
                background: index === 0 ? colors[0] : colors[2],
              }} />;
            })}
            {min < 0 && <span aria-hidden="true" className="absolute inset-y-0 w-px bg-ui-border-strong" style={{ left: `${position(0)}%` }} />}
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-2 text-xs text-text-secondary">
            {[walletLabel, directLabel].map((label, index) => <div key={label}><dt>{label}</dt><dd className="mt-0.5 font-medium tabular-nums text-text-primary">{money(vehicle.amounts[index])}</dd></div>)}
          </dl>
        </li>)}</ul>
        <ul className="mt-4 flex flex-wrap gap-4 border-t border-ui-border pt-3 text-xs text-text-secondary">
          {[walletLabel, directLabel].map((label, index) => <li key={label} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: index === 0 ? colors[0] : colors[2] }} aria-hidden="true" />{label}</li>)}
        </ul>
      </> : <p className="py-12 text-center text-sm text-text-muted">{t("analytics.cashCharts.empty")}</p>}
    </AnalyticsPanel>
  </div>;
}
