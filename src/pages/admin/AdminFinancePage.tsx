import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatCard from "@/components/dashboard/StatCard";
import {
  getFinanceOverview,
  getRevenueReport,
  type FinanceOverview,
  type RevenueReport,
} from "@/features/finance/services/financeService";
import { useAuthStore } from "@/features/auth/hooks/useAuth";

function formatCurrency(value: number) {
  return new Intl.NumberFormat("vi-VN").format(value) + "đ";
}

function toISODate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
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

type Granularity = "day" | "week" | "month";

const granularityLabels: Record<Granularity, string> = {
  day: "Ngày",
  week: "Tuần",
  month: "Tháng",
};

export default function AdminFinancePage() {
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.roles?.includes("Admin") ?? false;
  const basePath = isAdmin ? "/admin" : "/staff";

  const [overview, setOverview] = useState<FinanceOverview | null>(null);
  const [isLoadingOverview, setIsLoadingOverview] = useState(true);
  const [granularity, setGranularity] = useState<Granularity>("day");
  const [report, setReport] = useState<RevenueReport | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(true);

  useEffect(() => {
    let active = true;
    setIsLoadingOverview(true);
    getFinanceOverview()
      .then((data) => { if (active) setOverview(data); })
      .catch(() => {})
      .finally(() => { if (active) setIsLoadingOverview(false); });
    return () => { active = false; };
  }, []);

  const loadReport = useCallback(async () => {
    setIsLoadingReport(true);
    try {
      const to = new Date();
      let from: Date;
      if (granularity === "week") {
        from = new Date(to);
        from.setDate(to.getDate() - (12 * 7 - 1));
      } else if (granularity === "month") {
        from = new Date(to.getFullYear(), to.getMonth() - 11, 1);
      } else {
        from = new Date(to);
        from.setDate(to.getDate() - 29);
      }
      const data = await getRevenueReport({ from: toISODate(from), to: toISODate(to), granularity });
      setReport(data);
    } catch {
      setReport(null);
    } finally {
      setIsLoadingReport(false);
    }
  }, [granularity]);

  useEffect(() => { void loadReport(); }, [loadReport]);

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
  }, []);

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
      if (granularity === "week") {
        label = `Tuần ${index + 1}`;
      } else if (granularity === "month") {
        const month = Number(point.period.slice(5, 7));
        label = Number.isFinite(month) && month >= 1 && month <= 12 ? `T${month}` : point.label;
      }
      return { point, centerX, feeHeight, payoutHeight, barWidth, label };
    });
  }, [report, chartMax, chartGeometry, granularity]);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <DashboardHeader
        eyebrow="Financial management"
        title="Quản lý tài chính"
        description="Theo dõi tiền hệ thống, khoản tạm giữ, tiền chi và toàn bộ giao dịch ví trong một màn hình."
        actions={
          <Link to={`${basePath}/withdrawals`}>
            <Button variant="secondary" className="inline-flex items-center gap-2">
              Yêu cầu rút tiền
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        }
      />

      {isLoadingOverview ? (
        <div className="flex min-h-[180px] items-center justify-center">
          <LoadingSpinner />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon={Banknote}
            label="Tiền hệ thống"
            tone="brand"
            value={formatCurrency(overview?.systemRevenue ?? 0)}
            description="Tổng phí nền tảng đã thu"
          />
          <StatCard
            icon={Hourglass}
            label="Tạm giữ"
            tone="amber"
            value={formatCurrency(overview?.heldAmount ?? 0)}
            description={`${overview?.heldCount ?? 0} khoản escrow đang giữ`}
          />
          <StatCard
            icon={Wallet}
            label="Tiền chi"
            tone="blue"
            value={formatCurrency(overview?.paidOutAmount ?? 0)}
            description="Tổng rút tiền đã hoàn tất"
          />
          <StatCard
            icon={ReceiptText}
            label="Tổng giao dịch"
            tone="emerald"
            value={`${overview?.transactionCount ?? 0} GD`}
            description={`Tổng luân chuyển ${formatCurrency(overview?.transactionVolume ?? 0)}`}
          />
        </div>
      )}

      <SectionPanel
        title="Báo cáo doanh thu"
        description="Phí nền tảng thu được và tiền rút đã chi theo thời gian."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(granularityLabels) as Granularity[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  granularity === g
                    ? "bg-brand-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-gray-300"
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
          <p className="py-10 text-center text-sm text-slate-500 dark:text-gray-400">Chưa có dữ liệu doanh thu trong khoảng này.</p>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-4 text-xs font-medium text-slate-500 dark:text-gray-400">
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
            <div ref={chartWrapRef} className="w-full overflow-x-auto" style={{ height: CHART_HEIGHT + 16 }}>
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
              <table className="w-full text-left text-sm dark:text-gray-200">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-[0.12em] text-slate-500 dark:bg-surface-elevated dark:text-gray-300">
                  <tr>
                    <th className="px-5 py-3">Kỳ</th>
                    <th className="px-5 py-3 text-right">Phí nền tảng</th>
                    <th className="px-5 py-3 text-right">Tiền rút đã chi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#30283d]">
                  {report.points.map((point) => (
                    <tr key={point.period} className="transition hover:bg-slate-50/70 dark:hover:bg-white/[0.04]">
                      <td className="px-5 py-3 font-medium">{point.label}</td>
                      <td className="px-5 py-3 text-right font-semibold text-violet-700 dark:text-violet-300">{formatCurrency(point.platformFeeRevenue)}</td>
                      <td className="px-5 py-3 text-right font-semibold text-amber-700 dark:text-amber-300">{formatCurrency(point.withdrawalsPaid)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </SectionPanel>
    </div>
  );
}
