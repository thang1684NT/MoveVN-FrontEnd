import { Link, useSearchParams } from "react-router-dom";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { SupportNavigation } from "@/features/supportQuality/components/QualityCommon";
import QualityQueue from "@/features/supportQuality/components/QualityQueue";
import QualityReportPanel from "@/features/supportQuality/components/QualityReportPanel";
import QualityPolicies from "@/features/supportQuality/components/QualityPolicies";

export default function SupportQualityPage() {
  const admin = useAuthStore(state => state.user?.roles.includes("Admin")) ?? false;
  const root = admin ? "/admin/support-tickets" : "/staff/support-tickets";
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const tab = requested === "report" ? "report" : requested === "policies" && admin ? "policies" : "queue";
  const tabs = [{ id: "queue", label: "Theo dõi thời hạn" }, { id: "report", label: "Báo cáo hiệu suất" }, ...(admin ? [{ id: "policies", label: "Cấu hình thời hạn" }] : [])];
  return <div className="mx-auto w-full max-w-7xl space-y-5">
    <DashboardHeader eyebrow={admin ? "Quản trị hỗ trợ" : "Hỗ trợ khách hàng"} title="Chất lượng hỗ trợ" description={admin ? "Theo dõi tiến độ phản hồi, giải quyết ticket và trải nghiệm hỗ trợ của khách hàng." : "Ưu tiên ticket sắp đến hạn, theo dõi hiệu suất và đánh giá hỗ trợ của bạn."} actions={<Link to={root} className="rounded-md border border-ui-border px-4 py-2 text-sm font-semibold text-text-primary hover:bg-surface-subtle">Xem danh sách ticket</Link>} />
    <SupportNavigation />
    <nav aria-label="Nội dung chất lượng hỗ trợ" className="flex flex-wrap gap-2">{tabs.map(item => <button key={item.id} type="button" aria-current={item.id === tab ? "page" : undefined} className={`rounded-md border px-4 py-2.5 text-sm font-semibold transition ${item.id === tab ? "border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-950/40 dark:text-brand-300" : "border-ui-border bg-surface-card text-text-secondary hover:bg-surface-subtle"}`} onClick={() => setParams(item.id === "queue" ? {} : { tab: item.id })}>{item.label}</button>)}</nav>
    {tab === "queue" && <QualityQueue admin={admin} root={root} />}
    {tab === "report" && <QualityReportPanel admin={admin} />}
    {tab === "policies" && admin && <QualityPolicies />}
  </div>;
}
