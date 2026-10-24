import { useState } from "react";
import Button from "@/components/common/Button";
import { showToast } from "@/components/common/toastStore";
import { getApiErrorMessage } from "@/services/apiClient";
import { escalateDispute, requestMoreDisputeEvidence, getDisputeById, updateTrafficFine, uploadDisputeEvidenceImages, type TrafficFineAction } from "./disputeService";
import type { DisputeDetailResponse, EvidenceRequestedFrom } from "./types";

export const trafficFineStatusLabels: Record<string, string> = {
  Submitted: "Chờ xác minh hồ sơ", AwaitingCustomerResponse: "Chờ khách xác nhận trách nhiệm",
  ResponsibilityDisputed: "Khách phản đối trách nhiệm", AwaitingPayment: "Chờ chứng từ thanh toán",
  PaymentProofSubmitted: "Chờ xác minh chứng từ", Resolved: "Đã xác minh hoàn tất", Rejected: "Hồ sơ bị từ chối",
};
const date = (s?: string | null) => s ? new Date(s).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) : "—";
const money = (n: number) => `${n.toLocaleString("vi-VN")}đ`;
const input = "mt-1 w-full rounded-md border border-ui-border-strong p-2";

export function validProofFiles(files: File[]) {
  return files.length >= 1 && files.length <= 6 && files.every(f => ["image/jpeg", "image/png", "image/webp"].includes(f.type) && f.size <= 5 * 1024 * 1024);
}
function Images({ urls }: { urls?: string | null }) {
  return <div className="flex flex-wrap gap-2">{(urls ?? "").split(/[\n\r,]+/).filter(Boolean).map(url =>
    <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt="Chứng từ phạt nguội" className="h-24 w-24 rounded-md border object-cover" /></a>)}</div>;
}

