import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Banknote,
  Hourglass,
  ReceiptText,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Alert from "@/components/common/Alert";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatCard from "@/components/dashboard/StatCard";
import {
  getFinanceOverview,
  getFinanceAlerts,
  getRevenueReport,
  type FinanceOverview,
  type FinanceAlerts,
  type RevenueReport,
  type FinanceGranularity,
  type FinanceDetailKind,
} from "@/features/finance/services/financeService";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getApiErrorMessage } from "@/services/apiClient";
import FinanceDetailPanel from "@/features/finance/components/FinanceDetailPanel";
import { financePeriodLabels, financePeriodRange, shiftFinancePeriod, vietnamToday, type FinancePeriod } from "@/features/finance/financePeriod";

function formatCurrency(value: number) {
  return new Intl.NumberFormat("vi-VN").format(value) + "đ";
}

function formatCompact(value: number) {
  if (value >= 1_000_000_000) {
    const v = Math.round((value / 1_000_000_000) * 10) / 10;
    return `${Number.isInteger(v) ? v.toFixed(0) : v}Tỷ`;
  }
  if (value >= 1_000_000) {
    const v = Math.round((value / 1_000_000) * 10) / 10;
    return `${Number.isInteger(v) ? v.toFixed(0) : v}tr`;
  }
  if (value >= 1000) return `${Math.round(value / 1000)}k`;
  return `${Math.round(value)}`;
}

const CHART_HEIGHT = 320;
const CHART_AXIS_BOTTOM = 264;

function niceCeiling(value: number): number {
  if (value <= 0) return 1;
  const exp = Math.floor(Math.log10(value));
  const base = 10 ** exp;
  const f = value / base;
  const niceF = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return niceF * base;
}

type Granularity = FinanceGranularity;

const granularityLabels: Record<Granularity, string> = {
  day: "Ngày",
  week: "Tuần",
  month: "Tháng",
  quarter: "Quý",
  year: "Năm",
};

