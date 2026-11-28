import { useState } from "react";
import { useTranslation } from "react-i18next";
import ReportExportLink from "@/features/reportCenter/components/ReportExportLink";
import { Activity, ShieldCheck, UserPlus, Users } from "lucide-react";
import Button from "@/components/common/Button";
import ReportPanel from "./ReportPanel";
import StatCard from "./ReportMetric";
import ReportDialogButton from "./ReportDialogButton";
import i18n from "@/i18n";
import { getUserExplorer } from "../reportService";
import { useReportExplorer } from "../useReportExplorer";
import type { ReportFilters } from "../types";
import { reportDateTime } from "../reportUtils";
import { EmptyExplorerRow, ExplorerPagination, ExplorerState, ExplorerTable, explorerCell, explorerControl } from "./ExplorerCommon";
import ExplorerSeries from "./ExplorerSeries";
import VerificationReportPanel from "./VerificationReportPanel";

const t = (key: string) => i18n.t(key, { ns: "reporting" });
const translated = (keys: Record<string, string>): Record<string, string> => {
  const result: Record<string, string> = {};
  Object.entries(keys).forEach(([code, key]) => Object.defineProperty(result, code, { get: () => t(key), enumerable: true }));
  return result;
};
const eventLabels = translated({
  LoginSucceeded: "userReport.events.LoginSucceeded", LoginFailed: "userReport.events.LoginFailed", GoogleLogin: "userReport.events.GoogleLogin", RefreshTokenIssued: "userReport.events.RefreshTokenIssued", Logout: "userReport.events.Logout", RegisterRequested: "userReport.events.RegisterRequested", OtpVerified: "userReport.events.OtpVerified", OtpFailed: "userReport.events.OtpFailed", PasswordChanged: "userReport.events.PasswordChanged", PasswordResetRequested: "userReport.events.PasswordResetRequested", PasswordResetCompleted: "userReport.events.PasswordResetCompleted", StaffCreated: "userReport.events.StaffCreated", PasswordForceReset: "userReport.events.PasswordForceReset", OwnerApplicationCreated: "userReport.events.OwnerApplicationCreated", OwnerApplicationBankUpdated: "userReport.events.OwnerApplicationBankUpdated", OwnerApplicationSubmitted: "userReport.events.OwnerApplicationSubmitted", OwnerRoleAssigned: "userReport.events.OwnerRoleAssigned", NationalIdSubmitted: "userReport.events.NationalIdSubmitted", NationalIdVerified: "userReport.events.NationalIdVerified", NationalIdNeedMoreInfo: "userReport.events.NationalIdNeedMoreInfo", NationalIdRejected: "userReport.events.NationalIdRejected", OwnerApplicationApproved: "userReport.events.OwnerApplicationApproved", OwnerApplicationRejected: "userReport.events.OwnerApplicationRejected", OwnerApplicationMoreInfoRequested: "userReport.events.OwnerApplicationMoreInfoRequested",
});
const userStatuses = translated({ Active: "userReport.statuses.Active", Pending: "userReport.statuses.Pending", Inactive: "userReport.statuses.Inactive", Banned: "userReport.statuses.Banned", Suspended: "userReport.statuses.Suspended" });
const roleLabels = translated({ Admin: "userReport.roles.Admin", Staff: "userReport.roles.Staff", Owner: "userReport.roles.Owner", Customer: "userReport.roles.Customer" });
export default function UserReportTab({ filters }: { filters: ReportFilters }) {
  const { t: tr } = useTranslation("reporting");
  const [page, setPage] = useState(1);
  const [keyword, setKeyword] = useState("");
  const [search, setSearch] = useState("");
  const result = useReportExplorer(getUserExplorer, { ...filters, page, pageSize: 10, keyword: search });
  const data = result.data;
  return <div className="space-y-5" aria-busy={result.loading}>
    <ExplorerState {...result} />
    {data && <>
      <div className="grid gap-4 sm:grid-cols-3"><StatCard label={tr("userReport.newAccounts")} value={data.newAccounts} icon={UserPlus} /><StatCard label={tr("userReport.activityEvents")} value={data.activity.totalEvents ?? "—"} icon={Activity} tone="blue" description={tr("userReport.activityEventsDescription")} /><StatCard label={tr("userReport.activeAccounts")} value={data.activity.activeUsers ?? "—"} icon={Users} tone="emerald" description={tr("userReport.activeAccountsDescription")} /></div>
      <p className="rounded-md bg-surface-subtle p-4 text-sm text-text-secondary">{tr("userReport.notice")}</p>
      {!data.activity.available && <p role="status" className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">{tr("userReport.activityUnavailable")}</p>}
      <ExplorerSeries title={tr("userReport.newAccountsTrend")} firstLabel={tr("userReport.newAccountsLabel")} points={data.newAccountTrend.map(point => ({ date: point.period, first: point.newAccounts }))} />
      {data.activity.available && <><ExplorerSeries title={tr("userReport.activityTrend")} firstLabel={tr("userReport.activityEventsLabel")} secondLabel={tr("userReport.activityAccountsLabel")} points={data.activity.trend.map(point => ({ date: point.period, first: point.events, second: point.activeUsers }))} /><ReportDialogButton title={tr("userReport.viewEventTypes")} icon={Activity}><ReportPanel icon={Activity} title={tr("userReport.eventSectionTitle")} description={tr("userReport.eventSectionDescription")}><ExplorerTable headers={[tr("userReport.eventHeaders.event"), tr("userReport.eventHeaders.count")]}>{data.activity.eventTypes.map(event => <tr key={event.event}><td className={explorerCell}>{eventLabels[event.event] ?? event.event}</td><td className={explorerCell}>{event.count}</td></tr>)}{!data.activity.eventTypes.length && <EmptyExplorerRow columns={2} />}</ExplorerTable></ReportPanel></ReportDialogButton></>}
    </>}
    <div className="flex flex-wrap justify-end"><ReportDialogButton title={tr("verification.aria")} icon={ShieldCheck} wide><VerificationReportPanel filters={filters} /></ReportDialogButton></div>
    <ReportPanel icon={Users} title={tr("userReport.accountsTitle")} description={tr("userReport.accountsDescription")} action={<ReportExportLink kind="users" filters={filters} keyword={search} />}>
      <form className="mb-4 flex flex-wrap gap-3" onSubmit={event => { event.preventDefault(); setPage(1); setSearch(keyword); }}><input aria-label={tr("userReport.searchAria")} maxLength={100} value={keyword} onChange={event => setKeyword(event.target.value)} placeholder={tr("userReport.searchPlaceholder")} className={`${explorerControl} sm:max-w-sm`} /><Button type="submit">{tr("userReport.search")}</Button><Button type="button" variant="outline" onClick={() => { setPage(1); setKeyword(""); setSearch(""); }}>{tr("userReport.clear")}</Button></form>
      {data && !result.loading && <><ExplorerTable centered headers={[tr("userReport.headers.id"), tr("userReport.headers.account"), tr("userReport.headers.role"), tr("userReport.headers.status"), tr("userReport.headers.createdAt")]}>{data.accounts.items.map(user => <tr key={user.userId}><td className={`${explorerCell} whitespace-nowrap`}>#{user.userId}</td><td className={explorerCell}><strong>{user.fullName}</strong></td><td className={explorerCell}>{user.roles.map(role => roleLabels[role] ?? role).join(", ") || "—"}</td><td className={explorerCell}>{userStatuses[user.status] ?? user.status}</td><td className={`${explorerCell} whitespace-nowrap`}>{reportDateTime(user.createdAt)}</td></tr>)}{!data.accounts.items.length && <EmptyExplorerRow columns={5} />}</ExplorerTable><ExplorerPagination {...data.accounts} onPage={setPage} /></>}
    </ReportPanel>
  </div>;
}
