import { useState } from "react";
import ReportExportLink from "@/features/reportCenter/components/ReportExportLink";
import { Activity, UserPlus, Users } from "lucide-react";
import Button from "@/components/common/Button";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatCard from "@/components/dashboard/StatCard";
import { getUserExplorer } from "../reportService";
import { useReportExplorer } from "../useReportExplorer";
import type { ReportFilters } from "../types";
import { reportDateTime } from "../reportUtils";
import { EmptyExplorerRow, ExplorerPagination, ExplorerState, ExplorerTable, explorerCell, explorerControl } from "./ExplorerCommon";
import ExplorerSeries from "./ExplorerSeries";
import VerificationReportPanel from "./VerificationReportPanel";

const eventLabels: Record<string, string> = { LoginSucceeded: "Đăng nhập thành công", LoginFailed: "Đăng nhập thất bại", GoogleLogin: "Đăng nhập Google", RefreshTokenIssued: "Gia hạn phiên", Logout: "Đăng xuất", RegisterRequested: "Yêu cầu đăng ký", OtpVerified: "Xác nhận OTP", OtpFailed: "OTP thất bại", PasswordChanged: "Đổi mật khẩu", PasswordResetRequested: "Yêu cầu đặt lại mật khẩu", PasswordResetCompleted: "Đặt lại mật khẩu", StaffCreated: "Tạo nhân viên", PasswordForceReset: "Buộc đặt lại mật khẩu", OwnerApplicationCreated: "Tạo hồ sơ chủ xe", OwnerApplicationBankUpdated: "Cập nhật hồ sơ ngân hàng", OwnerApplicationSubmitted: "Gửi hồ sơ chủ xe", OwnerRoleAssigned: "Cấp quyền chủ xe", NationalIdSubmitted: "Gửi CCCD", NationalIdVerified: "Xác minh CCCD", NationalIdNeedMoreInfo: "Yêu cầu bổ sung CCCD", NationalIdRejected: "Từ chối CCCD", OwnerApplicationApproved: "Duyệt chủ xe", OwnerApplicationRejected: "Từ chối chủ xe", OwnerApplicationMoreInfoRequested: "Yêu cầu bổ sung hồ sơ" };
const userStatuses: Record<string, string> = { Active: "Hoạt động", Pending: "Chờ xác minh", Inactive: "Ngừng hoạt động", Banned: "Bị khóa", Suspended: "Tạm khóa" };
const roleLabels: Record<string, string> = { Admin: "Quản trị", Staff: "Nhân viên", Owner: "Chủ xe", Customer: "Khách hàng" };
export default function UserReportTab({ filters }: { filters: ReportFilters }) {
  const [page, setPage] = useState(1);
  const [keyword, setKeyword] = useState("");
  const [search, setSearch] = useState("");
  const result = useReportExplorer(getUserExplorer, { ...filters, page, pageSize: 10, keyword: search });
  const data = result.data;
  return <div className="space-y-5" aria-busy={result.loading}>
    <ExplorerState {...result} />
    {data && <>
      <div className="grid gap-4 sm:grid-cols-3"><StatCard label="Tài khoản mới" value={data.newAccounts} icon={UserPlus} /><StatCard label="Lượt nhật ký tài khoản" value={data.activity.totalEvents ?? "—"} icon={Activity} tone="blue" description="Số sự kiện có mã tài khoản được ghi nhật ký trong kỳ" /><StatCard label="Tài khoản có nhật ký" value={data.activity.activeUsers ?? "—"} icon={Users} tone="emerald" description="Đếm tài khoản duy nhất trong nguồn nhật ký" /></div>
      <p className="rounded-md bg-surface-subtle p-4 text-sm text-text-secondary">Nhật ký tài khoản chỉ phản ánh các sự kiện đã được ghi nhận, chưa bao phủ mọi lượt sử dụng. Nhật ký cũ được lưu trong 90 ngày; một tài khoản có nhiều sự kiện sẽ được cộng nhiều lượt. Thống kê CCCD và OTP đầy đủ hơn được trình bày riêng bên dưới.</p>
      {!data.activity.available && <p role="status" className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">Nguồn nhật ký hoạt động chưa truy cập được. Thống kê tài khoản mới vẫn hiển thị; lượt hoạt động chưa có dữ liệu để kết luận.</p>}
      <ExplorerSeries title="Tài khoản mới theo kỳ" firstLabel="Tài khoản mới" points={data.newAccountTrend.map(point => ({ date: point.period, first: point.newAccounts }))} />
      {data.activity.available && <><ExplorerSeries title="Nhật ký tài khoản theo kỳ" firstLabel="Lượt nhật ký" secondLabel="Tài khoản có nhật ký" points={data.activity.trend.map(point => ({ date: point.period, first: point.events, second: point.activeUsers }))} /><details className="ops-card rounded-lg border border-ui-border bg-surface-card"><summary className="cursor-pointer px-5 py-4 text-sm font-semibold">Xem loại sự kiện trong nhật ký tài khoản</summary><SectionPanel title="Sự kiện đã ghi nhật ký" description="Các lượt CCCD/OTP trong bảng này chỉ là nhật ký đã ghi, chưa đầy đủ các luồng xác thực. Dùng báo cáo CCCD/OTP riêng để xem số liệu tổng hợp."><ExplorerTable headers={["Sự kiện nhật ký", "Số lượt"]}>{data.activity.eventTypes.map(event => <tr key={event.event}><td className={explorerCell}>{eventLabels[event.event] ?? event.event}</td><td className={explorerCell}>{event.count}</td></tr>)}{!data.activity.eventTypes.length && <EmptyExplorerRow columns={2} />}</ExplorerTable></SectionPanel></details></>}
    </>}
    <VerificationReportPanel filters={filters} />
    <SectionPanel title="Tài khoản mới trong kỳ" description="Theo ngày tạo tài khoản. Vai trò và trạng thái hiển thị là giá trị hiện tại." action={<ReportExportLink kind="users" filters={filters} keyword={search} />}>
      <form className="mb-4 flex flex-wrap gap-3" onSubmit={event => { event.preventDefault(); setPage(1); setSearch(keyword); }}><input aria-label="Tìm tài khoản mới" maxLength={100} value={keyword} onChange={event => setKeyword(event.target.value)} placeholder="Tìm theo họ tên…" className={`${explorerControl} sm:max-w-sm`} /><Button type="submit">Tìm kiếm</Button><Button type="button" variant="outline" onClick={() => { setPage(1); setKeyword(""); setSearch(""); }}>Xóa lọc</Button></form>
      {data && !result.loading && <><ExplorerTable centered headers={["Mã tài khoản", "Tài khoản", "Vai trò", "Trạng thái", "Ngày tạo"]}>{data.accounts.items.map(user => <tr key={user.userId}><td className={`${explorerCell} whitespace-nowrap`}>#{user.userId}</td><td className={explorerCell}><strong>{user.fullName}</strong></td><td className={explorerCell}>{user.roles.map(role => roleLabels[role] ?? role).join(", ") || "—"}</td><td className={explorerCell}>{userStatuses[user.status] ?? user.status}</td><td className={`${explorerCell} whitespace-nowrap`}>{reportDateTime(user.createdAt)}</td></tr>)}{!data.accounts.items.length && <EmptyExplorerRow columns={5} />}</ExplorerTable><ExplorerPagination {...data.accounts} onPage={setPage} /></>}
    </SectionPanel>
  </div>;
}
