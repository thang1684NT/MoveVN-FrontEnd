import { CheckCircle2, Fingerprint, KeyRound, Send, ShieldCheck, Users, XCircle } from "lucide-react";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatCard from "@/components/dashboard/StatCard";
import { getVerificationExplorer } from "../reportService";
import { useReportExplorer } from "../useReportExplorer";
import { numberFormat, reportDateTime } from "../reportUtils";
import type { ReportFilters } from "../types";
import { ExplorerState, ExplorerTable, explorerCell } from "./ExplorerCommon";

const purposes: Record<string, string> = {
  Register: "Đăng ký tài khoản", VerifyEmail: "Xác minh email", ForgotPassword: "Đặt lại mật khẩu",
  BankAccountUpdate: "Cập nhật ngân hàng", SetupPin: "Thiết lập PIN", ForgotPin: "Đặt lại PIN",
  ContractView: "Xem hợp đồng", ContractSign: "Ký hợp đồng",
};
const statusLabels: Record<string, string> = {
  Processing: "Đang xử lý", Pending: "Chờ duyệt", NeedMoreInfo: "Cần bổ sung",
  Verified: "Đã xác minh", Rejected: "Bị từ chối", Failed: "Xử lý lỗi",
};
const statusTones: Record<string, string> = {
  Verified: "text-emerald-700 dark:text-emerald-400", Rejected: "text-rose-700 dark:text-rose-400",
  Failed: "text-rose-700 dark:text-rose-400", Pending: "text-amber-700 dark:text-amber-400",
  NeedMoreInfo: "text-amber-700 dark:text-amber-400", Processing: "text-blue-700 dark:text-blue-400",
};