export default function TrafficFinePanel({ dispute, userId, role, onChange }: {
  dispute: DisputeDetailResponse; userId?: number; role: string; onChange: (detail: DisputeDetailResponse) => void;
}) {
  const [note, setNote] = useState("");
  const [paidAt, setPaidAt] = useState("");
  const [reference, setReference] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [evidenceTarget, setEvidenceTarget] = useState<EvidenceRequestedFrom>("Both");
  const fine = dispute.trafficFine;
  if (!fine) return <section className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm">
    <h3 className="font-semibold">Hồ sơ phạt nguội cũ</h3>
    <p className="mt-2">Hồ sơ chưa có thông tin thông báo và chứng từ thanh toán theo luồng mới. Trạng thái xử lý cũ không chứng minh đã nộp phạt. Cần lập hồ sơ phạt nguội mới có đầy đủ thông tin để theo dõi.</p>
  </section>;
  const terminal = dispute.status === "Resolved" || ["Resolved", "Rejected"].includes(fine.status);
  const handler = !terminal && (role === "Admin" || (role === "Staff" && !dispute.adminManaged && dispute.status !== "Escalated"));
  const customer = userId === dispute.customerId && !terminal;
  const owner = userId === dispute.ownerId && !terminal;
  const pending = fine.paymentProofs.find(p => p.status === "Pending");

  async function act(action: TrafficFineAction | "evidence-request" | "escalate", extra: Parameters<typeof updateTrafficFine>[2] = { expectedVersion: fine!.version }) {
    if (busy || !fine) return;
    setBusy(true);
    try {
      let evidence: { urls: string[]; tokens: string[] } | undefined;
      if (action === "payment-proof") {
        if (!validProofFiles(files) || !paidAt || !reference.trim()) throw new Error("Cần ngày thanh toán, mã biên lai và 1–6 ảnh JPG/PNG/WebP, mỗi ảnh tối đa 5 MB.");
        evidence = await uploadDisputeEvidenceImages(files);
      }
      const updated = action === "evidence-request"
        ? await requestMoreDisputeEvidence(dispute.id, { requestedFrom: evidenceTarget, message: note, updatedAt: dispute.updatedAt })
        : action === "escalate" ? await escalateDispute(dispute.id, { resolution: note, compensationDirection: "NoCompensation", settlementMethod: "ExternalOnly", updatedAt: dispute.updatedAt })
        : await updateTrafficFine(dispute.id, action, {
        ...extra, expectedVersion: fine.version, note,
        ...(evidence ? { amount: fine.amount, paidAt: new Date(`${paidAt}+07:00`).toISOString(), transactionReference: reference,
          evidenceUrls: evidence.urls.join("\n"), evidenceUploadTokens: evidence.tokens } : {}),
      });
      onChange(updated); setNote(""); setFiles([]);
      showToast({ type: "success", title: "Đã cập nhật hồ sơ phạt nguội", message: "Trạng thái và chứng từ đã được lưu." });
    } catch (err) {
      showToast({ type: "error", title: "Không thể cập nhật", message: getApiErrorMessage(err, err instanceof Error ? err.message : "Vui lòng thử lại.") });
      try { onChange(await getDisputeById(dispute.id)); } catch { /* Keep current detail when offline. */ }
    } finally { setBusy(false); }
  }

  return <section className="space-y-4 rounded-lg border border-sky-200 bg-surface-card p-5" aria-label="Hồ sơ phạt nguội">
    <div className="flex flex-wrap justify-between gap-2"><h3 className="font-bold text-sky-900">Hồ sơ phạt nguội</h3>
      <span className="rounded-full bg-sky-50 px-3 py-1 text-sm">{trafficFineStatusLabels[fine.status] ?? fine.status}{fine.isOverdue ? " · Quá hạn" : ""}</span></div>
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      <div><dt className="text-text-muted">Số thông báo / biên bản</dt><dd>{fine.noticeNumber}</dd></div>
      <div><dt className="text-text-muted">Đơn vị thông báo</dt><dd>{fine.issuingAuthority}</dd></div>
      <div><dt className="text-text-muted">Biển số xe</dt><dd>{fine.licensePlate}</dd></div>
      <div><dt className="text-text-muted">Số tiền phạt</dt><dd className="font-semibold">{money(fine.amount)}</dd></div>
      <div><dt className="text-text-muted">Thời điểm vi phạm</dt><dd>{date(fine.violationAt)}</dd></div>
      <div><dt className="text-text-muted">Hạn xử lý theo thông báo</dt><dd>{date(fine.dueAt)}</dd></div>
      <div className="sm:col-span-2"><dt className="text-text-muted">Khoảng thuê đối chiếu</dt><dd>{date(fine.rentalStartAt)} → {date(fine.rentalEndAt)}</dd>
        <dd className="mt-1 text-text-muted">{fine.hasConfirmedRentalTimes ? "Dựa trên nhận xe và giờ trả thực tế." : "Có sử dụng giờ dự kiến/biên bản; nhân viên cần đối chiếu bằng chứng bàn giao."} {fine.matchesRentalPeriod ? "Thời điểm vi phạm nằm trong khoảng đối chiếu." : "Thời điểm vi phạm nằm ngoài khoảng đối chiếu."}</dd></div>
    </dl>
    <p className="rounded-md bg-surface-base p-3 text-sm">{fine.paymentMode === "ReimburseOwner"
      ? "Khách hoàn trả đúng khoản chủ xe đã nộp phạt. Chủ xe xác nhận đã nhận đủ tiền, sau đó nhân viên kiểm tra chứng từ."
      : "Khách tự nộp phạt cho cơ quan xử lý và gửi biên lai để nhân viên kiểm tra."} MoveVN theo dõi chứng từ; không tự trừ ví hoặc cọc booking.</p>
    {fine.ownerPaidAt && <div className="space-y-2 text-sm"><p>Chủ xe đã nộp phạt ngày {date(fine.ownerPaidAt)}</p><Images urls={fine.ownerPaymentEvidenceUrls} /></div>}
    {fine.verificationNote && <p className="whitespace-pre-line text-sm">Kết quả đối chiếu: {fine.verificationNote} ({date(fine.verifiedAt)})</p>}
    {fine.customerRespondedAt && <p className="whitespace-pre-line text-sm">Phản hồi khách: {fine.customerResponse || "Đồng ý trách nhiệm"} ({date(fine.customerRespondedAt)})</p>}
    {fine.rejectionReason && <p className="rounded-md bg-amber-50 p-3 text-sm">Lý do từ chối hồ sơ: {fine.rejectionReason}. Việc từ chối hồ sơ trên MoveVN không hủy thông báo phạt của cơ quan xử lý.</p>}
    {fine.paymentProofs.length > 0 && <div className="space-y-3"><h4 className="font-semibold">Lịch sử chứng từ thanh toán</h4>{fine.paymentProofs.map(p => <div key={p.id} className="space-y-2 rounded-lg border p-3 text-sm">
      <p className="font-semibold">{money(p.amount)} · {p.transactionReference} · {p.status === "Approved" ? "Đã xác minh" : p.status === "Rejected" ? "Chứng từ bị từ chối" : "Chờ xác minh"}</p>
      <p>Ngày thanh toán: {date(p.paidAt)}</p><Images urls={p.evidenceUrls} />{p.note && <p>{p.note}</p>}
      {p.ownerReceiptConfirmedAt && <p>Chủ xe xác nhận đã nhận tiền: {date(p.ownerReceiptConfirmedAt)}</p>}
      {p.reviewNote && <p>Kết quả kiểm tra: {p.reviewNote} ({date(p.reviewedAt)})</p>}
    </div>)}</div>}
    {(handler || (customer && ["AwaitingCustomerResponse", "AwaitingPayment"].includes(fine.status))) && <label className="block text-sm">Ghi chú / kết quả kiểm tra<textarea value={note} onChange={e => setNote(e.target.value)} maxLength={2000} className={input} rows={3} /></label>}
    {handler && ["Submitted", "ResponsibilityDisputed"].includes(fine.status) && <Button isLoading={busy} disabled={note.trim().length < 10 || !fine.matchesRentalPeriod} onClick={() => void act("verify")}>Xác minh hồ sơ, yêu cầu khách phản hồi</Button>}
    {customer && fine.status === "AwaitingCustomerResponse" && <div className="space-y-2"><p className="text-sm">Đồng ý trách nhiệm chưa đồng nghĩa đã thanh toán.</p><div className="flex flex-wrap gap-2">
      <Button isLoading={busy} onClick={() => void act("respond", { expectedVersion: fine.version, acceptResponsibility: true })}>Đồng ý trách nhiệm</Button>
      <Button variant="secondary" isLoading={busy} disabled={!note.trim()} onClick={() => void act("respond", { expectedVersion: fine.version, acceptResponsibility: false })}>Phản đối trách nhiệm</Button></div></div>}
    {customer && fine.status === "AwaitingPayment" && <div className="space-y-3 rounded-md bg-surface-base p-4">
      <h4 className="font-semibold">Gửi chứng từ {fine.paymentMode === "ReimburseOwner" ? "hoàn trả chủ xe" : "nộp phạt"}</h4><p className="text-sm">Số tiền cần chứng minh: {money(fine.amount)}</p>
      <label className="block text-sm">Thời điểm thanh toán (giờ Việt Nam)<input type="datetime-local" value={paidAt} onChange={e => setPaidAt(e.target.value)} className={input} /></label>
      <label className="block text-sm">Mã biên lai / giao dịch<input value={reference} maxLength={150} onChange={e => setReference(e.target.value)} className={input} /></label>
      <label className="block text-sm">Ảnh chứng từ thanh toán (1–6 ảnh, tối đa 5 MB/ảnh)<input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e => setFiles(Array.from(e.target.files ?? []))} className={input} /></label>
      <Button isLoading={busy} disabled={!validProofFiles(files) || !paidAt || !reference.trim()} onClick={() => void act("payment-proof")}>Gửi chứng từ để xác minh</Button>
    </div>}
    {owner && fine.paymentMode === "ReimburseOwner" && pending && !pending.ownerReceiptConfirmedAt && <Button isLoading={busy} onClick={() => void act("confirm-owner-receipt")}>Tôi xác nhận đã nhận đủ {money(fine.amount)}</Button>}
    {handler && pending && <div className="space-y-2"><p className="text-sm">Kiểm tra biên lai, người nhận, số tiền và mã giao dịch. Chỉ xác nhận sau khi đối chiếu chứng từ.</p><div className="flex flex-wrap gap-2">
      <Button isLoading={busy} disabled={!note.trim() || (fine.paymentMode === "ReimburseOwner" && !pending.ownerReceiptConfirmedAt)} onClick={() => void act("review-payment", { expectedVersion: fine.version, proofId: pending.id, accept: true })}>Duyệt chứng từ và hoàn tất hồ sơ</Button>
      <Button variant="secondary" isLoading={busy} disabled={!note.trim()} onClick={() => void act("review-payment", { expectedVersion: fine.version, proofId: pending.id, accept: false })}>Từ chối chứng từ, yêu cầu gửi lại</Button></div></div>}
    {handler && fine.status !== "PaymentProofSubmitted" && <Button variant="secondary" isLoading={busy} disabled={!note.trim()} onClick={() => void act("reject")}>Từ chối hồ sơ (cần lý do)</Button>}
    {handler && <div className="space-y-3 border-t pt-4">
      <label className="block text-sm">Bên cần bổ sung bằng chứng<select value={evidenceTarget} onChange={e => setEvidenceTarget(e.target.value as EvidenceRequestedFrom)} className={input}>
        <option value="Both">Cả hai bên</option><option value="Customer">Khách thuê</option><option value="Owner">Chủ xe</option></select></label>
      <div className="flex flex-wrap gap-2"><Button variant="secondary" isLoading={busy} disabled={!note.trim()} onClick={() => void act("evidence-request")}>Yêu cầu bổ sung bằng chứng</Button>
        {role === "Staff" && <Button variant="secondary" isLoading={busy} disabled={!note.trim()} onClick={() => void act("escalate")}>Chuyển hồ sơ phạt nguội cho quản trị</Button>}</div>
    </div>}
  </section>;
}
