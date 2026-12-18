import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { getApiErrorMessage } from "@/services/apiClient";
import { ExplorerState, explorerControl } from "@/features/reporting/components/ExplorerCommon";
import { getTicketQuality, submitTicketFeedback } from "../api";
import type { SlaCycle, TicketQuality } from "../types";
import { QualityBadge } from "./QualityCommon";
import { qualityDuration, qualityTimestamp } from "../format";

function Cycle({ cycle, compact }: { cycle: SlaCycle; compact: boolean }) {
  const { t } = useTranslation("support");
  return <div className={compact ? "grid gap-2 sm:grid-cols-2 xl:grid-cols-1" : "grid gap-3 sm:grid-cols-2"}>
    {[{ label: t("ticketQuality.metricFirstResponse"), due: cycle.responseDueAt, done: cycle.firstResponseAt, duration: cycle.responseMinutes, state: cycle.responseState },
      { label: t("ticketQuality.metricResolution"), due: cycle.resolutionDueAt, done: cycle.resolvedAt, duration: cycle.resolutionMinutes, state: cycle.resolutionState }].map(metric => <div key={metric.label} className={`rounded-md border border-ui-border bg-surface-subtle ${compact ? "p-2.5" : "p-4"}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-text-primary">{metric.label}</p><QualityBadge state={metric.state} /></div>
      <dl className="space-y-2 text-xs"><div><dt className="text-text-secondary">{t("ticketQuality.deadline")}</dt><dd className="mt-1 font-medium text-text-primary">{qualityTimestamp(metric.due)}</dd></div>
        <div><dt className="text-text-secondary">{t("ticketQuality.actualTime")}</dt><dd className="mt-1 text-text-primary">{qualityTimestamp(metric.done)}{metric.done && ` · ${qualityDuration(metric.duration)}`}</dd></div></dl>
    </div>)}
  </div>;
}
export default function TicketQualityPanel({ ticketId, revision, customer = false }: { ticketId: number; revision: string; customer?: boolean }) {
  const { t } = useTranslation("support");
  const [data, setData] = useState<TicketQuality | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(null);
    void getTicketQuality(ticketId, controller.signal).then(value => { if (!controller.signal.aborted) setData(value); })
      .catch(err => { if (!controller.signal.aborted) setError(getApiErrorMessage(err, t("ticketQuality.loadFailed"))); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [ticketId, revision, refresh, t]);
  useEffect(() => { setRating(0); setComment(""); setSaved(false); setFeedbackError(null); }, [ticketId, revision]);
  useEffect(() => { const timer = window.setInterval(() => setRefresh(x => x + 1), 30000); return () => window.clearInterval(timer); }, []);
  async function rate(event: React.FormEvent) {
    event.preventDefault(); setSending(true); setFeedbackError(null);
    try { await submitTicketFeedback(ticketId, rating, comment.trim()); setSaved(true); setRefresh(x => x + 1); }
    catch (err) { setFeedbackError(getApiErrorMessage(err, t("ticketQuality.submitFailed"))); }
    finally { setSending(false); }
  }
  const current = data?.cycles[0];
  return <SectionPanel title={t("ticketQuality.title")} description={customer ? undefined : t("ticketQuality.description")}>
    <ExplorerState loading={loading && !data} error={error} retry={() => setRefresh(x => x + 1)} />
    {!error && data && <div className="space-y-4">
      {current ? <><p className="text-xs text-text-secondary">{t("ticketQuality.cycleStarted", { number: current.number, time: qualityTimestamp(current.startedAt) })}</p><Cycle cycle={current} compact={customer} />
        {data.cycles.length > 1 && <details className="rounded-md border border-ui-border p-3"><summary className="cursor-pointer text-sm font-semibold text-text-primary">{t("ticketQuality.previousCycles", { count: data.cycles.length - 1 })}</summary><div className="mt-4 space-y-4">{data.cycles.slice(1).map(cycle => <div key={cycle.id}><p className="mb-2 text-xs text-text-secondary">{t("ticketQuality.cyclePrefix", { number: cycle.number })}{qualityTimestamp(cycle.startedAt)}</p><Cycle cycle={cycle} compact={customer} /></div>)}</div></details>}
      </> : <p className={`rounded-md bg-surface-subtle text-sm text-text-secondary ${customer ? "p-2.5" : "p-4"}`}>{t(customer ? "ticketQuality.noDeadlineSummary" : "ticketQuality.noDeadlineData")}</p>}
      {saved && <p role="status" className="text-sm text-emerald-600">{t("ticketQuality.savedThanks")}</p>}
      {customer && data.canRate && <form onSubmit={rate} className="space-y-2.5 rounded-md border border-brand-200 bg-brand-50/30 p-3 dark:border-brand-800">
        <fieldset disabled={sending}><legend className="mb-1 text-sm font-semibold text-text-primary">{t("ticketQuality.ratingQuestion")}</legend><div role="radiogroup" aria-label={t("ticketQuality.ratingAria")} className="flex flex-wrap gap-1">{[1, 2, 3, 4, 5].map(star => <label key={star} className="relative flex size-9 cursor-pointer items-center justify-center rounded-md focus-within:ring-2 focus-within:ring-brand-500"><input className="absolute inset-0 h-full w-full cursor-pointer opacity-0" type="radio" name={`rating-${ticketId}`} value={star} checked={rating === star} onChange={() => setRating(star)} required aria-label={t("ticketQuality.starAria", { count: star })} /><Star className={`pointer-events-none size-6 ${star <= rating ? "fill-amber-400 text-amber-400" : "text-text-muted"}`} /></label>)}</div></fieldset>
        <label className="block text-sm text-text-secondary">{t("ticketQuality.commentLabel")}<textarea disabled={sending} value={comment} onChange={event => setComment(event.target.value)} maxLength={1000} rows={3} className={`${explorerControl} mt-2`} placeholder={t("ticketQuality.commentPlaceholder")} /></label>
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-text-secondary">{t("ticketQuality.rateOnce")}</p><Button type="submit" disabled={!rating || sending} isLoading={sending}>{t("ticketQuality.submitRating")}</Button></div>
        {feedbackError && <p role="alert" className="text-sm text-rose-600">{feedbackError}</p>}
      </form>}
      {data.feedback.length > 0 && <div className="space-y-3"><h3 className="text-sm font-semibold text-text-primary">{t("ticketQuality.feedbackTitle")}</h3>{data.feedback.map(item => <div key={item.id} className="rounded-md border border-ui-border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="flex items-center gap-1 text-sm font-semibold text-amber-600"><Star className="h-4 w-4 fill-current" />{item.rating}/5</p><p className="text-xs text-text-secondary">{item.cycleNumber ? t("ticketQuality.cyclePrefix", { number: item.cycleNumber }) : ""}{qualityTimestamp(item.createdAt)}</p></div>{item.comment && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-text-primary">{item.comment}</p>}</div>)}</div>}
    </div>}
  </SectionPanel>;
}