export default function AdminFinancePage() {
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.roles?.includes("Admin") ?? false;
  const basePath = isAdmin ? "/admin" : "/staff";

  const [overview, setOverview] = useState<FinanceOverview | null>(null);
  const [isLoadingOverview, setIsLoadingOverview] = useState(true);
  const [alerts, setAlerts] = useState<FinanceAlerts | null>(null);
  const [granularity, setGranularity] = useState<Granularity>("day");
  const [report, setReport] = useState<RevenueReport | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<FinancePeriod>("month");
  const [anchor, setAnchor] = useState(vietnamToday);
  const [customRange, setCustomRange] = useState(() => financePeriodRange("month", vietnamToday()));
  const [detailKind, setDetailKind] = useState<FinanceDetailKind>("fees");
  const detailRef = useRef<HTMLDivElement>(null);
  const range = useMemo(() => period === "custom" ? customRange : financePeriodRange(period, anchor), [period, anchor, customRange]);
  const validRange = Boolean(range.from && range.to && range.from <= range.to);

  function selectDetail(kind: FinanceDetailKind) {
    setDetailKind(kind);
    requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  useEffect(() => {
    let active = true;
    if (!validRange) {
      setOverview(null); setReport(null); setIsLoadingOverview(false); setIsLoadingReport(false);
      return;
    }
    setIsLoadingOverview(true); setIsLoadingReport(true); setError(null);
    void Promise.all([getFinanceOverview(range), getRevenueReport({ ...range, granularity })])
      .then(([summary, revenue]) => { if (active) { setOverview(summary); setReport(revenue); } })
      .catch(err => { if (active) { setOverview(null); setReport(null); setError(getApiErrorMessage(err, "Không tải được dữ liệu tài chính.")); } })
      .finally(() => { if (active) { setIsLoadingOverview(false); setIsLoadingReport(false); } });
    return () => { active = false; };
  }, [range, granularity, validRange]);

  useEffect(() => {
    let active = true;
    void getFinanceAlerts()
      .then((data) => { if (active) setAlerts(data); })
      .catch(() => { if (active) setAlerts(null); });
    return () => { active = false; };
  }, []);

  const chartWrapRef = useRef<HTMLDivElement>(null);
  const [chartWrapWidth, setChartWrapWidth] = useState(0);

  useEffect(() => {
    const el = chartWrapRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0;
      setChartWrapWidth(w);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [isLoadingReport, report?.points.length]);

  const chartMax = useMemo(() => {
    const values = (report?.points ?? []).flatMap((p) => [p.platformFeeRevenue, p.withdrawalsPaid]);
    return niceCeiling(Math.max(...values, 1));
  }, [report]);

  const chartGeometry = useMemo(() => {
    const count = report?.points.length ?? 0;
    const minSlot = granularity === "day" ? 34 : granularity === "week" ? 96 : 104;
    const contentWidth = Math.max(320, count * minSlot + 72);
    const svgWidth = Math.max(chartWrapWidth, contentWidth);
    const left = 56;
    const right = svgWidth - 16;
    const top = 16;
    const bottom = CHART_AXIS_BOTTOM;
    const slotWidth = count > 0 ? (right - left) / count : 0;
    const barWidth = Math.min(84, Math.max(10, slotWidth * 0.42));
    return { svgWidth, left, right, top, bottom, slotWidth, barWidth };
  }, [report, chartWrapWidth, granularity]);

  const yTicks = useMemo(() => {
    const steps = 4;
    const { top, bottom } = { top: 16, bottom: CHART_AXIS_BOTTOM };
    return Array.from({ length: steps + 1 }, (_, i) => {
      const value = (chartMax * i) / steps;
      const y = bottom - (i / steps) * (bottom - top);
      return { value, y };
    });
  }, [chartMax]);

  const chartBars = useMemo(() => {
    const points = report?.points ?? [];
    const { left, bottom, top, slotWidth, barWidth } = chartGeometry;
    return points.map((point, index) => {
      const groupX = left + index * slotWidth;
      const centerX = groupX + slotWidth / 2;
      const feeHeight = (point.platformFeeRevenue / chartMax) * (bottom - top);
      const payoutHeight = (point.withdrawalsPaid / chartMax) * (bottom - top);
      let label = point.label;
      if (granularity === "day" || granularity === "week") label = `${point.period.slice(8, 10)}/${point.period.slice(5, 7)}`;
      return { point, centerX, feeHeight, payoutHeight, barWidth, label };
    });
  }, [report, chartMax, chartGeometry, granularity]);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <DashboardHeader
        eyebrow="Tài chính hệ thống"
        title="Quản lý tài chính"
        description="Đối chiếu phí nền tảng, cọc đang giữ, tiền về ví và tiền chuyển ra ngân hàng theo từng kỳ."
        actions={
          <Link to={`${basePath}/withdrawals`}>
            <Button variant="secondary" className="inline-flex items-center gap-2">
              Yêu cầu rút tiền
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        }
      />

      <OperationsFilterPanel title="Kỳ báo cáo" description="Số tổng, biểu đồ và danh sách cùng dùng khoảng ngày dưới đây, theo giờ Việt Nam. Tuần tính từ thứ Hai đến Chủ nhật.">
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-sm"><span className="block font-semibold">Lọc theo kỳ</span>
            <select aria-label="Lọc theo kỳ" value={period} onChange={event => {
              const next = event.target.value as FinancePeriod;
              if (next === "custom") setCustomRange(range);
              else setGranularity(next === "year" || next === "quarter" ? "month" : "day");
              setPeriod(next);
            }} className="h-10 rounded-md border border-ui-border px-3 dark:bg-surface-card">
              {Object.entries(financePeriodLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {period === "custom" ? <>
            <label className="space-y-1 text-sm"><span className="block font-semibold">Từ ngày</span><input aria-label="Từ ngày báo cáo" type="date" value={customRange.from} onChange={e => setCustomRange(prev => ({ ...prev, from: e.target.value }))} className="h-10 rounded-md border border-ui-border px-3 dark:bg-surface-card" /></label>
            <label className="space-y-1 text-sm"><span className="block font-semibold">Đến ngày</span><input aria-label="Đến ngày báo cáo" type="date" value={customRange.to} onChange={e => setCustomRange(prev => ({ ...prev, to: e.target.value }))} className="h-10 rounded-md border border-ui-border px-3 dark:bg-surface-card" /></label>
          </> : <>
            <label className="space-y-1 text-sm"><span className="block font-semibold">Chọn ngày trong kỳ</span><input aria-label="Chọn ngày trong kỳ" type="date" value={anchor} onChange={e => setAnchor(e.target.value)} className="h-10 rounded-md border border-ui-border px-3 dark:bg-surface-card" /></label>
            <Button variant="secondary" onClick={() => setAnchor(shiftFinancePeriod(period, anchor, -1))}>Kỳ trước</Button>
            <Button variant="secondary" onClick={() => setAnchor(shiftFinancePeriod(period, anchor, 1))}>Kỳ sau</Button>
            <Button variant="ghost" onClick={() => setAnchor(vietnamToday())}>Kỳ hiện tại</Button>
          </>}
        </div>
        <p className="mt-3 text-sm text-text-muted">Đang xem: {range.from.split("-").reverse().join("/")} – {range.to.split("-").reverse().join("/")} (UTC+7).</p>
        {!validRange && <p className="mt-2 text-sm text-rose-600">Vui lòng chọn đủ ngày; ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</p>}
      </OperationsFilterPanel>
      {error && <Alert variant="error" title="Không thể tải báo cáo">{error}</Alert>}

      {alerts && alerts.messages.length > 0 && (
        <Alert variant="warning" title="Cảnh báo tài chính cần xử lý">
          <ul className="list-disc space-y-1 pl-5">
            {alerts.messages.map((message, index) => <li key={index}>{message}</li>)}
          </ul>
          {(alerts.completedMissingCheckoutCount > 0 || alerts.inProgressOverdueCount > 0 || alerts.returningStuckCount > 0) && (
            <div className="mt-3">
              <Link to={`${basePath}/bookings`}>
                <Button variant="secondary" className="inline-flex items-center gap-2">
                  Xem danh sách booking cần xử lý
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          )}
        </Alert>
      )}

      {isLoadingOverview ? (
        <div className="flex min-h-[180px] items-center justify-center">
          <LoadingSpinner />
        </div>
      ) : overview ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <button type="button" aria-label="Xem danh sách phí nền tảng" onClick={() => selectDetail("fees")} className="text-left">
          <StatCard
            className="h-full"
            icon={Banknote}
            label="Phí nền tảng đã thu"
            tone="brand"
            value={formatCurrency(overview?.systemRevenue ?? 0)}
            description={`Trong kỳ · ${formatCurrency(overview.cancellationFeeRevenue)} từ hủy booking`}
          />
          </button>
          <button type="button" aria-label="Xem danh sách cọc đang giữ" onClick={() => selectDetail("held")} className="text-left">
          <StatCard
            className="h-full"
            icon={Hourglass}
            label="Tạm giữ"
            tone="amber"
            value={formatCurrency(overview?.heldAmount ?? 0)}
            description={`${overview.heldCount} khoản cọc nhận trong kỳ còn đang giữ`}
          />
          </button>
          <button type="button" aria-label="Xem danh sách tiền chi ngân hàng" onClick={() => selectDetail("payouts")} className="text-left">
          <StatCard
            className="h-full"
            icon={Wallet}
            label="Đã chi ngân hàng"
            tone="blue"
            value={formatCurrency(overview?.paidOutAmount ?? 0)}
            description="Rút tiền và chi tự động đã hoàn tất trong kỳ"
          />
          </button>
          <button type="button" aria-label="Xem danh sách giao dịch ví" onClick={() => selectDetail("transactions")} className="text-left">
          <StatCard
            className="h-full"
            icon={ReceiptText}
            label="Giao dịch ví"
            tone="emerald"
            value={`${overview?.transactionCount ?? 0} GD`}
            description={`Giá trị ghi sổ ${formatCurrency(overview.transactionVolume)}`}
          />
          </button>
        </div>
      ) : null}

      {overview && !isLoadingOverview && <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => selectDetail("owner-earnings")}>Về ví chủ xe: {formatCurrency(overview.ownerEarnings)}</Button>
        <Button variant="secondary" onClick={() => selectDetail("refunds")}>Hoàn vào ví: {formatCurrency(overview.refundsPaid)}</Button>
        <Button variant="secondary" onClick={() => selectDetail("cancellations")}>Booking đã hủy: {overview.cancellationCount}</Button>
        <p className="w-full text-xs text-text-muted">Toàn hệ thống hiện đang giữ {formatCurrency(overview.allHeldAmount)} tiền cọc. Nhấn các ô tổng tiền để xem danh sách.</p>
      </div>}

      <div ref={detailRef} className="scroll-mt-24">
        {validRange && <FinanceDetailPanel key={`${detailKind}:${range.from}:${range.to}`} kind={detailKind} from={range.from} to={range.to} basePath={basePath} onSelect={setDetailKind} />}
      </div>

      <SectionPanel
        title="Báo cáo doanh thu"
        description="Phí nền tảng thu được và tiền rút đã chi theo thời gian."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-text-muted">Nhóm biểu đồ theo:</span>
            {(Object.keys(granularityLabels) as Granularity[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  granularity === g
                    ? "bg-brand-600 text-white"
                    : "bg-surface-subtle text-text-secondary hover:bg-surface-subtle dark:bg-surface-elevated dark:text-text-secondary"
                }`}
              >
                {granularityLabels[g]}
              </button>
            ))}
          </div>
        }
        contentClassName="pt-6"
      >
        {isLoadingReport ? (
          <div className="flex min-h-[280px] items-center justify-center">
            <LoadingSpinner />
          </div>
        ) : !report || report.points.length === 0 ? (
          <p className="py-10 text-center text-sm text-text-muted dark:text-text-muted">Chưa có dữ liệu doanh thu trong khoảng này.</p>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-4 text-xs font-medium text-text-muted dark:text-text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-violet-600" /> Phí nền tảng
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-500" /> Tiền rút đã chi
              </span>
              <span className="ml-auto inline-flex items-center gap-1">
                <TrendingUp className="h-3.5 w-3.5" />
                Phí: {formatCurrency(report.totalPlatformFeeRevenue)} · Chi: {formatCurrency(report.totalWithdrawalsPaid)}
              </span>
            </div>
            <div ref={chartWrapRef} className="ops-table-scroll w-full overflow-x-auto" style={{ height: CHART_HEIGHT + 16 }}>
              <svg
                width={chartGeometry.svgWidth}
                height={CHART_HEIGHT}
                className="block max-w-none"
                role="img"
                aria-label="Biểu đồ doanh thu"
              >
                {yTicks.map((tick, i) => (
                  <g key={i}>
                    <line
                      x1={chartGeometry.left}
                      y1={tick.y}
                      x2={chartGeometry.right}
                      y2={tick.y}
                      stroke={i === 0 ? "#cbd5e1" : "#eef2f7"}
                      className="dark:stroke-[#3b3348]"
                    />
                    <text
                      x={chartGeometry.left - 8}
                      y={tick.y + 3.5}
                      textAnchor="end"
                      fontSize={11}
                      fontWeight={600}
                      fill="#94a3b8"
                    >
                      {formatCompact(tick.value)}
                    </text>
                  </g>
                ))}
                {chartBars.map(({ point, centerX, feeHeight, payoutHeight, barWidth, label }) => (
                  <g key={point.period} className="transition-opacity hover:opacity-80">
                    {point.platformFeeRevenue > 0 && (
                      <rect
                        x={centerX - barWidth - 2}
                        y={CHART_AXIS_BOTTOM - feeHeight}
                        width={barWidth}
                        height={Math.max(feeHeight, 2)}
                        rx={Math.min(5, barWidth / 2)}
                        fill="#6d28d9"
                      >
                        <title>{`${point.label}: phí nền tảng ${formatCurrency(point.platformFeeRevenue)}`}</title>
                      </rect>
                    )}
                    {point.withdrawalsPaid > 0 && (
                      <rect
                        x={centerX + 2}
                        y={CHART_AXIS_BOTTOM - payoutHeight}
                        width={barWidth}
                        height={Math.max(payoutHeight, 2)}
                        rx={Math.min(5, barWidth / 2)}
                        fill="#f59e0b"
                      >
                        <title>{`${point.label}: tiền rút đã chi ${formatCurrency(point.withdrawalsPaid)}`}</title>
                      </rect>
                    )}
                    {granularity === "day" ? (
                      <text
                        x={centerX}
                        y={CHART_AXIS_BOTTOM + 6}
                        transform={`rotate(-90 ${centerX} ${CHART_AXIS_BOTTOM + 6})`}
                        textAnchor="end"
                        fontSize={10}
                        fontWeight={500}
                        fill="#64748b"
                      >
                        {label}
                      </text>
                    ) : (
                      <text
                        x={centerX}
                        y={CHART_AXIS_BOTTOM + 22}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={500}
                        fill="#64748b"
                      >
                        {label}
                      </text>
                    )}
                  </g>
                ))}
              </svg>
            </div>
            <div className="mt-4 max-h-64 overflow-y-auto">
              <div className="ops-table-scroll" role="region" aria-label="Bảng dữ liệu" tabIndex={0}><table className="ops-data-table w-full text-left text-sm dark:text-text-secondary">
                <thead className="bg-surface-base text-xs font-bold uppercase tracking-[0.12em] text-text-muted dark:bg-surface-elevated dark:text-text-secondary">
                  <tr>
                    <th className="px-5 py-3">Kỳ</th>
                    <th className="px-5 py-3 text-right">Phí nền tảng</th>
                    <th className="px-5 py-3 text-right">Tiền rút đã chi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ui-border dark:divide-[#30283d]">
                  {report.points.map((point) => (
                    <tr key={point.period} className="transition hover:bg-surface-base/70 dark:hover:bg-surface-card/[0.04]">
                      <td className="px-5 py-3 font-medium">{point.label}</td>
                      <td className="px-5 py-3 font-semibold text-violet-700 dark:text-violet-300 text-right tabular-nums whitespace-nowrap">{formatCurrency(point.platformFeeRevenue)}</td>
                      <td className="px-5 py-3 text-right font-semibold text-amber-700 dark:text-amber-300">{formatCurrency(point.withdrawalsPaid)}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            </div>
          </>
        )}
      </SectionPanel>
    </div>
  );
}
