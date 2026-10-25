import { NavLink } from "react-router-dom";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import type { SlaState } from "../types";

const qualityStateLabels: Record<SlaState, string> = {
  Met: "Đúng hạn", Late: "Hoàn thành trễ", Pending: "Còn thời gian", DueSoon: "Sắp đến hạn", Overdue: "Quá hạn", Unanswered: "Kết thúc chưa phản hồi",
};
const colors: Record<SlaState, string> = {
  Met: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  Late: "bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300",
  Pending: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  DueSoon: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  Overdue: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
  Unanswered: "bg-surface-subtle text-text-secondary dark:bg-surface-elevated dark:text-text-secondary",
};
export function QualityBadge({ state }: { state: SlaState }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${colors[state]}`}>{qualityStateLabels[state]}</span>;
}
export function SupportNavigation() {
  const admin = useAuthStore(state => state.user?.roles.includes("Admin"));
  const root = admin ? "/admin/support-tickets" : "/staff/support-tickets";
  return <nav aria-label="Chức năng hỗ trợ" className="ops-card flex flex-wrap gap-2 rounded-md border border-ui-border bg-surface-card p-2">
    {[{ path: root, label: "Danh sách ticket" }, { path: root + "/quality", label: "Chất lượng hỗ trợ" }].map(item => <NavLink key={item.path} end to={item.path} className={({ isActive }) => `rounded-md px-4 py-2 text-sm font-semibold transition ${isActive ? "bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300" : "text-text-secondary hover:bg-surface-subtle"}`}>{item.label}</NavLink>)}
  </nav>;
}
