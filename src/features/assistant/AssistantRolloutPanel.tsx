import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { apiClient } from "@/services/apiClient";

type Rollout = { enabled: boolean; rolloutPercent: number; killSwitch: boolean };
type Metrics = { windowMinutes: number; accepted: number; completed: number; failed: number; queued: number; projecting: number; p95NormalMs: number | null; p95ComplexMs: number | null; p95SmallTalkMs: number | null; admissionRejected: number };
type Readiness = { offlineValidated: boolean; canIncrease: boolean; reason: string; requiredPerClass: number; normalSamples: number; complexSamples: number; conversations: number; admissionRejectionRate?: number | null; tokenRatio?: number | null };
function rollout(value: unknown): value is Rollout {
  const row = value as Rollout | null;
  return !!row && typeof row.enabled === "boolean" && typeof row.killSwitch === "boolean" && Number.isInteger(row.rolloutPercent) && row.rolloutPercent >= 0 && row.rolloutPercent <= 100;
}
export default function AssistantRolloutPanel() {
  const { t } = useTranslation("admin");
  const [config, setConfig] = useState<Rollout | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const load = useCallback(async (signal?: AbortSignal) => {
    const results = await Promise.allSettled([
      apiClient.get<{ data: Rollout }>("/api/assistant/admin/rollout", { signal }),
      apiClient.get<{ data: Metrics }>("/api/assistant/admin/metrics", { params: { windowMinutes: 60 }, signal }),
      apiClient.get<{ data: Readiness }>("/api/assistant/admin/promotion-readiness", { signal }),
    ]);
    if (signal?.aborted) return;
    const configuration = results[0];
    if (configuration.status === "fulfilled" && rollout(configuration.value.data.data)) setConfig(configuration.value.data.data);
    else setMessage(t("aiSystem.rollout.loadFailed"));
    const statistics = results[1];
    if (statistics.status === "fulfilled" && typeof statistics.value.data.data?.accepted === "number") setMetrics(statistics.value.data.data);
    const gate = results[2];
    if (gate.status === "fulfilled" && typeof gate.value.data.data?.offlineValidated === "boolean") setReadiness(gate.value.data.data);
  }, [t]);
  useEffect(() => { const abort = new AbortController(); void load(abort.signal); return () => abort.abort(); }, [load]);
  async function save() {
    if (!config || !rollout(config) || busy) return;
    setBusy(true); setMessage("");
    try {
      const result = await apiClient.put<{ data: Rollout }>("/api/assistant/admin/rollout", config);
      if (!rollout(result.data.data)) throw new Error("Invalid rollout response");
      setConfig(result.data.data); setMessage(t("aiSystem.rollout.saved")); void load();
    } catch { setMessage(t("aiSystem.rollout.saveFailed")); }
    finally { setBusy(false); }
  }
  const latency = (value: number | null | undefined) => typeof value === "number" && Number.isFinite(value) ? `${(value / 1000).toFixed(1)}s` : t("aiSystem.rollout.noLatencyData");
  const gateReasonKeys: Record<string, string> = {
    offline_gate: "aiSystem.rollout.gate.offlineGate",
    stage_too_young: "aiSystem.rollout.gate.stageTooYoung",
    insufficient_samples: "aiSystem.rollout.gate.insufficientSamples",
    latency_target: "aiSystem.rollout.gate.latencyTarget",
    failure_rate: "aiSystem.rollout.gate.failureRate",
    token_samples_missing: "aiSystem.rollout.gate.tokenSamplesMissing",
    token_budget: "aiSystem.rollout.gate.tokenBudget",
    admission_rejections: "aiSystem.rollout.gate.admissionRejections",
    ready: "aiSystem.rollout.gate.ready",
  };
  return <section aria-label={t("aiSystem.rollout.sectionAria")} className="rounded-md border border-ui-border bg-surface-card p-4 space-y-4">
    <div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">{t("aiSystem.rollout.title")}</h2><p className="text-xs text-text-muted">{t("aiSystem.rollout.description")}</p></div><button type="button" disabled={busy} onClick={() => { setMessage(""); void load(); }} className="text-sm font-semibold text-emerald-700">{t("aiSystem.rollout.reload")}</button></div>
    {config && <div className="flex flex-wrap items-center gap-4 text-sm">
      <label className="flex items-center gap-2"><input type="checkbox" checked={config.enabled} disabled={busy} onChange={event => setConfig({ ...config, enabled: event.target.checked })} />{t("aiSystem.rollout.enable")}</label>
      <label className="flex items-center gap-2">{t("aiSystem.rollout.percent")}<input aria-label={t("aiSystem.rollout.percent")} type="number" min={0} max={100} step={1} value={config.rolloutPercent} disabled={busy} onChange={event => setConfig({ ...config, rolloutPercent: event.target.valueAsNumber })} className="w-20 rounded border border-ui-border bg-surface-base p-2" /></label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={config.killSwitch} disabled={busy} onChange={event => setConfig({ ...config, killSwitch: event.target.checked })} />{t("aiSystem.rollout.killSwitch")}</label>
      <button type="button" onClick={() => void save()} disabled={busy || !rollout(config)} className="rounded bg-emerald-700 px-3 py-2 text-white disabled:opacity-40">{busy ? t("aiSystem.rollout.saving") : t("aiSystem.rollout.save")}</button>
    </div>}
    {readiness && <p className="text-xs text-text-muted">{t(gateReasonKeys[readiness.reason] ?? "aiSystem.rollout.gateChecking")} {t("aiSystem.rollout.samples", { normal: readiness.normalSamples, required: readiness.requiredPerClass, complex: readiness.complexSamples, conversations: readiness.conversations })}</p>}
    {metrics ? <><p className="text-xs text-text-muted">{t("aiSystem.rollout.window", { minutes: metrics.windowMinutes, accepted: metrics.accepted, completed: metrics.completed, failed: metrics.failed, queued: metrics.queued, projecting: metrics.projecting, rejected: metrics.admissionRejected })}</p><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th>{t("aiSystem.rollout.metricsHeader")}</th><th>{t("aiSystem.rollout.actual")}</th><th>{t("aiSystem.rollout.target")}</th></tr></thead><tbody><tr><td>{t("aiSystem.rollout.normal")}</td><td>{latency(metrics.p95NormalMs)}</td><td>≤15s</td></tr><tr><td>{t("aiSystem.rollout.complex")}</td><td>{latency(metrics.p95ComplexMs)}</td><td>≤30s</td></tr><tr><td>{t("aiSystem.rollout.smallTalk")}</td><td>{latency(metrics.p95SmallTalkMs)}</td><td>≤15s</td></tr></tbody></table></div><p className="text-xs text-text-muted">{t("aiSystem.rollout.smallSamples")}</p></> : <p className="text-xs text-text-muted">{t("aiSystem.rollout.noMetrics")}</p>}
    {message && <p role="status" className="text-sm text-text-secondary">{message}</p>}
  </section>;
}
