import { useTranslation } from "react-i18next";
import { BadgePercent, CheckCircle2, Clock3, Coins, type LucideIcon } from "lucide-react";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { getFormatLocale } from "@/i18n/formatLocale";
import type { DashboardStats } from "@/features/admin/services/adminDashboardService";

type Point = DashboardStats["promotionUsageTrend"][number];

function useFormatters() {
  const locale = getFormatLocale();
  const number = (value: number) => new Intl.NumberFormat(locale).format(value);
  const money = (value: number) => new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
    notation: value >= 10_000_000 ? "compact" : "standard",
  }).format(value);
  const axisMoney = (value: number) => `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value)} ₫`;
  return { number, money, axisMoney };
}

function getDiscountAxisMax(value: number) {
  if (value <= 0) return 3;
  const roughStep = value / 3;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const normalized = roughStep / magnitude;
  const stepFactor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  const step = stepFactor * magnitude;
  return step * Math.ceil(value / step);
}

function formatPeriod(point: Point) {
  const [year, month, day] = point.period.split("-").map(Number);
  return point.granularity === "Month"
    ? `${String(month).padStart(2, "0")}/${year}`
    : `${String(day).padStart(2, "0")}-${String(month).padStart(2, "0")}`;
}

function MetricCard({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-ui-border bg-surface-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-text-secondary">{label}</p>
          <p className="mt-2 truncate text-xl font-bold tabular-nums text-text-primary">{value}</p>
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-brand-700">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      {detail && <p className="mt-2 text-xs leading-5 text-text-muted">{detail}</p>}
    </div>
  );
}

