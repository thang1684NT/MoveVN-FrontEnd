import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, CheckCheck, CircleCheck, Clock3, ExternalLink, FileText, History, LockKeyhole, MessageSquareText, RefreshCw, ShieldCheck, UserRound } from "lucide-react";
import Button from "@/components/common/Button";
import Modal from "./ViolationDialog";
import { EvidencePreview, LoadingCards, Notice, ReviewProgress, SectionTitle, StatusBadge, TargetIcon } from "./ViolationUI";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import ViolationSnapshot from "./ViolationSnapshot";
import { actionLabels, changeViolation, fieldClass, getViolation, panelClass, reasons, safeEvidence, targetLabels, violationError, type ViolationDetail, type ViolationReason } from "./violationService";

export default function ViolationDetailPage({ staff = false }: { staff?: boolean }) {
  const { id = "" } = useParams(); const userId = useAuthStore(s => s.user?.userId);
  return <Detail key={`${id}:${userId}`} id={id} staff={staff} />;
}
function Detail({ id, staff }: { id: string; staff: boolean }) {
  const location = useLocation(); const user = useAuthStore(s => s.user);
  const [data, setData] = useState<ViolationDetail | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const [options, setOptions] = useState<ViolationReason[]>([]); const [reload, setReload] = useState(0);
  const [action, setAction] = useState(""); const [note, setNote] = useState(""); const [resolution, setResolution] = useState("");
  const [busy, setBusy] = useState(false); const [confirmed, setConfirmed] = useState(false); const [actionError, setActionError] = useState("");
  const prefix = location.pathname.startsWith("/staff") || (location.pathname.startsWith("/moderation") && !user?.roles.includes("Admin")) ? "/staff" : "/admin";
  const back = staff ? `${prefix}/violations` : "/my-violations";
  useEffect(() => {
    const c = new AbortController(); setLoading(true); setError("");
    getViolation(id, c.signal).then(setData).catch(e => { if (!c.signal.aborted) setError(violationError(e)); })
      .finally(() => { if (!c.signal.aborted) setLoading(false); });
    return () => c.abort();
  }, [id, reload]);
  useEffect(() => { const c = new AbortController(); reasons(c.signal).then(setOptions).catch(() => {}); return () => c.abort(); }, []);
  const closing = ["Reject", "ConfirmViolation", "HideVehicle", "WarnUser", "SuspendAccount", "LiftVehicleRestriction"].includes(action);
  function choose(value: string) { setAction(value); setActionError(""); setNote(""); setResolution(""); setConfirmed(false); }
  async function submit(e: FormEvent) {
    e.preventDefault(); if (!data || busy) return; setBusy(true); setActionError("");
    try { setData(await changeViolation(id, { version: data.version, action, note: note.trim(), resolution: resolution.trim() })); setAction(""); }
    catch (e) { setActionError(violationError(e)); } finally { setBusy(false); }
  }
  const decisions = ["Reject", "ConfirmViolation", "HideVehicle", "WarnUser", "SuspendAccount"];
  return <div className="min-w-0 space-y-5 text-text-primary dark:text-text-primary">
    <div className="flex flex-wrap items-center justify-between gap-3"><Link to={back} className="inline-flex items-center gap-2 text-sm font-medium text-text-muted transition hover:text-brand-600 dark:text-text-secondary dark:hover:text-brand-300"><ArrowLeft size={16} /> Danh sách báo cáo</Link><Button variant="secondary" className="!rounded-xl" disabled={loading || busy} onClick={() => { setAction(""); setReload(x => x + 1); }}><RefreshCw size={15} /> Tải lại hồ sơ</Button></div>
    {loading ? <LoadingCards /> : error ? <p role="alert" className={panelClass + " text-rose-600 dark:text-rose-300"}>{error}</p> : data && <>
      <header className={panelClass + " relative overflow-hidden"}>
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-600 via-violet-400 to-fuchsia-300" />
        <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex min-w-0 items-center gap-4"><TargetIcon type={data.targetType} /><div className="min-w-0"><p className="text-caption font-medium uppercase tracking-wider text-text-muted dark:text-text-muted">Hồ sơ {targetLabels[data.targetType]} · #{data.id.slice(0, 8)}</p><h1 className="mt-1 break-words text-xl font-bold sm:text-2xl">{data.targetLabel}</h1></div></div><StatusBadge status={data.status} /></div>
        <div className="my-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-text-muted dark:text-text-muted"><span className="inline-flex items-center gap-1.5"><Clock3 size={13} />Gửi lúc {new Date(data.createdAt).toLocaleString("vi-VN")}</span><span>Cập nhật {new Date(data.updatedAt).toLocaleString("vi-VN")}</span></div>
        <ReviewProgress status={data.status} />
      </header>
      {data.targetType === "Booking" && <Notice>Xử lý báo cáo chỉ kết luận hành vi. Booking, hợp đồng, tiền cọc và hoàn tiền được giữ nguyên. Yêu cầu tài chính cần xử lý tại <Link className="font-semibold underline" to={staff ? prefix + "/disputes" : user?.roles.includes("Owner") ? "/owner/disputes" : "/customer/disputes"}>Tranh chấp</Link>.</Notice>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]"><div className="min-w-0 space-y-5">
        <section className={panelClass}><SectionTitle icon={FileText}>Nội dung phản ánh</SectionTitle><div className="mt-5 inline-flex max-w-full items-center gap-2 rounded-lg bg-surface-subtle px-3 py-2 text-xs font-medium text-text-secondary dark:bg-surface-elevated dark:text-text-secondary"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" /><span>{options.find(x => x.code === data.reason)?.label ?? data.reason}</span></div><p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-text-secondary dark:text-text-secondary">{data.description}</p>
          <div className="mt-6 border-t border-ui-border pt-5 dark:border-ui-border"><h3 className="text-sm font-semibold">Bằng chứng <span className="ml-1 text-text-muted">({data.evidenceUrls.length})</span></h3>{data.evidenceUrls.length === 0 && <p className="mt-3 rounded-xl border border-dashed border-ui-border p-4 text-sm leading-6 text-text-muted dark:border-ui-border dark:text-text-muted">Người gửi chưa đính kèm bằng chứng. Cần xác minh thêm trước khi áp dụng biện pháp.</p>}
          <div className="mt-3 grid gap-3 sm:grid-cols-2">{data.evidenceUrls.filter(safeEvidence).map((url, i) => <EvidencePreview key={url} url={url} index={i} />)}</div></div>
          {staff && data.targetSnapshot && <details className="mt-5 rounded-xl border border-ui-border bg-surface-base/70 p-4 dark:border-ui-border dark:bg-surface-card/[0.02]"><summary className="cursor-pointer text-sm font-medium marker:text-brand-500">Thông tin đối tượng tại thời điểm báo cáo</summary><ViolationSnapshot json={data.targetSnapshot} /></details>}
        </section>
        {data.resolution && <section className={panelClass + " !border-brand-200 dark:!border-brand-500/25"}><SectionTitle icon={CircleCheck}>Kết luận xử lý</SectionTitle><p className="mt-4 text-sm font-semibold text-brand-700 dark:text-brand-300">{data.decision && actionLabels[data.decision]}</p><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-text-secondary dark:text-text-secondary">{data.resolution}</p>{data.closedAt && <p className="mt-4 text-xs text-text-muted dark:text-text-muted">Kết luận lúc {new Date(data.closedAt).toLocaleString("vi-VN")}</p>}</section>}
        <section className={panelClass}><SectionTitle icon={History}>Lịch sử xử lý</SectionTitle><ol className="mt-6">{data.history.map((item, i) => <li key={item.id} className="relative ml-3 border-l border-ui-border pb-6 pl-7 last:border-transparent last:pb-0 dark:border-ui-border"><span className={"absolute -left-3 flex h-6 w-6 items-center justify-center rounded-full ring-4 ring-white dark:ring-surface-elevated " + (i === data.history.length - 1 ? "bg-brand-100 text-brand-600 dark:bg-brand-500/20 dark:text-brand-300" : "bg-surface-subtle text-text-muted dark:bg-surface-base")} aria-hidden="true">{item.internal ? <LockKeyhole size={12} /> : <CheckCheck size={12} />}</span><div className="flex flex-wrap items-center gap-2 text-sm font-semibold">{actionLabels[item.action] ?? item.action}{item.internal && <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-caption text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"><LockKeyhole size={10} /> Nội bộ</span>}</div><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-text-secondary dark:text-text-secondary">{item.note}</p><p className="mt-2 text-xs text-text-muted dark:text-text-muted">{item.actorName} · {new Date(item.createdAt).toLocaleString("vi-VN")}</p></li>)}</ol></section>
      </div><aside className="min-w-0 space-y-5 xl:sticky xl:top-24">
        {staff && <section className={panelClass}><SectionTitle icon={UserRound}>Thông tin hồ sơ</SectionTitle><dl className="mt-5 space-y-4 text-sm"><div><dt className="mb-1 text-xs text-text-muted dark:text-text-muted">Người báo cáo</dt><dd className="break-words font-medium">{data.reporterName ?? "#" + data.reporterId}</dd></div><div><dt className="mb-1 text-xs text-text-muted dark:text-text-muted">Người phụ trách</dt><dd className="break-words font-medium">{data.assigneeName ?? "Chưa tiếp nhận"}</dd></div></dl><Link className="mt-5 flex items-center justify-between gap-2 border-t border-ui-border pt-4 text-xs font-semibold text-brand-600 dark:border-ui-border dark:text-brand-300" to={prefix + (data.targetType === "User" ? "/users/" : data.targetType === "Vehicle" ? "/vehicles/" : "/bookings/") + data.targetId}>Xem đối tượng hiện tại <ExternalLink size={14} /></Link></section>}
        <section className={panelClass}><SectionTitle icon={ShieldCheck}>{staff ? "Thao tác xử lý" : "Tiến trình xác minh"}</SectionTitle>
          {!staff && <p className="mt-4 text-sm leading-7 text-text-muted dark:text-text-secondary">Bộ phận kiểm duyệt sẽ xem xét thông tin và thông báo kết quả tại đây. Thông tin nội bộ và danh tính nhân viên không hiển thị cho người gửi.</p>}
          {staff && <><p className="mt-3 text-xs leading-6 text-text-muted dark:text-text-muted">Nhận hồ sơ trước khi xử lý. Mỗi kết luận cần có căn cứ xác minh rõ ràng.</p>
            {data.allowedActions.length === 0 && <p className="mt-4 rounded-xl bg-surface-base p-4 text-sm leading-6 text-text-muted dark:bg-surface-elevated dark:text-text-muted">Không có thao tác khả dụng. Hồ sơ đã đóng, do người khác phụ trách hoặc có xung đột lợi ích.</p>}
            <div className="mt-4 space-y-2">{data.allowedActions.filter(a => !decisions.includes(a)).map(a => <Button key={a} aria-label={actionLabels[a]} className="w-full !justify-between !whitespace-normal !rounded-xl text-left !leading-5" variant={a === "Claim" ? "primary" : "secondary"} onClick={() => choose(a)}>{a === "Note" ? <MessageSquareText size={16} className="shrink-0" /> : <ArrowUpRight size={16} className="shrink-0" />}<span className="flex-1">{actionLabels[a]}</span></Button>)}</div>
            {data.allowedActions.some(a => decisions.includes(a)) && <div className="mt-5 space-y-2 border-t border-ui-border pt-4 dark:border-ui-border"><p className="pb-1 text-caption font-semibold uppercase tracking-wider text-text-muted dark:text-text-muted">Kết luận & biện pháp</p>{data.allowedActions.filter(a => decisions.includes(a)).map(a => <Button key={a} aria-label={actionLabels[a]} className="w-full !justify-start !whitespace-normal !rounded-xl text-left !leading-5" variant={a === "SuspendAccount" ? "danger" : "secondary"} onClick={() => choose(a)}><ShieldCheck size={16} className="shrink-0" />{actionLabels[a]}</Button>)}</div>}
            <p className="mt-5 flex items-start gap-2 text-caption leading-5 text-text-muted dark:text-text-muted"><LockKeyhole size={13} className="mt-1 shrink-0" />Bảo mật thông tin người báo cáo khi trao đổi và đưa ra kết luận.</p>
          </>}
        </section>
      </aside></div>
    </>}
    <Modal isOpen={!!action} title={actionLabels[action] ?? "Xử lý báo cáo"} onClose={() => { if (!busy) setAction(""); }}><form onSubmit={submit} className="space-y-4 text-sm dark:text-text-primary">
      {action === "SuspendAccount" && <Notice danger>Tài khoản sẽ chuyển sang Tạm khóa và các phiên đăng nhập bị thu hồi. Các booking và nghĩa vụ tài chính hiện có vẫn giữ nguyên. Chỉ Admin được thực hiện.</Notice>}
      {action === "HideVehicle" && <Notice>Tin xe sẽ bị ẩn khỏi danh sách công khai và chặn đặt mới. Booking đang tồn tại vẫn tiếp tục theo quy trình của chuyến.</Notice>}
      {action === "Reopen" && <Notice>Mở lại hồ sơ không hoàn tác cảnh báo, khóa tài khoản hoặc ẩn xe đã áp dụng. Nếu cần khôi phục, phải xác minh và dùng trang quản lý đối tượng.</Notice>}
      {action === "LiftVehicleRestriction" && <Notice>Chỉ gỡ biện pháp hạn chế sau khi đã kiểm tra khắc phục. Xe vẫn giữ trạng thái hiện tại; không tự động đăng lại. Lý do sẽ được gửi cho chủ xe.</Notice>}
      {closing && <label className="block">{action === "LiftVehicleRestriction" ? "Lý do gỡ hạn chế gửi chủ xe *" : "Kết luận gửi người báo cáo *"}<textarea required minLength={20} maxLength={2000} rows={5} className={fieldClass} value={resolution} disabled={busy} onChange={e => setResolution(e.target.value)} placeholder="Nêu căn cứ xác minh, kết luận và biện pháp (20–2000 ký tự). Nội dung này có thể được gửi đến đối tượng bị xử lý." /></label>}
      <label className="block">{["Takeover", "Reopen", "Note"].includes(action) ? "Lý do / ghi chú nội bộ *" : "Ghi chú nội bộ (không bắt buộc)"}<textarea required={["Takeover", "Reopen", "Note"].includes(action)} minLength={["Takeover", "Reopen", "Note"].includes(action) ? 10 : undefined} maxLength={4000} rows={3} className={fieldClass} value={note} disabled={busy} onChange={e => setNote(e.target.value)} /></label>
      {closing && <label className="flex items-start gap-3 rounded-xl border border-brand-100 bg-brand-50/50 p-4 text-xs leading-6 dark:border-brand-500/20 dark:bg-brand-500/10"><input type="checkbox" required checked={confirmed} disabled={busy} onChange={e => setConfirmed(e.target.checked)} className="mt-1.5 h-4 w-4 shrink-0 accent-brand-600" /><span>Tôi đã kiểm tra thông tin, xác minh căn cứ và xác nhận quyết định xử lý này.</span></label>}
      {actionError && <div role="alert" className="rounded-lg bg-red-50 p-3 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{actionError}<p className="mt-1">Nếu hồ sơ đã thay đổi, đóng hộp thoại và chọn “Tải lại hồ sơ”.</p></div>}
      <div className="flex justify-end gap-2 border-t border-ui-border pt-4 dark:border-ui-border"><Button type="button" variant="secondary" disabled={busy} onClick={() => setAction("")}>Hủy</Button><Button type="submit" variant={action === "SuspendAccount" ? "danger" : "primary"} isLoading={busy} disabled={closing && !confirmed}>Xác nhận</Button></div>
    </form></Modal>
  </div>;
}
