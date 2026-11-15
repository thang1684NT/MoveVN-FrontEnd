import { useTranslation } from "react-i18next";
import SectionPanel from "@/components/dashboard/SectionPanel";
import TrendBars from "@/features/admin/components/TrendBars";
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

  return { number, money };
}

function PanelTotal({ label, value }: { label: string; value: string }) {
  return (
    <p className="whitespace-nowrap text-sm text-text-secondary">
      {label} <strong className="tabular-nums text-text-primary">{value}</strong>
    </p>
  );
}

function UsageChart({ points }: { points: Point[] }) {
  const { t } = useTranslation("adminDashboard");
  const { number } = useFormatters();
  const total = points.reduce((sum, point) => sum + point.usageCount, 0);
  const max = Math.max(1, ...points.map(point => point.usageCount));

  return (
    <SectionPanel
      title={t("promotions.usageTitle")}
      description={t("promotions.usageDescription")}
      action={<PanelTotal label={t("promotions.totalUses")} value={number(total)} />}
    >
      {points.length === 0
        ? <p className="py-10 text-center text-sm text-text-muted">{t("promotions.empty")}</p>
        : <TrendBars items={points} maxValue={max} valueKey="usageCount" formatValue={number} />}
    </SectionPanel>
  );
}

function DiscountChart({ points }: { points: Point[] }) {
  const { t } = useTranslation("adminDashboard");
  const { money } = useFormatters();
  const total = points.reduce((sum, point) => sum + point.discountAmount, 0);
  const max = Math.max(1, ...points.map(point => point.discountAmount));
  const zero = points.every(point => point.discountAmount === 0);

  return (
    <SectionPanel
      title={t("promotions.discountTitle")}
      description={t("promotions.discountDescription")}
      action={<PanelTotal label={t("promotions.totalDiscount")} value={money(total)} />}
    >
      {points.length === 0
        ? <p className="py-10 text-center text-sm text-text-muted">{t("promotions.empty")}</p>
        : <>
          <TrendBars items={points} maxValue={max} valueKey="discountAmount" formatValue={money} />
          {zero && <p className="mt-2 text-center text-xs text-text-muted">{t("promotions.noDiscount")}</p>}
        </>}
    </SectionPanel>
  );
}

export default function AdminPromotionCharts({ points }: { points: Point[] }) {
  return <div className="grid min-w-0 gap-6 xl:grid-cols-2"><UsageChart points={points} /><DiscountChart points={points} /></div>;
}
