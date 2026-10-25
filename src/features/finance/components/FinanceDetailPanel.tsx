import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, Landmark, Wallet } from "lucide-react";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Pagination from "@/components/common/Pagination";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { getApiErrorMessage } from "@/services/apiClient";
import TableTimestamp from "@/components/common/TableTimestamp";
import TableNote from "@/components/common/TableNote";
import { getFinanceDetails, type FinanceDetails, type FinanceDetailKind } from "../services/financeService";

export const financeDetailLabels: Record<FinanceDetailKind, string> = {
  fees: "Phí nền tảng đã thu", held: "Cọc đang tạm giữ", payouts: "Tiền đã chi ra ngân hàng",
  transactions: "Giao dịch ví", cancellations: "Booking đã hủy", "owner-earnings": "Tiền về ví chủ xe", refunds: "Tiền hoàn vào ví",
};

const descriptions: Record<FinanceDetailKind, string> = {
  fees: "Phí thực tế đã ghi nhận vào ví hệ thống, gồm phí khi hoàn tất và phí khi hủy booking.",
  held: "Cọc nhận trong kỳ được chọn và hiện còn đang giữ. Đây không phải số dư tạm giữ tại thời điểm kết thúc một kỳ trong quá khứ.",
  payouts: "Các khoản rút tiền hoặc chi tự động đã hoàn tất chuyển ra ngân hàng, tính theo ngày hoàn tất.",
  transactions: "Từng bút toán ví đã hoàn tất. Một lần chuyển tiền nội bộ có thể có hai bút toán; tổng giá trị ghi sổ không phải doanh thu hay tiền vào ngân hàng.",
  cancellations: "Phân chia cọc thực thu khi hủy. Tổng cọc = hoàn khách + hệ thống nhận + chủ xe nhận. Booking chưa thu cọc hiển thị 0đ.",
  "owner-earnings": "Tiền đã ghi nhận vào ví chủ xe từ booking hoàn tất hoặc bồi thường khi hủy. Khoản này chưa đồng nghĩa đã chuyển ra ngân hàng.",
  refunds: "Các giao dịch hoàn tiền đã ghi nhận vào ví người nhận. Hoàn vào ví chưa đồng nghĩa hoàn ra tài khoản ngân hàng.",
};

export const financeTransactionLabels: Record<string, string> = {
  TopUp: "Nạp ví", BookingEarning: "Thu nhập từ booking", BookingPayment: "Thanh toán cọc",
  Refund: "Hoàn tiền", Withdrawal: "Rút tiền", AutoPayout: "Chi tự động", Penalty: "Phụ phí / phạt",
  DisputeCompensation: "Bồi thường khiếu nại", PlatformFeeRevenue: "Phí nền tảng",
  PlatformFee: "Phí nền tảng (giao dịch cũ)", PayoutReversal: "Hoàn lại tiền chuyển khoản",
  AdminAdjust: "Điều chỉnh ví", BookingEarningReversal: "Thu hồi khoản giải ngân",
};

const sources: Record<string, string> = {
  Cancellation: "Từ hủy booking", Customer: "Khách hàng hủy", Owner: "Chủ xe hủy",
  ContractOverdue: "Quá hạn ký hợp đồng", PreviousBookingLateReturn: "Booking trước trả xe trễ",
  PaymentTimeout: "Quá hạn thanh toán", OwnerNoShow: "Chủ xe không giao xe", OverdueNoShow: "Quá hạn nhận xe",
};
const statuses: Record<string, string> = {
  Completed: "Hoàn tất", Held: "Đang giữ", Refunded: "Đã hoàn đủ", PartiallyForfeited: "Hoàn một phần",
  Forfeited: "Không hoàn cọc", None: "Chưa thu cọc",
};
const money = (value: number) => `${new Intl.NumberFormat("vi-VN").format(value)}đ`;
const linkClass = "rounded-sm font-medium text-text-primary transition-colors hover:text-brand-700 hover:underline hover:underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-text-secondary dark:hover:text-brand-300";
const statusTones: Record<string, string> = {
  Completed: "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300",
  Held: "bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300",
  Refunded: "bg-sky-50 text-sky-700 ring-sky-600/15 dark:bg-sky-500/10 dark:text-sky-300",
  PartiallyForfeited: "bg-orange-50 text-orange-700 ring-orange-600/15 dark:bg-orange-500/10 dark:text-orange-300",
  Forfeited: "bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300",
  None: "bg-surface-subtle text-text-secondary ring-slate-500/10 dark:bg-surface-elevated dark:text-text-secondary",
};

