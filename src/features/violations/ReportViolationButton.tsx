import InspectionCamera from "@/features/booking/components/InspectionCamera";
import { useEffect, useState, type FormEvent } from "react";
import { CircleCheck, Flag, ImagePlus, Send, X } from "lucide-react";
import { Link } from "react-router-dom";
import Button from "@/components/common/Button";
import Modal from "./ViolationDialog";
import { Notice, TargetIcon } from "./ViolationUI";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { createViolation, fieldClass, reasons, targetLabels, uploadEvidence, violationError, type TargetType, type ViolationReason } from "./violationService";

type Props = { targetType: TargetType; targetId: number; targetLabel: string; ownerId?: number };
export default function ReportViolationButton(props: Props) {
  const user = useAuthStore(s => s.user);
  const [open, setOpen] = useState(false);
  if (user?.roles.some(r => r === "Staff" || r === "Admin") || (user && props.ownerId === user.userId)
    || (props.targetType === "User" && props.targetId === user?.userId)) return null;
  if (!user) return <Link className="inline-flex items-center gap-1 text-xs text-text-muted hover:underline" to="/login"><Flag size={14} /> Đăng nhập để báo cáo</Link>;
  return <>
    <Button type="button" variant="ghost" size="sm" className={`!rounded-full border ${props.targetType === "Vehicle" || props.targetType === "User" ? "!border-rose-200 !bg-rose-50 !text-rose-700 hover:!border-rose-300 hover:!bg-rose-100 hover:!text-rose-800 dark:!border-rose-800/70 dark:!bg-rose-950/40 dark:!text-rose-300 dark:hover:!bg-rose-900/50" : "!border-slate-200 text-text-muted dark:!border-ui-border"}`} onClick={() => setOpen(true)}><Flag size={15} /> Báo cáo {targetLabels[props.targetType].toLowerCase()}</Button>
    {open && <ReportForm key={`${user.userId}:${props.targetType}:${props.targetId}`} {...props} close={() => setOpen(false)} />}
  </>;
}
function ReportForm({ targetType, targetId, targetLabel, close }: Props & { close: () => void }) {
  const [options, setOptions] = useState<ViolationReason[]>([]);
  const [reason, setReason] = useState(""); const [description, setDescription] = useState("");
  const [evidenceUrls, setEvidence] = useState<string[]>([]); const [error, setError] = useState("");
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [uploading, setUploading] = useState(false);
  const [created, setCreated] = useState<string | null>(null); const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError("");
    reasons(controller.signal).then(data => setOptions(data.filter(x => x.targetTypes.includes(targetType))))
      .catch(e => { if (!controller.signal.aborted) setError(violationError(e)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [targetType, reload]);
  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy || uploading) return; setError("");
    if (description.trim().length < 20) { setError("Mô tả cần ít nhất 20 ký tự để bộ phận kiểm duyệt xác minh."); return; }
    setBusy(true);
    try { const data = await createViolation({ targetType, targetId, reason, description: description.trim(), evidenceUrls }); setCreated(data.id); }
    catch (e) { setError(violationError(e)); } finally { setBusy(false); }
  }
  async function upload(file?: File) {
    if (!file || uploading || busy) return;
    if (file.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setError("Chọn ảnh JPG, PNG hoặc WebP không quá 5 MB."); return; }
    setUploading(true); setError("");
    try { const url = await uploadEvidence(file); setEvidence(old => [...old, url].slice(0, 5)); }
    catch (e) { setError(violationError(e)); } finally { setUploading(false); }
  }
  return <Modal isOpen title="Gửi báo cáo vi phạm" onClose={() => { if (!busy && !uploading) close(); }}>
    {created ? <div className="flex flex-col items-center py-4 text-center"><span className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300"><CircleCheck size={32} strokeWidth={1.5} /></span><h3 className="text-xl font-bold">Cảm ơn bạn đã phản ánh</h3><p role="status" className="mt-3 max-w-sm text-sm leading-7 text-text-muted dark:text-text-secondary">Đã tiếp nhận báo cáo. Bộ phận kiểm duyệt sẽ xác minh trước khi kết luận.</p><Link className="mt-6 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-700" to={`/my-violations/${created}`}>Theo dõi báo cáo đã gửi</Link><Button variant="ghost" className="mt-2" onClick={close}>Đóng</Button></div>
      : <form onSubmit={submit} className="space-y-4 text-sm dark:text-text-primary">
        <div className="flex items-start gap-3 rounded-xl border border-brand-100 bg-brand-50/40 p-4 dark:border-brand-500/20 dark:bg-brand-500/5"><TargetIcon type={targetType} className="!h-10 !w-10 !rounded-xl" /><div className="min-w-0"><p className="mb-1 text-caption font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-300">{targetLabels[targetType]} được báo cáo</p><strong className="break-words">{targetLabel}</strong><p className="mt-2 text-xs leading-5 text-text-muted dark:text-text-muted">Chỉ gửi thông tin có căn cứ. Báo cáo không đồng nghĩa với đã vi phạm.</p></div></div>
        {targetType === "Booking" && <Notice>Báo cáo này ghi nhận hành vi vi phạm. Nếu yêu cầu hoàn tiền, bồi thường hoặc phản đối biên bản, hãy dùng mục Tranh chấp. Gửi báo cáo không tự hủy booking hoặc thay đổi thanh toán.</Notice>}
        <label className="block">Lý do báo cáo *<select required aria-label="Lý do báo cáo" className={fieldClass} value={reason} onChange={e => setReason(e.target.value)} disabled={loading || busy}>
          <option value="">{loading ? "Đang tải lý do..." : "Chọn lý do"}</option>{options.map(x => <option key={x.code} value={x.code}>{x.label}</option>)}
        </select></label>
        {!loading && options.length === 0 && <Button type="button" variant="secondary" onClick={() => setReload(x => x + 1)}>Tải lại lý do</Button>}
        <label className="block">Mô tả sự việc *<textarea required minLength={20} maxLength={4000} rows={5} className={fieldClass} value={description} disabled={busy} onChange={e => setDescription(e.target.value)} placeholder="Nêu hành vi, thời điểm xảy ra và thông tin giúp xác minh (20–4000 ký tự)." /></label><p className="!mt-1.5 text-right text-caption text-text-muted dark:text-text-muted">{description.length.toLocaleString("vi-VN")} / 4.000 ký tự · Tối thiểu 20 ký tự</p>
        <div><p className="font-medium">Bằng chứng <span className="ml-1 text-xs text-text-muted">({evidenceUrls.length}/5)</span></p><p className="mt-1 text-xs leading-5 text-text-muted dark:text-text-muted">Ảnh JPG, PNG, WebP tối đa 5 MB/ảnh. Tránh tải thông tin nhạy cảm không liên quan.</p>
          <div className="mt-2 flex flex-wrap gap-2">{evidenceUrls.map((url, i) => <div key={url} className="relative"><img src={url} alt={`Bằng chứng ${i + 1}`} className="h-20 w-20 rounded-xl border border-ui-border object-cover dark:border-ui-border" /><button type="button" aria-label={`Xóa bằng chứng ${i + 1}`} disabled={busy || uploading} onClick={() => setEvidence(old => old.filter((_, at) => at !== i))} className="absolute -right-1 -top-1 rounded-full border border-ui-border bg-surface-card p-1 text-text-primary shadow-sm"><X size={14} /></button></div>)}</div>
          {targetType === "Booking" ? <InspectionCamera title="Chụp ảnh bằng chứng" disabled={busy || uploading} remaining={5 - evidenceUrls.length} onCapture={async files => { await upload(files[0]); }} /> : <>          <label className={"mt-3 flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-ui-border-strong bg-surface-base/60 p-4 text-xs font-medium text-brand-600 transition focus-within:ring-2 focus-within:ring-brand-400 dark:border-ui-border dark:bg-surface-card/[0.02] dark:text-brand-300 " + (busy || uploading || evidenceUrls.length >= 5 ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:border-brand-400 hover:bg-brand-50/50 dark:hover:bg-brand-500/5")}><ImagePlus size={23} strokeWidth={1.5} /> {uploading ? "Đang tải ảnh..." : evidenceUrls.length >= 5 ? "Đã đủ 5 ảnh bằng chứng" : "Thêm ảnh bằng chứng"}<input aria-label="Thêm ảnh bằng chứng" type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" disabled={busy || uploading || evidenceUrls.length >= 5} onChange={e => { void upload(e.target.files?.[0]); e.target.value = ""; }} /></label></>}
        </div>
        {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-ui-border pt-4 dark:border-ui-border"><Button type="button" variant="secondary" disabled={busy || uploading} onClick={close}>Hủy</Button><Button type="submit" isLoading={busy} disabled={uploading || loading || !reason}><Send size={15} />Gửi báo cáo</Button></div>
      </form>}
  </Modal>;
}