export default function VerificationReportPanel({ filters }: { filters: ReportFilters }) {
  const result = useReportExplorer(getVerificationExplorer, { ...filters, page: 1, pageSize: 10 });
  const data = result.data;
  return <div className="space-y-5" aria-busy={result.loading} aria-label="Báo cáo xác thực CCCD và OTP">
    <ExplorerState {...result} />
    {data && <>
      <SectionPanel title="OTP · Gửi mã và xác nhận" description="Bao gồm đăng ký, email, mật khẩu, ngân hàng, PIN và hợp đồng. Mỗi mã được tạo khi gửi hoặc gửi lại tính một lần.">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Mã OTP tạo trong kỳ" value={numberFormat.format(data.otp.created)} icon={Send} description="Theo thời điểm tạo mã" />
          <StatCard label="Xác nhận OTP trong kỳ" value={numberFormat.format(data.otp.successfulInPeriod)} icon={CheckCircle2} tone="emerald" description="Theo thời điểm dùng mã thành công, gồm cả mã tạo trước kỳ" />
          <StatCard label="Lượt OTP thất bại đã lưu" value={numberFormat.format(data.otp.failedAttempts)} icon={XCircle} tone="rose" description="Tổng lượt nhập sai/hết hạn đã lưu trên các mã tạo trong kỳ" />
        </div>
        <div className="mt-5"><ExplorerTable centeredHeaders={["Mã tạo trong kỳ", "Đã dùng¹", "Chưa dùng¹", "Thất bại đã lưu¹", "Xác nhận trong kỳ"]} headers={["Mục đích", "Mã tạo trong kỳ", "Đã dùng¹", "Chưa dùng¹", "Thất bại đã lưu¹", "Xác nhận trong kỳ"]}>
          {data.otp.purposes.map(row => <tr key={row.purpose}>
            <td className={explorerCell}><span className="flex items-center gap-2"><KeyRound aria-hidden="true" className="h-4 w-4 shrink-0 text-text-secondary" />{purposes[row.purpose] ?? row.purpose}</span></td>
            {[row.created, row.used, row.unused, row.failedAttempts, row.successfulInPeriod].map((value, index) => <td key={index} className={`${explorerCell} text-center tabular-nums`}>{numberFormat.format(value)}</td>)}
          </tr>)}
          <tr className="bg-surface-subtle font-semibold"><td className={explorerCell}>Tổng cộng</td>{[data.otp.created, data.otp.used, data.otp.unused, data.otp.failedAttempts, data.otp.successfulInPeriod].map((value, index) => <td key={index} className={`${explorerCell} text-center tabular-nums`}>{numberFormat.format(value)}</td>)}</tr>
        </ExplorerTable></div>
        <div className="mt-4 space-y-2 rounded-md bg-surface-subtle p-4 text-sm leading-6 text-text-secondary">
          <p>¹ Trạng thái hiện tại của các mã được tạo trong kỳ. “Chưa dùng” gồm cả mã đã hết hạn. Một mã có thể có nhiều lượt thất bại rồi mới được dùng thành công.</p>
          <p>Lượt thất bại được lưu theo từng mã, chưa có thời điểm riêng cho mỗi lần thử. Chỉ số này chưa bao gồm các lần bị chặn do vượt giới hạn, dùng lại mã hoặc không tìm thấy mã.</p>
          <p>“Xác nhận trong kỳ” lọc theo thời điểm dùng thành công, nên có thể lớn hơn số mã tạo trong kỳ. Các cột này không cộng chung thành tổng lượt test.</p>
        </div>
        {data.otp.usedWithoutTimestamp > 0 && <p role="status" className="mt-3 text-sm text-amber-700 dark:text-amber-300">Có {numberFormat.format(data.otp.usedWithoutTimestamp)} mã tạo trong kỳ đã dùng nhưng thiếu thời điểm xác nhận. Các mã này chỉ tính ở cột “Đã dùng”, chưa được tính vào “Xác nhận trong kỳ”.</p>}
      </SectionPanel>
      <SectionPanel title="CCCD · Yêu cầu và kết quả xác minh" description="Bao gồm hồ sơ được hệ thống xác minh tự động và hồ sơ do admin/staff duyệt. Mỗi yêu cầu lưu thành công tính một lần, kể cả cùng tài khoản gửi lại.">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Yêu cầu CCCD tạo trong kỳ" value={numberFormat.format(data.nationalId.submitted)} icon={Fingerprint} description="Theo thời điểm tạo yêu cầu" />
          <StatCard label="CCCD xác minh trong kỳ" value={numberFormat.format(data.nationalId.verifiedInPeriod)} icon={ShieldCheck} tone="emerald" description="Theo ngày xử lý gần nhất đã lưu, gồm cả hồ sơ tạo trước kỳ" />
          <StatCard label="Tài khoản gửi CCCD" value={numberFormat.format(data.nationalId.applicants)} icon={Users} tone="blue" description="Mỗi tài khoản gửi yêu cầu trong kỳ chỉ tính một lần" />
        </div>
        <h3 className="mb-3 mt-5 text-sm font-semibold">Trạng thái hiện tại của yêu cầu tạo trong kỳ</h3>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{data.nationalId.statuses.map(row => <article key={row.status} className="rounded-lg border border-ui-border bg-surface-subtle p-4">
          <p className="text-sm text-text-secondary">{statusLabels[row.status] ?? row.status}</p>
          <div className="mt-2 flex items-baseline justify-between gap-3"><strong className={`text-2xl tabular-nums ${statusTones[row.status] ?? "text-text-primary"}`}>{numberFormat.format(row.count)}</strong><span className="text-sm tabular-nums text-text-secondary">{numberFormat.format(row.percentage)}%</span></div>
        </article>)}</div>
        <p className="mt-4 rounded-md bg-surface-subtle p-4 text-sm leading-6 text-text-secondary">Tỷ lệ trạng thái tính trên số yêu cầu tạo trong kỳ. Số xác minh trong kỳ dựa vào ngày nhân viên duyệt hoặc ngày hệ thống xử lý; đây là kết quả gần nhất còn lưu của hồ sơ, chưa phải toàn bộ lịch sử các lần duyệt.</p>
        {data.nationalId.verifiedWithoutTimestamp > 0 && <p role="status" className="mt-3 text-sm text-amber-700 dark:text-amber-300">Có {numberFormat.format(data.nationalId.verifiedWithoutTimestamp)} hồ sơ tạo trong kỳ đã xác minh nhưng thiếu ngày xử lý. Các hồ sơ này vẫn nằm trong trạng thái “Đã xác minh”, chưa được tính vào “CCCD xác minh trong kỳ”.</p>}
      </SectionPanel>
      <p className="flex items-center gap-2 text-xs text-text-secondary"><ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0" />Số liệu xác thực cập nhật {reportDateTime(data.snapshotAt)}. Không phụ thuộc nhật ký hoạt động tài khoản.</p>
    </>}
  </div>;
}
