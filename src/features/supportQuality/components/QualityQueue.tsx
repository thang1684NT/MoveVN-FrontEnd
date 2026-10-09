import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Search } from "lucide-react";
import Button from "@/components/common/Button";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { EmptyExplorerRow, ExplorerPagination, ExplorerState, ExplorerTable, explorerCell as cell, explorerControl as control } from "@/features/reporting/components/ExplorerCommon";
import { supportTicketPriorityLabels, supportTicketStatusLabels } from "@/features/supportTickets/supportTicketConstants";
import { getQualityQueue, getQualityStaff } from "../api";
import { useQualityLoad } from "../useQualityLoad";
import type { QualityQuery } from "../types";
import { QualityBadge } from "./QualityCommon";
import { qualityTimestamp } from "../format";

export default function QualityQueue({ admin, root }: { admin: boolean; root: string }) {
  const [query, setQuery] = useState<QualityQuery>({ page: 1, pageSize: 10 });
  const [keyword, setKeyword] = useState("");
  const loader = useCallback((signal: AbortSignal) => getQualityQueue(query, signal), [query]);
  const { data, loading, error, reload } = useQualityLoad(loader, true);
  const staffLoader = useCallback((signal: AbortSignal) => getQualityStaff(signal), []);
  const staff = useQualityLoad(staffLoader);
  function change(values: Partial<QualityQuery>) { setQuery(previous => ({ ...previous, ...values, page: 1 })); }
  return <SectionPanel title={admin ? "Theo dõi thời hạn ticket" : "Ticket bạn phụ trách"}
    description="Hiển thị đợt xử lý hiện tại, ưu tiên hạn gần nhất. Bộ lọc này xem toàn bộ ticket đang theo dõi, không giới hạn theo kỳ báo cáo."
    action={<Button variant="outline" size="sm" disabled={loading} onClick={reload}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Làm mới</Button>}>
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo thời hạn">{[{ value: undefined, label: "Đang xử lý" }, { value: "DueSoon", label: "Sắp đến hạn" }, { value: "Overdue", label: "Quá hạn" }, { value: "Pending", label: "Còn thời gian" }, { value: "Resolved", label: "Đã kết thúc" }].map(item => <Button key={item.label} size="sm" variant={query.state === item.value ? "primary" : "outline"} aria-pressed={query.state === item.value} onClick={() => change({ state: item.value })}>{item.label}</Button>)}</div>
      <form onSubmit={event => { event.preventDefault(); change({ keyword: keyword.trim() || undefined }); }} className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_180px_220px_auto]">
        <label className="text-xs font-medium text-text-secondary">Tìm ticket<input className={`${control} mt-1`} value={keyword} onChange={event => setKeyword(event.target.value)} maxLength={100} placeholder="Mã ticket, tiêu đề, tên khách hàng" /></label>
        <label className="text-xs font-medium text-text-secondary">Mức ưu tiên<select aria-label="Mức ưu tiên" className={`${control} mt-1`} value={query.priority || ""} onChange={event => change({ priority: event.target.value || undefined })}><option value="">Tất cả</option>{Object.entries(supportTicketPriorityLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        {admin ? <label className="text-xs font-medium text-text-secondary">Nhân viên phụ trách<select aria-label="Nhân viên phụ trách" className={`${control} mt-1`} value={query.unassigned ? "unassigned" : query.staffId || ""} onChange={event => change({ staffId: event.target.value && event.target.value !== "unassigned" ? Number(event.target.value) : undefined, unassigned: event.target.value === "unassigned" })}><option value="">Tất cả nhân viên</option><option value="unassigned">Chưa phân công</option>{staff.data?.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label> : <p className="py-2 text-xs text-text-secondary">Chỉ hiển thị ticket được giao cho tài khoản của bạn.</p>}
        <Button type="submit" variant="outline"><Search className="h-4 w-4" />Tìm kiếm</Button>
      </form>
      {admin && staff.error && <p role="alert" className="text-xs text-rose-600">Chưa tải được danh sách nhân viên. <button type="button" onClick={staff.reload} className="underline">Thử lại</button></p>}
      <ExplorerState loading={loading && !data} error={error} retry={reload} />
      {data && !error && <><ExplorerTable headers={["Ticket / khách hàng", "Phụ trách", "Hạn phản hồi", "Hạn giải quyết", "Thao tác"]}>
        {data.items.map(item => <tr key={item.sla.id}><td className={cell}><Link to={`${root}/${item.ticketId}`} className="font-semibold text-brand-700 hover:underline dark:text-brand-300">{item.ticketNumber}</Link><p className="mt-1 max-w-64 whitespace-normal break-words text-text-primary">{item.subject}</p><p className="mt-1 text-xs text-text-secondary">{item.customerName} · Đợt {item.sla.number}</p><p className="mt-1 text-xs text-text-secondary">{supportTicketPriorityLabels[item.sla.priority]} · {supportTicketStatusLabels[item.status] || item.status}</p></td>
          <td className={cell}>{item.staffName || "Chưa phân công"}</td>
          <td className={cell}><QualityBadge state={item.sla.responseState} /><p className="mt-2 text-xs text-text-secondary">{qualityTimestamp(item.sla.responseDueAt)}</p>{item.sla.firstResponseAt && <p className="mt-1 text-xs text-text-secondary">Đã phản hồi: {qualityTimestamp(item.sla.firstResponseAt)}</p>}</td>
          <td className={cell}><QualityBadge state={item.sla.resolutionState} /><p className="mt-2 text-xs text-text-secondary">{qualityTimestamp(item.sla.resolutionDueAt)}</p></td>
          <td className={cell}><Link to={`${root}/${item.ticketId}`} className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">Xem ticket</Link></td></tr>)}
        {!data.items.length && <EmptyExplorerRow columns={5} />}
      </ExplorerTable><ExplorerPagination page={data.page} pageSize={data.pageSize} totalCount={data.totalCount} onPage={page => setQuery(previous => ({ ...previous, page }))} /></>}
      <p className="text-xs leading-5 text-text-secondary">Dữ liệu tự cập nhật mỗi 30 giây. Ticket cũ chưa được theo dõi vẫn có trong <Link to={root} className="font-medium text-brand-700 underline dark:text-brand-300">Danh sách ticket</Link>.</p>
    </div>
  </SectionPanel>;
}
