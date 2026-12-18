import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Trans, useTranslation } from "react-i18next";
import { ArrowLeft, ArrowUpRight, CheckCheck, CircleCheck, Clock3, ExternalLink, FileText, History, LockKeyhole, MessageSquareText, RefreshCw, ShieldCheck, UserRound } from "lucide-react";
import Button from "@/components/common/Button";
import Modal from "./ViolationDialog";
import { EvidencePreview, LoadingCards, Notice, ReviewProgress, SectionTitle, StatusBadge, TargetIcon } from "./ViolationUI";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import ViolationSnapshot from "./ViolationSnapshot";
import ViolationChatEvidence from "./ViolationChatEvidence";
import { actionLabels, changeViolation, fieldClass, getViolation, panelClass, reasons, safeEvidence, targetLabels, violationError, type ViolationDetail, type ViolationReason } from "./violationService";

export default function ViolationDetailPage({ staff = false }: { staff?: boolean }) {
  const { id = "" } = useParams(); const userId = useAuthStore(s => s.user?.userId);
  return <Detail key={`${id}:${userId}`} id={id} staff={staff} />;
}
function Detail({ id, staff }: { id: string; staff: boolean }) {
  const { t } = useTranslation("violations");
  const actionLabel = (code: string) => (code ? t(`action.${code}`, { defaultValue: actionLabels[code] ?? code }) : "");
  const location = useLocation(); const user = useAuthStore(s => s.user);
  const [data, setData] = useState<ViolationDetail | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const [options, setOptions] = useState<ViolationReason[]>([]); const [reload, setReload] = useState(0);
  const [action, setAction] = useState(""); const [note, setNote] = useState(""); const [resolution, setResolution] = useState("");
  const [busy, setBusy] = useState(false); const [confirmed, setConfirmed] = useState(false); const [actionError, setActionError] = useState("");
  const prefix = location.pathname.startsWith("/staff") || (location.pathname.startsWith("/moderation") && !user?.roles.includes("Admin")) ? "/staff" : "/admin";
  const back = staff ? `${prefix}/violations` : "/my-violations";
  useEffect(() => {
    const c = new AbortController(); setLoading(true); setError("");
    getViolation(id, c.signal).then(setData).catch(e => { if (!c.signal.aborted) setError(violationError(e, t("errors.network"), t("errors.generic"))); })
      .finally(() => { if (!c.signal.aborted) setLoading(false); });
    return () => c.abort();
  }, [id, reload, t]);
  useEffect(() => { const c = new AbortController(); reasons(c.signal).then(setOptions).catch(() => {}); return () => c.abort(); }, []);
  const closing = ["Reject", "ConfirmViolation", "HideVehicle", "WarnUser", "SuspendAccount", "LiftVehicleRestriction", "UpholdVehicleRestriction"].includes(action);
  function choose(value: string) { setAction(value); setActionError(""); setNote(""); setResolution(""); setConfirmed(false); }
  async function submit(e: FormEvent) {
    e.preventDefault(); if (!data || busy) return; setBusy(true); setActionError("");
    try { setData(await changeViolation(id, { version: data.version, action, note: note.trim(), resolution: resolution.trim() })); setAction(""); }
    catch (e) { setActionError(violationError(e, t("errors.network"), t("errors.generic"))); } finally { setBusy(false); }
  }
  const decisions = ["Reject", "ConfirmViolation", "HideVehicle", "WarnUser", "SuspendAccount"];
  return <div className="min-w-0 space-y-5 text-text-primary dark:text-text-primary">
    <div className="flex flex-wrap items-center justify-between gap-3"><Link to={back} className="inline-flex items-center gap-2 text-sm font-medium text-text-muted transition hover:text-brand-600 dark:text-text-secondary dark:hover:text-brand-300"><ArrowLeft size={16} /> {t("detail.backToList")}</Link><Button variant="secondary" className="!rounded-xl" disabled={loading || busy} onClick={() => { setAction(""); setReload(x => x + 1); }}><RefreshCw size={15} /> {t("detail.reload")}</Button></div>
    {loading ? <LoadingCards /> : error ? <p role="alert" className={panelClass + " text-rose-600 dark:text-rose-300"}>{error}</p> : data && <>
      <header className={panelClass + " relative overflow-hidden"}>
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-600 via-violet-400 to-fuchsia-300" />
        <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex min-w-0 items-center gap-4"><TargetIcon type={data.targetType} /><div className="min-w-0"><p className="text-caption font-medium uppercase tracking-wider text-text-muted dark:text-text-muted">{t("detail.metaTitle", { target: t(`target.${data.targetType}`, { defaultValue: targetLabels[data.targetType] }), id: data.id.slice(0, 8) })}</p><h1 className="mt-1 break-words text-xl font-bold sm:text-2xl">{data.targetLabel}</h1></div></div><StatusBadge status={data.status} /></div>
        <div className="my-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-text-muted dark:text-text-muted"><span className="inline-flex items-center gap-1.5"><Clock3 size={13} />{t("detail.submittedAt", { date: new Date(data.createdAt).toLocaleString("vi-VN") })}</span><span>{t("detail.updatedAt", { date: new Date(data.updatedAt).toLocaleString("vi-VN") })}</span></div>
        <ReviewProgress status={data.status} />
      </header>
      {data.targetType === "Booking" && <Notice><Trans i18nKey="detail.bookingNotice" ns="violations" components={{ link: <Link className="font-semibold underline" to={staff ? prefix + "/disputes" : user?.roles.includes("Owner") ? "/owner/disputes" : "/customer/disputes"} /> }} /></Notice>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]"><div className="min-w-0 space-y-5">
        <section className={panelClass}><SectionTitle icon={FileText}>{t("detail.contentTitle")}</SectionTitle><div className="mt-5 inline-flex max-w-full items-center gap-2 rounded-lg bg-surface-subtle px-3 py-2 text-xs font-medium text-text-secondary dark:bg-surface-elevated dark:text-text-secondary"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" /><span>{options.find(x => x.code === data.reason)?.label ?? data.reason}</span></div><p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-text-secondary dark:text-text-secondary">{data.description}</p>
          {(!data.chatEvidence || data.evidenceUrls.length > 0) && <div className="mt-6 border-t border-ui-border pt-5 dark:border-ui-border"><h3 className="text-sm font-semibold">{t("detail.evidenceTitle")} <span className="ml-1 text-text-muted">({data.evidenceUrls.length})</span></h3>{data.evidenceUrls.length === 0 && <p className="mt-3 rounded-xl border border-dashed border-ui-border p-4 text-sm leading-6 text-text-muted dark:border-ui-border dark:text-text-muted">{t("detail.noEvidence")}</p>}
          <div className="mt-3 grid gap-3 sm:grid-cols-2">{data.evidenceUrls.filter(safeEvidence).map((url, i) => <EvidencePreview key={url} url={url} index={i} />)}</div></div>}
          {staff && data.chatEvidence && <ViolationChatEvidence key={data.id} reportId={data.id} evidence={data.chatEvidence} />}
          {staff && data.appeal && <section className="mt-5 space-y-2 rounded-xl border border-ui-border p-4 text-sm">
            <h3 className="font-semibold">{t("appeal.title")} · {t(`appeal.${data.appeal.status}`)}</h3>
            <p className="whitespace-pre-wrap break-words">{data.appeal.reason}</p>
            {data.appeal.resolution && <p className="whitespace-pre-wrap break-words text-text-secondary">{data.appeal.resolution}</p>}
            {data.appeal.evidenceUrls.filter(safeEvidence).map((url, index) => <EvidencePreview key={url} url={url} index={index} />)}
          </section>}
          {staff && data.targetSnapshot && <details className="mt-5 rounded-xl border border-ui-border bg-surface-base/70 p-4 dark:border-ui-border dark:bg-surface-card/[0.02]"><summary className="cursor-pointer text-sm font-medium marker:text-brand-500">{t("detail.snapshotTitle")}</summary><ViolationSnapshot json={data.targetSnapshot} /></details>}
        </section>
        {data.resolution && <section className={panelClass + " !border-brand-200 dark:!border-brand-500/25"}><SectionTitle icon={CircleCheck}>{t("detail.resolutionTitle")}</SectionTitle><p className="mt-4 text-sm font-semibold text-brand-700 dark:text-brand-300">{data.decision && actionLabel(data.decision)}</p><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-text-secondary dark:text-text-secondary">{data.resolution}</p>{data.closedAt && <p className="mt-4 text-xs text-text-muted dark:text-text-muted">{t("detail.closedAt", { date: new Date(data.closedAt).toLocaleString("vi-VN") })}</p>}</section>}
        <section className={panelClass}><SectionTitle icon={History}>{t("detail.historyTitle")}</SectionTitle><ol className="mt-6">{data.history.map((item, i) => <li key={item.id} className="relative ml-3 border-l border-ui-border pb-6 pl-7 last:border-transparent last:pb-0 dark:border-ui-border"><span className={"absolute -left-3 flex h-6 w-6 items-center justify-center rounded-full ring-4 ring-white dark:ring-surface-elevated " + (i === data.history.length - 1 ? "bg-brand-100 text-brand-600 dark:bg-brand-500/20 dark:text-brand-300" : "bg-surface-subtle text-text-muted dark:bg-surface-base")} aria-hidden="true">{item.internal ? <LockKeyhole size={12} /> : <CheckCheck size={12} />}</span><div className="flex flex-wrap items-center gap-2 text-sm font-semibold">{actionLabel(item.action)}{item.internal && <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-caption text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"><LockKeyhole size={10} /> {t("detail.internal")}</span>}</div><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-text-secondary dark:text-text-secondary">{item.note}</p><p className="mt-2 text-xs text-text-muted dark:text-text-muted">{item.actorName} · {new Date(item.createdAt).toLocaleString("vi-VN")}</p></li>)}</ol></section>
      </div><aside className="min-w-0 space-y-5 xl:sticky xl:top-24">
        {staff && <section className={panelClass}><SectionTitle icon={UserRound}>{t("detail.caseInfoTitle")}</SectionTitle><dl className="mt-5 space-y-4 text-sm"><div><dt className="mb-1 text-xs text-text-muted dark:text-text-muted">{t("detail.reporter")}</dt><dd className="break-words font-medium">{data.reporterName ?? "#" + data.reporterId}</dd></div><div><dt className="mb-1 text-xs text-text-muted dark:text-text-muted">{t("detail.assignee")}</dt><dd className="break-words font-medium">{data.assigneeName ?? t("detail.unassignedValue")}</dd></div></dl><Link className="mt-5 flex items-center justify-between gap-2 border-t border-ui-border pt-4 text-xs font-semibold text-brand-600 dark:border-ui-border dark:text-brand-300" to={prefix + (data.targetType === "User" ? "/users/" : data.targetType === "Vehicle" ? "/vehicles/" : "/bookings/") + data.targetId}>{t("detail.viewTarget")} <ExternalLink size={14} /></Link></section>}
        <section className={panelClass}><SectionTitle icon={ShieldCheck}>{staff ? t("detail.actionsTitle") : t("detail.progressTitle")}</SectionTitle>
          {!staff && <p className="mt-4 text-sm leading-7 text-text-muted dark:text-text-secondary">{t("detail.progressNote")}</p>}
          {staff && <><p className="mt-3 text-xs leading-6 text-text-muted dark:text-text-muted">{t("detail.claimHint")}</p>
            {data.allowedActions.length === 0 && <p className="mt-4 rounded-xl bg-surface-base p-4 text-sm leading-6 text-text-muted dark:bg-surface-elevated dark:text-text-muted">{t("detail.noActions")}</p>}
            <div className="mt-4 space-y-2">{data.allowedActions.filter(a => !decisions.includes(a)).map(a => <Button key={a} aria-label={actionLabel(a)} className="w-full !justify-between !whitespace-normal !rounded-xl text-left !leading-5" variant={a === "Claim" ? "primary" : "secondary"} onClick={() => choose(a)}>{a === "Note" ? <MessageSquareText size={16} className="shrink-0" /> : <ArrowUpRight size={16} className="shrink-0" />}<span className="flex-1">{actionLabel(a)}</span></Button>)}</div>
            {data.allowedActions.some(a => decisions.includes(a)) && <div className="mt-5 space-y-2 border-t border-ui-border pt-4 dark:border-ui-border"><p className="pb-1 text-caption font-semibold uppercase tracking-wider text-text-muted dark:text-text-muted">{t("detail.decisionsTitle")}</p>{data.allowedActions.filter(a => decisions.includes(a)).map(a => <Button key={a} aria-label={actionLabel(a)} className="w-full !justify-start !whitespace-normal !rounded-xl text-left !leading-5" variant={a === "SuspendAccount" ? "danger" : "secondary"} onClick={() => choose(a)}><ShieldCheck size={16} className="shrink-0" />{actionLabel(a)}</Button>)}</div>}
            <p className="mt-5 flex items-start gap-2 text-caption leading-5 text-text-muted dark:text-text-muted"><LockKeyhole size={13} className="mt-1 shrink-0" />{t("detail.privacy")}</p>
          </>}
        </section>
      </aside></div>
    </>}
    <Modal isOpen={!!action} title={action ? actionLabel(action) : t("detail.defaultActionTitle")} onClose={() => { if (!busy) setAction(""); }}><form onSubmit={submit} className="space-y-4 text-sm dark:text-text-primary">
      {action === "SuspendAccount" && <Notice danger>{t("detail.noticeSuspend")}</Notice>}
      {action === "HideVehicle" && <Notice>{t("detail.noticeHideVehicle")}</Notice>}
      {action === "Reopen" && <Notice>{t("detail.noticeReopen")}</Notice>}
      {action === "LiftVehicleRestriction" && <Notice>{t("detail.noticeLiftVehicle")}</Notice>}
      {closing && <label className="block">{action === "LiftVehicleRestriction" ? t("detail.resolutionLabelLift") : t("detail.resolutionLabel")}<textarea required minLength={20} maxLength={2000} rows={5} className={fieldClass} value={resolution} disabled={busy} onChange={e => setResolution(e.target.value)} placeholder={t("detail.resolutionPlaceholder")} /></label>}
      <label className="block">{["Takeover", "Reopen", "Note"].includes(action) ? t("detail.noteLabelRequired") : t("detail.noteLabelOptional")}<textarea required={["Takeover", "Reopen", "Note"].includes(action)} minLength={["Takeover", "Reopen", "Note"].includes(action) ? 10 : undefined} maxLength={4000} rows={3} className={fieldClass} value={note} disabled={busy} onChange={e => setNote(e.target.value)} /></label>
      {closing && <label className="flex items-start gap-3 rounded-xl border border-brand-100 bg-brand-50/50 p-4 text-xs leading-6 dark:border-brand-500/20 dark:bg-brand-500/10"><input type="checkbox" required checked={confirmed} disabled={busy} onChange={e => setConfirmed(e.target.checked)} className="mt-1.5 h-4 w-4 shrink-0 accent-brand-600" /><span>{t("detail.confirmCheck")}</span></label>}
      {actionError && <div role="alert" className="rounded-lg bg-red-50 p-3 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{actionError}<p className="mt-1">{t("detail.staleHint")}</p></div>}
      <div className="flex justify-end gap-2 border-t border-ui-border pt-4 dark:border-ui-border"><Button type="button" variant="secondary" disabled={busy} onClick={() => setAction("")}>{t("detail.cancel")}</Button><Button type="submit" variant={action === "SuspendAccount" ? "danger" : "primary"} isLoading={busy} disabled={closing && !confirmed}>{t("detail.confirm")}</Button></div>
    </form></Modal>
  </div>;
}