export default function FinanceDetailPanel({ kind, from, to, basePath, onSelect }: {
  kind: FinanceDetailKind; from: string; to: string; basePath: string; onSelect: (kind: FinanceDetailKind) => void;
}) {
  const [data, setData] = useState<FinanceDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [draftKeyword, setDraftKeyword] = useState("");
  const [keyword, setKeyword] = useState("");
  const [type, setType] = useState("");
  const bookingList = kind === "held" || kind === "cancellations";
  const cancelled = kind === "cancellations";
  useEffect(() => {
    let active = true;
    setLoading(true); setError(null);
    void getFinanceDetails({ kind, from, to, page, pageSize: 20, keyword: keyword || undefined, transactionType: type || undefined })
      .then(result => { if (active) setData(result); })
      .catch(err => { if (active) { setData(null); setError(getApiErrorMessage(err, "Không tải được danh sách tài chính.")); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [kind, from, to, page, keyword, type]);

  const userLink = (id?: number | null, name?: string | null) => id
    ? <Link className={`${linkClass} block truncate`} title={name?.trim() || `Người dùng #${id}`} to={`${basePath}/users/${id}`}>{name?.trim() || `Người dùng #${id}`}</Link> : "—";

  return (
    <SectionPanel title="Danh sách tài chính" description={descriptions[kind]} contentClassName="space-y-4">
      <div className="flex flex-wrap gap-2" aria-label="Loại danh sách tài chính">
        {(Object.keys(financeDetailLabels) as FinanceDetailKind[]).map(value => (
          <button key={value} type="button" aria-pressed={kind === value} onClick={() => onSelect(value)}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${kind === value ? "bg-brand-600 text-white" : "bg-surface-subtle text-text-secondary dark:bg-surface-elevated dark:text-text-secondary"}`}>
            {financeDetailLabels[value]}
          </button>
        ))}
      </div>
      <form className="flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); setPage(1); setKeyword(draftKeyword.trim()); }}>
        <input aria-label="Tìm trong danh sách tài chính" value={draftKeyword} onChange={event => setDraftKeyword(event.target.value)}
          placeholder="Tên người dùng, mã booking hoặc mã giao dịch..." className="min-w-64 flex-1 rounded-md border border-ui-border px-3 py-2 text-sm dark:border-ui-border dark:bg-surface-card" />
        {kind === "transactions" && <select aria-label="Loại giao dịch ví" value={type} onChange={event => { setPage(1); setType(event.target.value); }} className="ops-card rounded-md border border-ui-border px-3 py-2 text-sm dark:bg-surface-card">
          <option value="">Tất cả loại giao dịch</option>
          {Object.entries(financeTransactionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>}
        <Button type="submit" variant="secondary">Tìm kiếm</Button>
      </form>
      {error && <Alert variant="error" title="Không thể tải dữ liệu">{error}</Alert>}
      {loading ? <div className="flex min-h-40 items-center justify-center"><LoadingSpinner /></div> : data && <>
        <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary dark:text-text-secondary">
          <span className="rounded-lg bg-surface-subtle px-3 py-2 font-medium dark:bg-surface-elevated">{data.totalCount} bản ghi</span>
          <span className="rounded-lg bg-brand-50 px-3 py-2 text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">{kind === "transactions" ? "Tổng giá trị ghi sổ" : "Tổng tiền"}: <strong className="ml-1 tabular-nums">{money(data.totalAmount)}</strong></span>
          {cancelled && <>
            <span className="rounded-lg bg-sky-50 px-3 py-2 text-sky-800 dark:bg-sky-500/10 dark:text-sky-200">Hoàn khách: <strong className="tabular-nums">{money(data.totalRefundAmount)}</strong></span>
            <span className="rounded-lg bg-violet-50 px-3 py-2 text-violet-800 dark:bg-violet-500/10 dark:text-violet-200">Hệ thống nhận: <strong className="tabular-nums">{money(data.totalPlatformFee)}</strong></span>
            <span className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">Chủ xe nhận: <strong className="tabular-nums">{money(data.totalOwnerAmount)}</strong></span>
          </>}
        </div>
        <div className="isolate max-h-[560px] overflow-auto rounded-xl border border-ui-border dark:border-ui-border" tabIndex={0} role="region" aria-label="Bảng chi tiết tài chính">
          <table className={`w-full table-fixed text-left text-sm dark:text-text-secondary ${cancelled ? "min-w-[1696px]" : bookingList ? "min-w-[1340px]" : "min-w-[1140px]"}`}>
            <caption className="sr-only">{financeDetailLabels[kind]}</caption>
            <colgroup><col className="w-[136px]" /><col className="w-[232px]" /><col className="w-[192px]" />
              {bookingList && <col className="w-[192px]" />}<col className="w-[152px]" /><col className="w-[116px]" />
              {cancelled && <><col className="w-[116px]" /><col className="w-[116px]" /><col className="w-[116px]" /></>}
              <col className="w-[136px]" /><col /></colgroup>
            <thead className="sticky top-0 z-10 border-b border-ui-border bg-surface-base/95 text-caption font-semibold uppercase tracking-[0.06em] text-text-muted backdrop-blur dark:border-ui-border dark:bg-surface-elevated"><tr>
              <th scope="col" className="whitespace-nowrap px-4 py-3.5">Thời gian</th><th scope="col" className="whitespace-nowrap px-4 py-3.5">Đối tượng</th>
              {bookingList ? <><th scope="col" className="whitespace-nowrap px-4 py-3.5">Khách hàng</th><th scope="col" className="whitespace-nowrap px-4 py-3.5">Chủ xe</th></> : <th scope="col" className="whitespace-nowrap px-4 py-3.5">Người nhận / chủ ví</th>}
              <th scope="col" className="whitespace-nowrap px-4 py-3.5">{cancelled ? "Nguồn hủy" : "Loại / nguồn"}</th>
              <th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">{cancelled ? "Cọc thực thu" : "Số tiền"}</th>
              {cancelled && <><th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">Hoàn khách</th><th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">Hệ thống nhận</th><th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">Chủ xe nhận</th></>}
              <th scope="col" className="whitespace-nowrap px-4 py-3.5">Trạng thái</th><th scope="col" className="px-4 py-3.5">Ghi chú</th>
            </tr></thead>
            <tbody className="divide-y divide-ui-border dark:divide-ui-border">
              {data.items.length === 0 ? <tr><td colSpan={cancelled ? 11 : bookingList ? 8 : 7} className="py-10 text-center text-text-muted">Chưa có dữ liệu trong kỳ hoặc bộ lọc này.</td></tr> : data.items.map(item => <tr key={item.id} className="group transition-colors even:bg-surface-base/40 hover:bg-brand-50/40 dark:even:bg-surface-card/[0.015] dark:hover:bg-surface-card/[0.04]">
                <td className="px-4 py-4 align-top"><TableTimestamp value={item.occurredAt} /></td>
                <td className="px-4 py-4 align-top">
                  <div className="flex items-start gap-2">
                    {item.bookingId ? <CalendarDays aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                      : item.withdrawalId ? <Landmark aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                        : <Wallet aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />}
                    <div className="min-w-0">
                      {item.bookingId ? <Link className={`${linkClass} block truncate`} title={item.bookingCode || `Booking #${item.bookingId}`} to={`${basePath}/bookings/${item.bookingId}`}>{item.bookingCode || `Booking #${item.bookingId}`}</Link>
                        : item.withdrawalId ? <Link className={linkClass} to={`${basePath}/withdrawals?withdrawalId=${item.withdrawalId}`}>Rút tiền #{item.withdrawalId}</Link>
                          : item.userId && item.walletId ? <Link className={linkClass} to={`${basePath}/wallets?userId=${item.userId}`}>Ví #{item.walletId}</Link> : `Giao dịch #${item.id}`}
                      {!bookingList && <p className="mt-1 text-caption tabular-nums text-text-muted">Giao dịch #{item.id}</p>}
                    </div>
                    {(item.bookingId || item.withdrawalId || (item.userId && item.walletId)) && <ArrowUpRight aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300 transition-colors group-hover:text-brand-500" />}
                  </div>
                </td>
                {bookingList ? <><td className="px-4 py-4 align-top">{userLink(item.customerId, item.customerName)}</td><td className="px-4 py-4 align-top">{userLink(item.ownerId, item.ownerName)}</td></> : <td className="px-4 py-4 align-top">{userLink(item.userId, item.userName)}</td>}
                <td className="px-4 py-4 align-top leading-5">{cancelled ? sources[item.source ?? ""] || item.source || "—" : item.transactionType ? financeTransactionLabels[item.transactionType] || item.transactionType : kind === "held" ? "Tiền cọc" : "Chuyển ngân hàng"}
                  {!cancelled && item.source && <p className="mt-1 text-xs text-text-muted">{sources[item.source] || item.source}</p>}
                </td>
                <td className={`whitespace-nowrap px-4 py-4 text-right align-top font-semibold tabular-nums ${item.amount < 0 ? "text-rose-600" : "text-text-primary dark:text-text-primary"}`}>{money(item.amount)}</td>
                {cancelled && <><td className="whitespace-nowrap px-4 py-4 text-right align-top font-medium tabular-nums text-sky-700 dark:text-sky-300">{money(item.refundAmount)}</td><td className="whitespace-nowrap px-4 py-4 text-right align-top font-medium tabular-nums text-violet-700 dark:text-violet-300">{money(item.platformFee)}</td><td className="whitespace-nowrap px-4 py-4 text-right align-top font-medium tabular-nums text-emerald-700 dark:text-emerald-300">{money(item.ownerAmount)}</td></>}
                <td className="px-4 py-4 align-top"><span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-caption font-semibold ring-1 ring-inset ${statusTones[item.status] || statusTones.None}`}><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />{statuses[item.status] || item.status}</span></td>
                <td className="px-4 py-4 align-top"><TableNote text={item.note} /></td>
              </tr>)}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalPages={Math.max(1, Math.ceil(data.totalCount / 20))} onPageChange={setPage} />
      </>}
    </SectionPanel>
  );
}
