import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  Banknote,
  CircleCheck,
  Download,
  HandCoins,
  Hourglass,
  PiggyBank,
  ReceiptText,
  Wallet,
} from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Alert from "@/components/common/Alert";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import FinanceDetailPanel from "@/features/finance/components/FinanceDetailPanel";
import FinanceTabNav from "@/features/finance/components/FinanceTabNav";
import FinanceEscrowTab from "@/features/finance/components/FinanceEscrowTab";
import { FinanceGroupedBarChart, FinanceKpiCard, FinanceLineChart, EscrowAging, compactMoney, statusTone } from "@/features/finance/components/FinanceWidgets";
import {
  getAllFinanceDetails,
  getFinanceOverview,
  getFinanceAlerts,
  getFinanceDetails,
  getRevenueReport,
  type FinanceDetailsBatch,
  type FinanceEntry,
  type FinanceOverview,
  type FinanceAlerts,
  type RevenueReport,
  type FinanceGranularity,
  type FinanceDetailKind,
} from "@/features/finance/services/financeService";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getApiErrorMessage } from "@/services/apiClient";
import { downloadCsv } from "@/features/finance/csv";
import { financePeriodKeys, financePeriodRange, shiftFinancePeriod, vietnamToday, type FinancePeriod } from "@/features/finance/financePeriod";
import { getFormatLocale } from "@/i18n/formatLocale";

function formatCurrency(value: number) {
  return new Intl.NumberFormat(getFormatLocale()).format(value) + "đ";
}

const granularities: FinanceGranularity[] = ["day", "week", "month", "quarter", "year"];
const financeDetailKinds: FinanceDetailKind[] = ["fees", "held", "payouts", "transactions", "cancellations", "surcharges", "owner-earnings", "refunds"];
const INCOME_TX_TYPES = new Set(["TopUp", "BookingEarning", "Refund", "PayoutReversal", "DisputeCompensation", "PlatformFeeRevenue"]);
type FinanceTab = "overview" | "ledger" | "escrow";

function shiftRange(range: { from: string; to: string }, days: number) {
  const from = new Date(`${range.from}T12:00:00Z`);
  const to = new Date(`${range.to}T12:00:00Z`);
  from.setUTCDate(from.getUTCDate() + days);
  to.setUTCDate(to.getUTCDate() + days);
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
}

function historyRange(period: FinancePeriod, anchor: string, range: { from: string; to: string }, offset: number) {
  if (period === "custom") {
    const from = new Date(`${range.from}T12:00:00Z`);
    const to = new Date(`${range.to}T12:00:00Z`);
    const days = Math.max(1, Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1);
    return shiftRange(range, offset * days);
  }
  return financePeriodRange(period, shiftFinancePeriod(period, anchor, offset));
}

