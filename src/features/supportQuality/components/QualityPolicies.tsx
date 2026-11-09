import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { ExplorerState, explorerControl as control } from "@/features/reporting/components/ExplorerCommon";
import { supportTicketPriorityLabels } from "@/features/supportTickets/supportTicketConstants";
import { getApiErrorMessage } from "@/services/apiClient";
import { getSlaPolicies, saveSlaPolicy } from "../api";
import { useQualityLoad } from "../useQualityLoad";
import type { SlaPolicy } from "../types";
import { qualityTimestamp } from "../format";

function PolicyForm({ value, onSaved }: { value: SlaPolicy; onSaved: () => void }) {
  const { t } = useTranslation("support");
  const [policy, setPolicy] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  useEffect(() => { setPolicy(value); setSuccess(false); setError(null); }, [value]);
  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(null); setSuccess(false);
    try { const result = await saveSlaPolicy(policy); setPolicy(result); setSuccess(true); }
    catch (err) { setError(getApiErrorMessage(err, t("quality.saveError"))); }
    finally { setBusy(false); }
  }
  return <form onSubmit={save} aria-label={t("quality.formAria", { priority: supportTicketPriorityLabels[policy.priority] })} className="ops-card rounded-md border border-ui-border bg-surface-card p-5">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h3 className="text-base font-semibold text-text-primary">{supportTicketPriorityLabels[policy.priority]}</h3><label className="flex items-center gap-2 text-sm text-text-secondary"><input type="checkbox" checked={policy.enabled} disabled={busy} onChange={event => setPolicy(x => ({ ...x, enabled: event.target.checked }))} className="h-4 w-4 accent-purple-600" />{t("quality.acceptNew")}</label></div>
    <div className="grid gap-3 sm:grid-cols-3">{[{ field: "responseMinutes" as const, label: t("quality.responseMinutes"), max: 43200 }, { field: "resolutionMinutes" as const, label: t("quality.resolutionMinutes"), max: 43200 }, { field: "warningMinutes" as const, label: t("quality.warningMinutes"), max: policy.responseMinutes }].map(item => <label key={item.field} className="text-xs font-medium text-text-secondary">{item.label}<input required type="number" min={item.field === "resolutionMinutes" ? policy.responseMinutes : 1} max={item.max} step={1} disabled={busy} className={`${control} mt-1`} value={Number.isNaN(policy[item.field]) ? "" : policy[item.field]} onChange={event => { setPolicy(x => ({ ...x, [item.field]: event.target.valueAsNumber })); setSuccess(false); }} /></label>)}</div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-text-secondary">{t("quality.updatedAt", { time: qualityTimestamp(policy.updatedAt) })}</p><Button type="submit" size="sm" disabled={busy} isLoading={busy}>{t("quality.save")}</Button></div>
    {success && <p role="status" className="mt-3 text-sm text-emerald-600">{t("quality.savedNote")}</p>}
    {error && <div role="alert" className="mt-3 text-sm text-rose-600">{error} <button type="button" onClick={onSaved} className="underline">{t("quality.reloadConfig")}</button></div>}
  </form>;
}
export default function QualityPolicies() {
  const { t } = useTranslation("support");
  const loader = useCallback((signal: AbortSignal) => getSlaPolicies(signal), []);
  const { data, loading, error, reload } = useQualityLoad(loader);
  return <SectionPanel title={t("quality.policiesTitle")} description={t("quality.policiesDescription")}>
    <div className="mb-5 rounded-md border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">{t("quality.policiesNotice")}</div>
    <ExplorerState loading={loading} error={error} retry={reload} />
    {!loading && !error && data && <div className="grid gap-4 xl:grid-cols-2">{data.map(policy => <PolicyForm key={policy.priority} value={policy} onSaved={reload} />)}</div>}
  </SectionPanel>;
}