function ComboChart({ points }: { points: Point[] }) {
  const { t } = useTranslation("adminDashboard");
  const { number, money, axisMoney } = useFormatters();
  const maxUses = Math.max(1, ...points.flatMap((point) => [point.heldUsageCount, point.completedUsageCount]));
  const rawMaxDiscount = Math.max(0, ...points.map((point) => point.completedDiscountAmount));
  const maxDiscount = getDiscountAxisMax(rawMaxDiscount);
  const count = points.length;
  const svgWidth = Math.max(1, count) * 100;
  const lineCoordinates = points.map((point, index) => {
    const x = index * 100 + 50;
    const y = 120 - (point.completedDiscountAmount / maxDiscount) * 108;
    return { x, y };
  });
  const linePoints = lineCoordinates.map(({ x, y }) => `${x},${y}`).join(" ");
  const lineArea = lineCoordinates.length > 1
    ? `M ${lineCoordinates.map(({ x, y }) => `${x} ${y}`).join(" L ")} L ${lineCoordinates.at(-1)!.x} 120 L ${lineCoordinates[0].x} 120 Z`
    : "";
  const daily = points[0]?.granularity !== "Month";
  const heldColor = "bg-gradient-to-t from-brand-800 via-violet-600 to-violet-400";
  const completedColor = "bg-gradient-to-t from-violet-500 via-purple-500 to-fuchsia-400";

  return (
    <SectionPanel
      title={t("promotions.comboTitle")}
      description={t(daily ? "promotions.dailyDescription" : "promotions.monthlyDescription")}
    >
      {points.length === 0 ? (
        <p className="py-10 text-center text-sm text-text-muted">{t("promotions.empty")}</p>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-text-secondary">
              <span className="inline-flex items-center gap-2"><i className={`h-3 w-3 rounded-sm ${heldColor}`} />{t("promotions.heldUses")}</span>
              <span className="inline-flex items-center gap-2"><i className={`h-3 w-3 rounded-sm ${completedColor}`} />{t("promotions.completedUses")}</span>
              <span className="inline-flex items-center gap-2"><i className="h-[2px] w-4 rounded bg-fuchsia-700" /><i className="-ml-3 h-1.5 w-1.5 rounded-full bg-fuchsia-700 ring-1 ring-white" />{t("promotions.discountLine")}</span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium text-text-muted">
              <span>{t("promotions.usesAxis")}</span><span>{t("promotions.discountAxis")}</span>
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="grid min-w-[680px] grid-cols-[42px_minmax(0,1fr)_94px] gap-2" style={{ minWidth: `${Math.max(680, count * 46 + 142)}px` }}>
              <div className="relative h-[148px] text-[10px] tabular-nums text-text-muted">
                <span className="absolute right-0 top-2">{number(maxUses)} {t("promotions.useUnit")}</span>
                <span className="absolute bottom-7 right-0">0</span>
              </div>

              <div className="relative h-[148px]">
                <div className="pointer-events-none absolute inset-x-0 top-3 border-t border-dashed border-ui-border" />
                <div className="pointer-events-none absolute inset-x-0 top-[64px] border-t border-dashed border-ui-border" />
                <div className="pointer-events-none absolute inset-x-0 bottom-7 border-t border-ui-border" />
                <div className="absolute inset-x-0 top-3 bottom-7 grid" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
                  {points.map((point) => {
                    const heldHeight = (point.heldUsageCount / maxUses) * 100;
                    const completedHeight = (point.completedUsageCount / maxUses) * 100;
                    const summary = [
                      formatPeriod(point),
                      `${t("promotions.heldUses")}: ${number(point.heldUsageCount)}`,
                      `${t("promotions.completedUses")}: ${number(point.completedUsageCount)}`,
                      `${t("promotions.discountLine")}: ${money(point.completedDiscountAmount)}`,
                      `${t("promotions.systemShare")}: ${money(point.completedSystemAmount)}`,
                      `${t("promotions.ownerShare")}: ${money(point.completedOwnerAmount)}`,
                    ].join("\n");
                    return (
                      <div key={point.period} title={summary} className="group relative flex h-full items-end justify-center gap-1 rounded-t-md px-0.5 transition-colors hover:bg-violet-50/70">
                        <span className="h-full w-[30%] self-end rounded-t-md bg-surface-base" />
                        <span className={`absolute bottom-0 left-[18%] w-[28%] rounded-t-md transition duration-150 group-hover:brightness-110 ${heldColor}`} style={{ height: `${Math.max(heldHeight, point.heldUsageCount > 0 ? 3 : 0)}%` }} />
                        <span className={`absolute bottom-0 right-[18%] w-[28%] rounded-t-md transition duration-150 group-hover:brightness-110 ${completedColor}`} style={{ height: `${Math.max(completedHeight, point.completedUsageCount > 0 ? 3 : 0)}%` }} />
                        <span className="absolute -bottom-6 whitespace-nowrap text-[10px] font-medium text-text-secondary">{formatPeriod(point)}</span>
                      </div>
                    );
                  })}
                </div>
                <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox={`0 0 ${svgWidth} 148`} preserveAspectRatio="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="promotion-discount-area" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#d946ef" stopOpacity="0.15" />
                      <stop offset="100%" stopColor="#d946ef" stopOpacity="0.015" />
                    </linearGradient>
                  </defs>
                  {lineArea && <path d={lineArea} fill="url(#promotion-discount-area)" />}
                  {points.length > 1 && <polyline points={linePoints} fill="none" stroke="#c026d3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
                  {points.map((point, index) => {
                    const cx = index * 100 + 50;
                    const cy = 120 - (point.completedDiscountAmount / maxDiscount) * 108;
                    return <circle key={point.period} cx={cx} cy={cy} r="3.5" fill="#c026d3" stroke="white" strokeWidth="1.5" vectorEffect="non-scaling-stroke"><title>{`${formatPeriod(point)} · ${t("promotions.discountLine")}: ${money(point.completedDiscountAmount)} · ${t("promotions.systemShare")}: ${money(point.completedSystemAmount)} · ${t("promotions.ownerShare")}: ${money(point.completedOwnerAmount)}`}</title></circle>;
                  })}
                </svg>
              </div>

              <div className="relative h-[148px] text-[10px] tabular-nums text-text-muted">
                <span className="absolute left-0 top-2">{axisMoney(maxDiscount)}</span>
                <span className="absolute left-0 top-[62px]">{axisMoney(maxDiscount / 2)}</span>
                <span className="absolute bottom-7 left-0">0</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </SectionPanel>
  );
}

export default function AdminPromotionCharts({ points }: { points: Point[] }) {
  const { t } = useTranslation("adminDashboard");
  const { number, money } = useFormatters();
  const heldUses = points.reduce((sum, point) => sum + point.heldUsageCount, 0);
  const completedUses = points.reduce((sum, point) => sum + point.completedUsageCount, 0);
  const completedDiscount = points.reduce((sum, point) => sum + point.completedDiscountAmount, 0);
  const completedSystemShare = points.reduce((sum, point) => sum + point.completedSystemAmount, 0);
  const completedOwnerShare = points.reduce((sum, point) => sum + point.completedOwnerAmount, 0);
  const averageDiscount = completedUses > 0 ? completedDiscount / completedUses : 0;

  return (
    <section className="space-y-4" aria-labelledby="admin-promotion-analytics-title">
      <div>
        <h2 id="admin-promotion-analytics-title" className="text-lg font-bold text-text-primary">{t("promotions.sectionTitle")}</h2>
        <p className="mt-1 text-sm text-text-secondary">{t("promotions.sectionDescription")}</p>
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={Clock3} label={t("promotions.heldMetric")} value={number(heldUses)} detail={t("promotions.heldMetricHelp")} />
        <MetricCard icon={CheckCircle2} label={t("promotions.completedMetric")} value={number(completedUses)} detail={t("promotions.completedMetricHelp")} />
        <MetricCard icon={Coins} label={t("promotions.discountMetric")} value={money(completedDiscount)} detail={t("promotions.fundingSplit", { system: money(completedSystemShare), owner: money(completedOwnerShare) })} />
        <MetricCard icon={BadgePercent} label={t("promotions.averageMetric")} value={money(averageDiscount)} detail={t("promotions.averageMetricHelp")} />
      </div>
      <ComboChart points={points} />
    </section>
  );
}
