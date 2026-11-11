import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { SupportNavigation } from "@/features/supportQuality/components/QualityCommon";
import QualityQueue from "@/features/supportQuality/components/QualityQueue";
import QualityReportPanel from "@/features/supportQuality/components/QualityReportPanel";
import QualityPolicies from "@/features/supportQuality/components/QualityPolicies";

export default function SupportQualityPage() {
  const { t } = useTranslation("support");
  const admin = useAuthStore(state => state.user?.roles.includes("Admin")) ?? false;
  const root = admin ? "/admin/support-tickets" : "/staff/support-tickets";
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const tab = requested === "report" ? "report" : requested === "policies" && admin ? "policies" : "queue";
  const tabs = [{ id: "queue", label: t("quality.tabDeadlines") }, { id: "report", label: t("quality.tabReports") }, ...(admin ? [{ id: "policies", label: t("quality.tabPolicies") }] : [])];
  return <div className="mx-auto w-full max-w-7xl space-y-5">
    <DashboardHeader eyebrow={admin ? t("quality.eyebrowAdmin") : t("quality.eyebrowStaff")} title={t("quality.title")} description={admin ? t("quality.descriptionAdmin") : t("quality.descriptionStaff")} actions={<Link to={root} className="rounded-md border border-ui-border px-4 py-2 text-sm font-semibold text-text-primary hover:bg-surface-subtle">{t("quality.viewTickets")}</Link>} />
    <SupportNavigation />
    <nav aria-label={t("quality.navAria")} className="flex flex-wrap gap-2">{tabs.map(item => <button key={item.id} type="button" aria-current={item.id === tab ? "page" : undefined} className={`rounded-md border px-4 py-2.5 text-sm font-semibold transition ${item.id === tab ? "border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-950/40 dark:text-brand-300" : "border-ui-border bg-surface-card text-text-secondary hover:bg-surface-subtle"}`} onClick={() => setParams(item.id === "queue" ? {} : { tab: item.id })}>{item.label}</button>)}</nav>
    {tab === "queue" && <QualityQueue admin={admin} root={root} />}
    {tab === "report" && <QualityReportPanel admin={admin} />}
    {tab === "policies" && admin && <QualityPolicies />}
  </div>;
}
