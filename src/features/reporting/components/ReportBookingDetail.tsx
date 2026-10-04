import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download } from "lucide-react";
import Button from "@/components/common/Button";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { getBookingById, getInspectionReports } from "@/features/booking/bookingService";
import type { BookingResponse, InspectionReportResponse } from "@/features/booking/types";
import { downloadContractPdf, getContractContent, getContractsByBooking } from "@/features/contract/contractService";
import type { ContractContent, ContractItem } from "@/features/contract/types";
import ContractContentModal from "@/features/contract/components/ContractContentModal";
import { getApiErrorMessage } from "@/services/apiClient";
import { moneyFormat, reportLabels, reportDateTime, safeReportUrl } from "../reportUtils";
import { ExplorerState } from "./ExplorerCommon";

export default function ReportBookingDetail({ id, customerName, ownerName, onBack }: { id: number; customerName: string; ownerName: string; onBack: () => void }) {
  const detailStart = useRef<HTMLDivElement>(null);
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [contracts, setContracts] = useState<ContractItem[]>([]);
  const [inspections, setInspections] = useState<InspectionReportResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [contractError, setContractError] = useState<string | null>(null);
  const [inspectionError, setInspectionError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [content, setContent] = useState<ContractContent | null>(null);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (loading) return;
    detailStart.current?.scrollIntoView({ block: "start", behavior: "instant" });
    detailStart.current?.focus({ preventScroll: true });
  }, [loading]);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(null); setContractError(null); setInspectionError(null);
    void Promise.allSettled([getBookingById(id), getContractsByBooking(id), getInspectionReports(id)]).then(([b, c, i]) => {
      if (!active) return;
      if (b.status === "fulfilled") setBooking(b.value); else setError(getApiErrorMessage(b.reason, "Không thể tải booking."));
      if (c.status === "fulfilled") setContracts(c.value); else setContractError(getApiErrorMessage(c.reason, "Không thể tải hợp đồng. Hãy thử lại."));
      if (i.status === "fulfilled") setInspections(i.value); else setInspectionError(getApiErrorMessage(i.reason, "Không thể tải biên bản. Hãy thử lại."));
      setLoading(false);
    });
    return () => { active = false; };
  }, [id, retry]);
  async function contractAction(contractId: number, download: boolean) {
    setBusy(true); setActionError(null);
    try { if (download) await downloadContractPdf(contractId); else setContent(await getContractContent(contractId)); }
    catch (err) { setActionError(getApiErrorMessage(err, "Không thể đọc hợp đồng.")); }
    finally { setBusy(false); }
  }
  return <div ref={detailStart} tabIndex={-1} role="region" aria-label="Chi tiết booking" className="scroll-mt-24 space-y-5 outline-none">
    <Button variant="secondary" onClick={onBack}><ArrowLeft className="h-4 w-4" />Quay lại lịch sử booking</Button>
    <ExplorerState loading={loading} error={error} retry={() => setRetry(value => value + 1)} />
    {!loading && !error && booking && <>
      <SectionPanel title={`Chi tiết booking ${booking.bookingCode}`} description="Thông tin booking, hợp đồng và bàn giao xe trong cùng một luồng báo cáo.">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[
          ["Trạng thái", reportLabels[booking.status] ?? booking.status], ["Xe", booking.vehicleName ?? `#${booking.vehicleId}`],
          ["Khách hàng", `${customerName} (#${booking.customerId})`], ["Chủ xe", `${ownerName} (#${booking.ownerId})`], ["Ngày tạo", reportDateTime(booking.createdAt)],
          ["Nhận xe", reportDateTime(booking.startDate)], ["Trả xe", reportDateTime(booking.endDate)],
          ["Giá trị booking", moneyFormat.format(booking.totalAmount)], ["Tiền cọc", moneyFormat.format(booking.depositAmount)],
          ["Phí nền tảng", moneyFormat.format(booking.platformFee)], ["Địa điểm nhận xe", booking.pickupAddress],
          ["Địa điểm trả xe", booking.returnAddress || "—"], ["Lý do hủy", booking.cancelReason || "—"],
        ].map(([label, value]) => <div key={label} className="rounded-md bg-surface-subtle p-3"><dt className="text-xs text-text-secondary">{label}</dt><dd className="mt-2 break-words text-sm font-semibold">{value}</dd></div>)}</dl>
      </SectionPanel>
      <SectionPanel title="Hợp đồng" description="Xem nội dung hoặc tải bản PDF của từng phiên bản hợp đồng.">
        {contractError ? <ExplorerState loading={false} error={contractError} retry={() => setRetry(value => value + 1)} /> : !contracts.length ? <p className="text-sm text-text-secondary">Booking chưa có hợp đồng.</p> : <div className="space-y-3">{contracts.map(contract => <article key={contract.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-ui-border p-4"><div><h3 className="text-sm font-semibold">{contract.contractNumber} · v{contract.version}</h3><p className="mt-1 text-xs text-text-secondary">{reportLabels[contract.status] ?? contract.status} · {reportDateTime(contract.createdAt)}</p><p className="mt-2 text-xs">Chủ xe: {contract.ownerSignStatus === "Signed" ? `Đã ký ${reportDateTime(contract.ownerSignedAt)}` : "Chưa ký"} · Khách: {contract.customerSignStatus === "Signed" ? `Đã ký ${reportDateTime(contract.customerSignedAt)}` : "Chưa ký"}</p></div><div className="flex gap-2"><Button variant="outline" size="sm" disabled={busy} onClick={() => void contractAction(contract.id, false)}>Xem hợp đồng</Button><Button variant="outline" size="sm" disabled={busy} onClick={() => void contractAction(contract.id, true)}><Download className="h-4 w-4" />PDF</Button></div></article>)}</div>}
        {actionError && <p role="alert" className="mt-3 text-sm text-rose-600">{actionError}</p>}
      </SectionPanel>
      <SectionPanel title="Check-in / Check-out" description="Biên bản nhận và trả xe, ảnh bàn giao và xác nhận của khách.">
        {inspectionError ? <ExplorerState loading={false} error={inspectionError} retry={() => setRetry(value => value + 1)} /> : !inspections.length ? <p className="text-sm text-text-secondary">Chưa có biên bản check-in/out.</p> : <div className="grid gap-4 lg:grid-cols-2">{inspections.map(inspection => <article key={inspection.id} className="space-y-3 rounded-md border border-ui-border p-4"><h3 className="font-semibold">{inspection.type === "CheckIn" ? "Check-in · Nhận xe" : inspection.type === "CheckOut" ? "Check-out · Trả xe" : inspection.type}</h3><p className="text-xs text-text-secondary">#{inspection.id} · {reportDateTime(inspection.createdAt)}</p><dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-text-secondary">Công-tơ-mét</dt><dd>{inspection.odometerKm === null || inspection.odometerKm === undefined ? "—" : `${inspection.odometerKm} km`}</dd></div><div><dt className="text-text-secondary">Nhiên liệu</dt><dd>{inspection.fuelLevel ?? "—"}</dd></div><div><dt className="text-text-secondary">Tình trạng</dt><dd>{inspection.damageNoted ? "Có ghi nhận hư hại" : "Không ghi nhận hư hại"}</dd></div><div><dt className="text-text-secondary">Khách xác nhận</dt><dd>{inspection.isCustomerConfirmed ? "Đã xác nhận" : "Chưa xác nhận"}</dd></div></dl>{inspection.damageDescription && <p className="break-words text-sm">{inspection.damageDescription}</p>}
          <div className="grid grid-cols-3 gap-2">{inspection.images.filter(image => safeReportUrl(image.imageUrl)).map(image => <a key={image.id} href={safeReportUrl(image.imageUrl)} target="_blank" rel="noopener noreferrer"><img src={safeReportUrl(image.imageUrl)} alt={`Ảnh bàn giao #${image.id}`} loading="lazy" className="aspect-square w-full rounded-md object-cover" /></a>)}</div>
          {safeReportUrl(inspection.reportPdfUrl) && <a className="text-sm text-brand-600 underline" href={safeReportUrl(inspection.reportPdfUrl)} target="_blank" rel="noopener noreferrer">Mở PDF biên bản</a>}
        </article>)}</div>}
      </SectionPanel>
      <SectionPanel title="Lịch sử trạng thái booking"><ol className="space-y-3">{booking.statusHistory.map((entry, index) => <li key={`${entry.createdAt}-${index}`} className="border-l-2 border-brand-300 pl-4"><p className="text-sm font-semibold">{reportLabels[entry.toStatus] ?? entry.toStatus}</p><p className="mt-1 text-xs text-text-secondary">{reportDateTime(entry.createdAt)}{entry.note ? ` · ${entry.note}` : ""}</p></li>)}{!booking.statusHistory.length && <li className="text-sm text-text-secondary">Chưa có lịch sử trạng thái.</li>}</ol></SectionPanel>
    </>}
    <ContractContentModal content={content} onClose={() => setContent(null)} onDownloadPdf={contractId => void contractAction(contractId, true)} />
  </div>;
}
