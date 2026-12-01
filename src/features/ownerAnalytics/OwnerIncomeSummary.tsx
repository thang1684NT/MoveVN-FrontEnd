import { useState } from "react";
import { ArrowLeftRight, CalendarCheck, ChevronDown, ChevronRight, Info, Wallet, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import OwnerCancellationIncomeModal from "./OwnerCancellationIncomeModal";
import OwnerIncomeComparison from "./OwnerIncomeComparison";
import { money, ownerIncome, revenueChannels, shortDate, type AnalyticsMetrics, type AnalyticsPeriod, type OwnerAnalytics, type OwnerCancellationBreakdown } from "./types";
import "./ownerIncome.css";

export default function OwnerIncomeSummary({ summary, previousSummary, comparisonPeriod, period, vehicle }: {
  summary: AnalyticsMetrics;
  previousSummary: AnalyticsMetrics;
  comparisonPeriod: AnalyticsPeriod;
  period: AnalyticsPeriod;
  vehicle?: OwnerAnalytics["vehicleOptions"][number];
}) {
  const { t } = useTranslation("owner");
  const [showCancellations, setShowCancellations] = useState(false);
  const [cancellationCache] = useState(() => new Map<string, OwnerCancellationBreakdown>());
  const revenue = summary.revenue;
  const total = ownerIncome(summary);
  const previousTotal = ownerIncome(previousSummary);
  const channels = revenue ? revenueChannels(revenue) : undefined;
  const amount = (value: number | null | undefined) => value == null || !Number.isFinite(value) ? "—" : money(value);
  const sources = [
    { key: "wallet", icon: Wallet, label: t("analytics.income.wallet"), amount: channels?.wallet, rows: [
      { label: t("analytics.income.walletRental"), amount: channels?.walletRental },
      { label: t("analytics.revenue.walletSurcharge"), amount: revenue?.walletSurcharge },
    ] },
    { key: "direct", icon: ArrowLeftRight, label: t("analytics.income.direct"), amount: revenue?.direct, rows: [
      { label: t("analytics.income.directRental"), amount: revenue?.directRental },
      { label: t("analytics.income.externalSurcharge"), amount: revenue?.externalSurcharge },
    ] },
  ];
  return <>
    <article aria-label={t("analytics.income.ownerTotal")} className="owner-income">
      <div className="owner-income__hero">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-xs font-medium"><Wallet size={16} aria-hidden="true" />{t("analytics.income.ownerTotal")}</h2>
          <strong className="owner-income__balance">{amount(total)}</strong>
          <p className="owner-income__formula">{t("analytics.income.ownerFormula")}</p>
        </div>
        {total !== undefined && previousTotal !== undefined && <div className="owner-income__comparison">
          <OwnerIncomeComparison current={total} previous={previousTotal} />
          <p>{shortDate(comparisonPeriod.fromDate)} – {shortDate(comparisonPeriod.toDate)}</p>
        </div>}
      </div>

      <div className="owner-income__sources">
        <section aria-label={t("analytics.income.completedTrips")} className="owner-income__source">
          <span className="owner-income__icon"><CalendarCheck size={19} aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <h3 className="text-xs font-medium text-text-secondary">{t("analytics.income.completedTrips")}</h3>
            <p className="owner-income__source-amount">{amount(revenue?.afterFee)}</p>
            <p className="mt-1 text-xs text-text-muted">{t("analytics.income.completedShort")}</p>
          </div>
        </section>
        <section aria-label={t("analytics.income.cancellations")} className="owner-income__source owner-income__source--cancel">
          <button type="button" aria-label={t("analytics.income.viewCancellations")} aria-haspopup="dialog"
            className="owner-income__cancellation-button" onClick={() => setShowCancellations(true)}>
            <span className="owner-income__icon owner-income__icon--cancel"><XCircle size={19} aria-hidden="true" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium text-text-secondary">{t("analytics.income.cancellations")}</span>
              <span className="owner-income__source-amount">{amount(summary.cancellationIncome)}</span>
              <span className="owner-income__detail-link">{t("analytics.income.viewCancellations")}<ChevronRight size={14} aria-hidden="true" /></span>
            </span>
          </button>
        </section>
      </div>
      {total === undefined && <p role="status" className="px-5 pb-4 text-xs leading-relaxed text-text-muted">{t("analytics.income.unavailable")}</p>}

      <div className="owner-income__allocation">
        <h3 className="mb-4 text-xs font-semibold text-text-secondary">{t("analytics.income.allocation")}</h3>
        <div className="owner-income__channels">
          {sources.map(({ key, icon: Icon, label, amount: value, rows }) => <section key={key} aria-label={label} className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 text-sm font-medium text-text-secondary"><Icon size={16} aria-hidden="true" className={key === "wallet" ? "text-brand-600 dark:text-brand-300" : "text-emerald-600 dark:text-emerald-300"} />{label}</h4>
              <p className="break-words text-base font-bold tabular-nums">{amount(value)}</p>
            </div>
            <dl className="mt-3 space-y-2">
              {rows.map(row => <div key={row.label} className="flex items-baseline justify-between gap-3 text-xs">
                <dt className="min-w-0 text-text-muted">{row.label}</dt>
                <dd className="shrink-0 font-medium tabular-nums text-text-secondary">{amount(row.amount)}</dd>
              </div>)}
            </dl>
          </section>)}
        </div>
      </div>
      <details className="owner-income__explanation group">
        <summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-medium text-text-secondary [&::-webkit-details-marker]:hidden">
          <Info size={14} aria-hidden="true" />{t("analytics.income.explain")}<ChevronDown size={14} aria-hidden="true" className="ml-auto transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <div className="mt-3 space-y-2 text-xs leading-relaxed text-text-muted">
          <p>{t("analytics.income.completedHint")}</p>
          <p>{t("analytics.income.cancellationHint")}</p>
          <p>{revenue ? t("analytics.income.walletCalculation", { deposit: money(revenue.rental - revenue.directRental), fee: money(revenue.platformFee) }) : t("analytics.income.walletHint")}</p>
          <p>{t("analytics.income.directHint")}</p>
          <p>{t("analytics.income.scope")}</p>
        </div>
      </details>
    </article>
    {showCancellations && <OwnerCancellationIncomeModal key={`${period.fromDate}:${period.toDate}:${vehicle?.vehicleId ?? "all"}`}
      period={period} vehicle={vehicle} cache={cancellationCache} onClose={() => setShowCancellations(false)} />}
  </>;
}