export default function AdminFinancePage() {
  const { t } = useTranslation("finance");
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.roles?.includes("Admin") ?? false;
  const basePath = isAdmin ? "/admin" : "/staff";
  const [searchParams, setSearchParams] = useSearchParams();

  const tab = (searchParams.get("tab") ?? "overview") as FinanceTab;
  const activeTab: FinanceTab = tab === "ledger" || tab === "escrow" ? tab : "overview";
  const kindParam = searchParams.get("kind") as FinanceDetailKind | null;
  const detailKind: FinanceDetailKind = kindParam && financeDetailKinds.includes(kindParam) ? kindParam : "fees";

  const [overview, setOverview] = useState<FinanceOverview | null>(null);
  const [previousOverview, setPreviousOverview] = useState<FinanceOverview | null>(null);
  const [history, setHistory] = useState<FinanceOverview[]>([]);
  const [isLoadingOverview, setIsLoadingOverview] = useState(true);
  const [alerts, setAlerts] = useState<FinanceAlerts | null>(null);
  const [granularity, setGranularity] = useState<FinanceGranularity>("day");
  const [report, setReport] = useState<RevenueReport | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<FinancePeriod>("month");
  const [anchor, setAnchor] = useState(vietnamToday);
  const [customRange, setCustomRange] = useState(() => financePeriodRange("month", vietnamToday()));
  const [held, setHeld] = useState<FinanceDetailsBatch | null>(null);
  const [loadingHeld, setLoadingHeld] = useState(true);
  const [recent, setRecent] = useState<FinanceEntry[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [exporting, setExporting] = useState(false);

  const range = useMemo(() => period === "custom" ? customRange : financePeriodRange(period, anchor), [period, anchor, customRange]);
  const validRange = Boolean(range.from && range.to && range.from <= range.to);

  const previousRanges = useMemo(() => {
    if (!validRange) return [];
    return Array.from({ length: 4 }, (_, index) => historyRange(period, anchor, range, -(index + 1)));
  }, [validRange, period, anchor, range]);

  function goTab(next: FinanceTab, kind?: FinanceDetailKind) {
    setSearchParams((params) => {
      const value = new URLSearchParams(params);
      value.set("tab", next);
      if (kind) value.set("kind", kind);
      else value.delete("kind");
      return value;
    }, { replace: true });
  }

  useEffect(() => {
    let active = true;
    void getFinanceAlerts()
      .then((data) => { if (active) setAlerts(data); })
      .catch(() => { if (active) setAlerts(null); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!validRange) {
      setOverview(null); setPreviousOverview(null); setHistory([]); setReport(null);
      setIsLoadingOverview(false); setIsLoadingReport(false);
      return;
    }
    setIsLoadingOverview(true); setIsLoadingReport(true); setError(null);
    const historyRequest = Promise.all(previousRanges.map((item) => getFinanceOverview(item).catch(() => null)));
    void Promise.all([getFinanceOverview(range), getRevenueReport({ ...range, granularity }), historyRequest])
      .then(([summary, revenue, previous]) => {
        if (!active) return;
        setOverview(summary);
        setReport(revenue);
        setPreviousOverview(previous[0] ?? null);
        setHistory([...previous.slice().reverse().filter((item): item is FinanceOverview => item != null), summary]);
      })
      .catch((err) => {
        if (!active) return;
        setOverview(null); setPreviousOverview(null); setHistory([]); setReport(null);
        setError(getApiErrorMessage(err, t("overview.loadError")));
      })
      .finally(() => { if (active) { setIsLoadingOverview(false); setIsLoadingReport(false); } });
    return () => { active = false; };
  }, [range, previousRanges, granularity, validRange, t]);

  useEffect(() => {
    if (!validRange) return;
    let active = true;
    setLoadingRecent(true);
    void getFinanceDetails({ kind: "transactions", from: range.from, to: range.to, page: 1, pageSize: 6 })
      .then((result) => { if (active) setRecent(result.items); })
      .catch(() => { if (active) setRecent([]); })
      .finally(() => { if (active) setLoadingRecent(false); });
    return () => { active = false; };
  }, [range, validRange]);

  useEffect(() => {
    let active = true;
    const today = vietnamToday();
    const start = `${Number(today.slice(0, 4)) - 3}-01-01`;
    setLoadingHeld(true);
    void getAllFinanceDetails({ kind: "held", from: start, to: today }, 5)
      .then((result) => { if (active) setHeld(result); })
      .catch(() => { if (active) setHeld(null); })
      .finally(() => { if (active) setLoadingHeld(false); });
    return () => { active = false; };
  }, []);

  const alertItems = useMemo(() => {
    if (!alerts) return [];
    const items: { key: string; tone: "amber" | "rose"; title: string; detail: string; to: string; action: string }[] = [];
    if (!alerts.platformWalletConfigured) {
      items.push({
        key: "platform-wallet", tone: "rose",
        title: t("overview.alertPlatformWalletTitle"),
        detail: t("overview.alertPlatformWalletDetail"),
        to: `${basePath}/wallets`,
        action: t("overview.alertOpenWallets"),
      });
    }
    if (alerts.completedMissingCheckoutCount > 0) {
      items.push({
        key: "missing-checkout", tone: "amber",
        title: t("overview.alertMissingCheckoutTitle", { count: alerts.completedMissingCheckoutCount }),
        detail: t("overview.alertMissingCheckoutDetail", { amount: formatCurrency(alerts.completedMissingCheckoutAmount) }),
        to: `${basePath}/finance?tab=escrow`,
        action: t("overview.alertOpenEscrow"),
      });
    }
    if (alerts.inProgressOverdueCount > 0) {
      items.push({
        key: "overdue", tone: "amber",
        title: t("overview.alertOverdueTitle", { count: alerts.inProgressOverdueCount }),
        detail: t("overview.alertOverdueDetail", { amount: formatCurrency(alerts.inProgressOverdueAmount) }),
        to: `${basePath}/finance?tab=escrow`,
        action: t("overview.alertOpenEscrow"),
      });
    }
    if (alerts.returningStuckCount > 0) {
      items.push({
        key: "returning-stuck", tone: "amber",
        title: t("overview.alertReturningTitle", { count: alerts.returningStuckCount }),
        detail: t("overview.alertReturningDetail", { amount: formatCurrency(alerts.returningStuckAmount) }),
        to: `${basePath}/finance?tab=escrow`,
        action: t("overview.alertOpenEscrow"),
      });
    }
    if (alerts.pendingPlatformFeeCount > 0) {
      items.push({
        key: "pending-fee", tone: "amber",
        title: t("overview.alertPendingFeeTitle", { count: alerts.pendingPlatformFeeCount }),
        detail: t("overview.alertPendingFeeDetail"),
        to: `${basePath}/finance?tab=ledger&kind=fees`,
        action: t("overview.alertViewRecords"),
      });
    }
    return items;
  }, [alerts, t, basePath]);

  function deltaOf(current?: number | null, previous?: number | null) {
    if (current == null || previous == null || previous === 0) return null;
    return ((current - previous) / Math.abs(previous)) * 100;
  }

  function sparkOf(pick: (item: FinanceOverview) => number) {
    return history.length > 1 ? history.map(pick) : [];
  }

  function exportOverviewCsv() {
    if (!overview) return;
    setExporting(true);
    try {
      const rows: (string | number)[][] = [
        [t("overview.exportMetric"), t("overview.exportValue")],
        [t("overview.fees"), overview.systemRevenue],
        [t("overview.held"), overview.heldAmount],
        [t("overview.payouts"), overview.paidOutAmount],
        [t("overview.transactions"), overview.transactionCount],
        [t("overview.ownerEarnings", { amount: "" }), overview.ownerEarnings],
        [t("overview.refunds", { amount: "" }), overview.refundsPaid],
        [t("overview.pnlCompletedFees"), Math.max(overview.systemRevenue - overview.cancellationFeeRevenue, 0)],
        [t("overview.pnlCancellationFees"), overview.cancellationFeeRevenue],
        [t("overview.plannedFee"), overview.plannedPlatformFeeAmount],
        [t("overview.plannedOwner"), overview.plannedOwnerAmount],
        [],
        [t("overview.period"), t("overview.platformFee"), t("overview.withdrawalsPaid")],
      ];
      (report?.points ?? []).forEach((point) => rows.push([point.label, point.platformFeeRevenue, point.withdrawalsPaid]));
      downloadCsv(`bao-cao-tai-chinh-${range.from}-${range.to}.csv`, rows);
    } finally {
      setExporting(false);
    }
  }

  const hero = activeTab === "ledger"
    ? {
        eyebrow: t("overview.eyebrow"),
        title: t("overview.ledgerTitle"),
        description: t("overview.ledgerDescription"),
        actions: null as React.ReactNode,
      }
    : activeTab === "escrow"
      ? {
          eyebrow: t("overview.eyebrow"),
          title: t("overview.escrowTitle"),
          description: t("overview.escrowDescription"),
          actions: (
            <Link to={`${basePath}/withdrawals`}>
              <Button variant="secondary" className="inline-flex items-center gap-2">
                {t("overview.openWithdrawals")}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          ),
        }
      : {
          eyebrow: t("overview.eyebrow"),
          title: t("overview.title"),
          description: t("overview.description"),
          actions: (
            <div className="flex flex-wrap items-center gap-2">
              <Link to={`${basePath}/finance?tab=escrow`}>
                  <Button variant="secondary">{t("overview.reconcileNow")}</Button>
                </Link>
                <Button variant="primary" isLoading={exporting} disabled={!overview} onClick={exportOverviewCsv}>
                  <Download className="h-4 w-4" />{t("overview.exportOverview")}
                </Button>
              </div>
            ),
          };

  const completedFees = Math.max((overview?.systemRevenue ?? 0) - (overview?.cancellationFeeRevenue ?? 0), 0);

  return (
    <div className="reports-compact mx-auto w-full max-w-7xl space-y-5 text-text-primary" style={{ contain: "inline-size" }}>
      <DashboardHeader eyebrow={hero.eyebrow} title={hero.title} description={hero.description} actions={hero.actions} />
      <FinanceTabNav basePath={basePath} />
      <OperationsFilterPanel title={t("overview.periodTitle")} description={t("overview.periodDescription")}>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <span className="block text-sm font-semibold">{t("overview.filterPeriod")}</span>
            <div role="group" aria-label={t("overview.filterPeriod")} className="flex flex-wrap gap-1.5">
              {(["day", "week", "month", "quarter", "year"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setGranularity(value === "year" || value === "quarter" ? "month" : "day");
                    setPeriod(value);
                  }}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    period === value
                      ? "bg-brand-600 text-white"
                      : "bg-surface-subtle text-text-secondary hover:bg-surface-subtle/80 dark:bg-surface-elevated dark:text-text-secondary"
                  }`}
                >
                  {t(financePeriodKeys[value])}
                </button>
              ))}
              <button
                type="button"
                onClick={() => { setCustomRange(range); setPeriod("custom"); }}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  period === "custom"
                    ? "bg-brand-600 text-white"
                    : "bg-surface-subtle text-text-secondary hover:bg-surface-subtle/80 dark:bg-surface-elevated dark:text-text-secondary"
                }`}
              >
                {t("period.custom")}
              </button>
            </div>
          </div>
          {period === "custom" ? (
            <>
              <label className="space-y-1 text-sm"><span className="block font-semibold">{t("overview.from")}</span><input aria-label={t("overview.fromAria")} type="date" value={customRange.from} onChange={(event) => setCustomRange((prev) => ({ ...prev, from: event.target.value }))} className="h-10 rounded-md border border-ui-border px-3 dark:bg-surface-card" /></label>
              <label className="space-y-1 text-sm"><span className="block font-semibold">{t("overview.to")}</span><input aria-label={t("overview.toAria")} type="date" value={customRange.to} onChange={(event) => setCustomRange((prev) => ({ ...prev, to: event.target.value }))} className="h-10 rounded-md border border-ui-border px-3 dark:bg-surface-card" /></label>
            </>
          ) : (
            <>
              <label className="space-y-1 text-sm"><span className="block font-semibold">{t("overview.anchor")}</span><input aria-label={t("overview.anchor")} type="date" value={anchor} onChange={(event) => setAnchor(event.target.value)} className="h-10 rounded-md border border-ui-border px-3 dark:bg-surface-card" /></label>
              <Button variant="secondary" onClick={() => setAnchor(shiftFinancePeriod(period, anchor, -1))}>{t("overview.previous")}</Button>
              <Button variant="secondary" onClick={() => setAnchor(shiftFinancePeriod(period, anchor, 1))}>{t("overview.next")}</Button>
              <Button variant="ghost" onClick={() => setAnchor(vietnamToday())}>{t("overview.current")}</Button>
            </>
          )}
        </div>
        <p className="mt-3 text-sm text-text-muted">{t("overview.viewing", { from: range.from.split("-").reverse().join("/"), to: range.to.split("-").reverse().join("/") })}</p>
        {!validRange && <p className="mt-2 text-sm text-rose-600">{t("overview.invalidRange")}</p>}
      </OperationsFilterPanel>

      {error && <Alert variant="error" title={t("overview.reportError")}>{error}</Alert>}

      {activeTab === "overview" && (
        <>
          {isLoadingOverview ? (
            <div className="flex min-h-[168px] items-center justify-center"><LoadingSpinner /></div>
          ) : overview ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <FinanceKpiCard
                label={t("overview.fees")}
                value={compactMoney(overview.systemRevenue, t)}
                unit="₫"
                delta={deltaOf(overview.systemRevenue, previousOverview?.systemRevenue)}
                spark={sparkOf((item) => item.systemRevenue)}
                note={t("overview.feesDescription", { amount: formatCurrency(overview.cancellationFeeRevenue) })}
                icon={Banknote}
                tone="bg-brand-50 text-brand-700 dark:bg-brand-950/30 dark:text-brand-300"
                onClick={() => goTab("ledger", "fees")}
              />
              <FinanceKpiCard
                label={t("overview.held")}
                value={compactMoney(overview.heldAmount, t)}
                unit="₫"
                delta={deltaOf(overview.heldAmount, previousOverview?.heldAmount)}
                spark={sparkOf((item) => item.heldAmount)}
                note={t("overview.heldDescription", { count: overview.heldCount })}
                icon={Hourglass}
                tone="bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300"
                onClick={() => goTab("escrow")}
              />
              <FinanceKpiCard
                label={t("overview.plannedFee")}
                value={compactMoney(overview.plannedPlatformFeeAmount, t)}
                unit="₫"
                delta={deltaOf(overview.plannedPlatformFeeAmount, previousOverview?.plannedPlatformFeeAmount)}
                spark={sparkOf((item) => item.plannedPlatformFeeAmount)}
                note={t("overview.plannedFeeDescription", { count: overview.heldCount })}
                icon={PiggyBank}
                tone="bg-violet-50 text-violet-700 dark:bg-violet-950/30 dark:text-violet-300"
                onClick={() => goTab("escrow")}
              />
              <FinanceKpiCard
                label={t("overview.plannedOwner")}
                value={compactMoney(overview.plannedOwnerAmount, t)}
                unit="₫"
                delta={deltaOf(overview.plannedOwnerAmount, previousOverview?.plannedOwnerAmount)}
                spark={sparkOf((item) => item.plannedOwnerAmount)}
                note={t("overview.plannedOwnerDescription")}
                icon={HandCoins}
                tone="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
                onClick={() => goTab("escrow")}
              />
              <FinanceKpiCard
                label={t("overview.payouts")}
                value={compactMoney(overview.paidOutAmount, t)}
                unit="₫"
                delta={deltaOf(overview.paidOutAmount, previousOverview?.paidOutAmount)}
                spark={sparkOf((item) => item.paidOutAmount)}
                note={t("overview.payoutsDescription")}
                icon={Wallet}
                tone="bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-300"
                onClick={() => goTab("ledger", "payouts")}
              />
              <FinanceKpiCard
                label={t("overview.transactions")}
                value={overview.transactionCount.toLocaleString(getFormatLocale())}
                unit="GD"
                delta={deltaOf(overview.transactionCount, previousOverview?.transactionCount)}
                spark={sparkOf((item) => item.transactionCount)}
                note={t("overview.transactionVolume", { amount: formatCurrency(overview.transactionVolume) })}
                icon={ReceiptText}
                tone="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
                onClick={() => goTab("ledger", "transactions")}
              />
            </div>
          ) : null}

          {alerts && (
            <SectionPanel
              title={t("overview.todayTitle")}
              description={t("overview.todayDescription")}
              action={alertItems.length > 0 ? <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300">{alertItems.length}</span> : undefined}
            >
              {alertItems.length === 0 ? (
                <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/20 dark:text-emerald-200">
                  <CircleCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                  {t("overview.alertsClear")}
                </div>
              ) : (
                <div className="divide-y divide-ui-border dark:divide-ui-border">
                  {alertItems.map((item) => (
                    <div key={item.key} className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:gap-4">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.tone === "rose" ? "bg-rose-500" : "bg-amber-500"}`} aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-text-primary">{item.title}</p>
                        <p className="mt-0.5 text-xs leading-5 text-text-muted">{item.detail}</p>
                      </div>
                      <Link to={item.to}><Button size="sm" variant="secondary">{item.action}</Button></Link>
                    </div>
                  ))}
                </div>
              )}
            </SectionPanel>
          )}

          <SectionPanel
            title={t("overview.cashflowTitle")}
            description={t("overview.cashflowDescription")}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-text-muted">{t("overview.groupBy")}</span>
                {granularities.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setGranularity(value)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                      granularity === value
                        ? "bg-brand-600 text-white"
                        : "bg-surface-subtle text-text-secondary hover:bg-surface-subtle dark:bg-surface-elevated dark:text-text-secondary"
                    }`}
                  >
                    {t(financePeriodKeys[value])}
                  </button>
                ))}
              </div>
            }
          >
            {isLoadingReport ? (
              <div className="flex min-h-[240px] items-center justify-center"><LoadingSpinner /></div>
            ) : !report || report.points.length === 0 ? (
              <p className="py-10 text-center text-sm text-text-muted">{t("overview.chartEmpty")}</p>
            ) : (
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="min-w-0">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-text-primary">{t("overview.chartComboTitle")}</p>
                    <span className="flex flex-wrap items-center gap-3 text-xs text-text-muted">
                      <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-violet-600" />{t("overview.revenueLegend")}</span>
                      <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-teal-700" />{t("overview.payoutLegend")}</span>
                    </span>
                  </div>
                  <FinanceGroupedBarChart
                    points={report.points}
                    granularity={granularity}
                    ariaLabel={t("overview.chartComboAria")}
                    series={[
                      { key: "fees", label: t("overview.revenueLegend"), color: "#6b19ff", valueOf: (point) => point.platformFeeRevenue },
                      { key: "payouts", label: t("overview.payoutLegend"), color: "#0f766e", valueOf: (point) => point.withdrawalsPaid },
                    ]}
                  />
                  <p className="mt-1 text-xs text-text-muted">{t("overview.chartTotals", { fees: formatCurrency(report.totalPlatformFeeRevenue), payouts: formatCurrency(report.totalWithdrawalsPaid) })}</p>
                </div>
                <div className="min-w-0">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-text-primary">{t("overview.plannedChartTitle")}</p>
                    <span className="inline-flex items-center gap-1.5 text-xs text-text-muted">
                      <span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-500" />{t("overview.plannedLegend")}
                    </span>
                  </div>
                  <FinanceLineChart points={report.points} granularity={granularity} valueOf={(point) => point.plannedPlatformFeeRevenue} color="#f59e0b" ariaLabel={t("overview.plannedChartAria")} />
                  <p className="mt-1 text-xs text-text-muted">{t("overview.plannedChartNote", { amount: formatCurrency(report.points.reduce((sum, point) => sum + point.plannedPlatformFeeRevenue, 0)) })}</p>
                </div>
              </div>
            )}
          </SectionPanel>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionPanel title={t("overview.pnlTitle")} description={t("overview.pnlDescription")}>
              <div className="space-y-2 text-sm">
                {[
                  { key: "completed", label: t("overview.pnlCompletedFees"), value: completedFees, tone: "text-emerald-700 dark:text-emerald-300" },
                  { key: "cancellation", label: t("overview.pnlCancellationFees"), value: overview?.cancellationFeeRevenue ?? 0, tone: "text-amber-700 dark:text-amber-300" },
                  { key: "owner", label: t("overview.pnlOwnerEarnings"), value: overview?.ownerEarnings ?? 0, tone: "text-text-secondary" },
                  { key: "refund", label: t("overview.pnlRefunds"), value: overview?.refundsPaid ?? 0, tone: "text-text-secondary" },
                ].map((row) => (
                  <div key={row.key} className="flex items-center justify-between gap-3 rounded-lg bg-surface-base/60 px-3 py-2 dark:bg-surface-base/30">
                    <span className="text-text-secondary">{row.label}</span>
                    <span className={`font-semibold tabular-nums ${row.tone}`}>{formatCurrency(row.value)}</span>
                  </div>
                ))}
                <div className="mt-2 flex items-center justify-between gap-3 border-t border-ui-border px-3 pt-3 dark:border-ui-border">
                  <span className="font-semibold text-text-primary">{t("overview.pnlTotal")}</span>
                  <span className="text-lg font-bold tabular-nums text-brand-700 dark:text-brand-300">{formatCurrency(overview?.systemRevenue ?? 0)}</span>
                </div>
              </div>
              <p className="mt-3 rounded-lg bg-surface-subtle p-3 text-xs leading-5 text-text-secondary dark:bg-surface-elevated dark:text-text-secondary">
                {t("overview.depositOnlyNote")}
              </p>
            </SectionPanel>

            <SectionPanel title={t("overview.agingTitle")} description={t("overview.agingDescription")}>
              {loadingHeld ? (
                <div className="flex min-h-48 items-center justify-center"><LoadingSpinner /></div>
              ) : (
                <EscrowAging entries={held?.items ?? []} truncated={held?.truncated} totalCount={held?.totalCount} />
              )}
            </SectionPanel>
          </div>

          <SectionPanel
            title={t("overview.recentTitle")}
            description={t("overview.recentDescription")}
            action={<Link to={`${basePath}/finance?tab=ledger&kind=transactions`}><Button size="sm" variant="secondary">{t("overview.recentViewLedger")}<ArrowRight className="h-3.5 w-3.5" /></Button></Link>}
          >
            {loadingRecent ? (
              <div className="flex min-h-32 items-center justify-center"><LoadingSpinner /></div>
            ) : recent.length === 0 ? (
              <p className="py-8 text-center text-sm text-text-muted">{t("overview.recentEmpty")}</p>
            ) : (
              <div className="ops-table-scroll overflow-x-auto">
                <table className="ops-data-table w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-surface-base text-xs font-bold uppercase tracking-[0.08em] text-text-muted dark:bg-surface-base/40 dark:text-text-secondary">
                    <tr>
                      <th className="px-4 py-3">{t("overview.recentTime")}</th>
                      <th className="px-4 py-3">{t("overview.recentType")}</th>
                      <th className="px-4 py-3">{t("overview.recentRef")}</th>
                      <th className="px-4 py-3">{t("overview.recentUser")}</th>
                      <th className="px-4 py-3 text-right">{t("overview.recentAmount")}</th>
                      <th className="px-4 py-3">{t("overview.recentStatus")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ui-border dark:divide-ui-border">
                    {recent.map((entry) => {
                      const income = INCOME_TX_TYPES.has(entry.transactionType ?? "");
                      const amount = `${income ? "+" : entry.amount < 0 ? "−" : ""}${formatCurrency(Math.abs(entry.amount))}`;
                      return (
                        <tr key={entry.id} className="transition hover:bg-surface-base/50 dark:hover:bg-surface-card/[0.04]">
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-text-muted">{new Date(entry.occurredAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</td>
                          <td className="px-4 py-3">{entry.transactionType ? t(`transactionTypes.${entry.transactionType}`, { defaultValue: entry.transactionType }) : t("detail.bankTransfer")}</td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {entry.bookingId ? (
                              <Link to={`${basePath}/bookings/${entry.bookingId}`} className="font-semibold text-text-primary hover:text-brand-700 hover:underline">{entry.bookingCode || `#${entry.bookingId}`}</Link>
                            ) : entry.withdrawalId ? (
                              <Link to={`${basePath}/withdrawals?withdrawalId=${entry.withdrawalId}`} className="font-semibold text-text-primary hover:text-brand-700 hover:underline">#{entry.withdrawalId}</Link>
                            ) : `#${entry.id}`}
                          </td>
                          <td className="px-4 py-3">{entry.userName || "—"}</td>
                          <td className={`whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums ${income ? "text-emerald-700 dark:text-emerald-300" : entry.amount < 0 ? "text-rose-600 dark:text-rose-300" : "text-text-primary"}`}>{amount}</td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${statusTone(entry.status)}`}>
                              {t(`detail.statuses.${entry.status}`, { defaultValue: entry.status })}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </SectionPanel>
        </>
      )}

      {activeTab === "ledger" && validRange && (
        <FinanceDetailPanel
          key={`${detailKind}:${range.from}:${range.to}`}
          kind={detailKind}
          from={range.from}
          to={range.to}
          basePath={basePath}
          onSelect={(kind) => goTab("ledger", kind)}
        />
      )}

      {activeTab === "escrow" && (
        <FinanceEscrowTab
          overview={overview}
          alerts={alerts}
          range={range}
          basePath={basePath}
          held={held}
          loadingHeld={loadingHeld}
        />
      )}
    </div>
  );
}
