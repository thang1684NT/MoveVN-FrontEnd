import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Gauge,
  MessagesSquare,
  Power,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  SlidersHorizontal,
  XCircle,
} from "lucide-react";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { apiClient } from "@/services/apiClient";
import { CapabilityChip, Pill, inputClass } from "@/features/aiSystem/components/AiSystemUi";
import { cn } from "@/utils/cn";

type Rollout = { enabled: boolean; rolloutPercent: number; killSwitch: boolean };
type Metrics = {
  windowMinutes: number;
  accepted: number;
  completed: number;
  failed: number;
  queued: number;
  projecting: number;
  p95NormalMs: number | null;
  p95ComplexMs: number | null;
  p95SmallTalkMs: number | null;
  admissionRejected: number;
};
type Readiness = {
  offlineValidated: boolean;
  canIncrease: boolean;
  reason: string;
  requiredPerClass: number;
  normalSamples: number;
  complexSamples: number;
  conversations: number;
  admissionRejectionRate?: number | null;
  tokenRatio?: number | null;
};
type MessageTone = "success" | "error" | "info";

function rollout(value: unknown): value is Rollout {
  const row = value as Rollout | null;
  return (
    !!row &&
    typeof row.enabled === "boolean" &&
    typeof row.killSwitch === "boolean" &&
    Number.isInteger(row.rolloutPercent) &&
    row.rolloutPercent >= 0 &&
    row.rolloutPercent <= 100
  );
}

function MetricBar({
  label,
  valueMs,
  targetSeconds,
}: {
  label: string;
  valueMs: number | null | undefined;
  targetSeconds: number;
}) {
  const { t } = useTranslation("admin");
  const actual = typeof valueMs === "number" && Number.isFinite(valueMs) ? valueMs : null;
  const targetMs = targetSeconds * 1000;
  const pass = actual !== null && actual <= targetMs;
  const width = actual === null ? 0 : Math.max(3, Math.min(100, (actual / targetMs) * 100));

  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-text-secondary">{label}</span>
        <span className="flex items-baseline gap-1.5 text-xs tabular-nums">
          <span className={cn("font-semibold", actual === null ? "text-text-muted" : pass ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300")}>
            {actual === null ? t("aiSystem.rollout.noLatencyData") : `${(actual / 1000).toFixed(1)}s`}
          </span>
          <span className="text-text-muted">/ {targetSeconds}s</span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-subtle dark:bg-surface-elevated" role="presentation">
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-500",
            actual === null ? "bg-slate-300 dark:bg-slate-600" : pass ? "bg-emerald-500" : "bg-rose-500",
          )}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}

function SampleBar({
  label,
  value,
  required,
}: {
  label: string;
  value: number;
  required: number;
}) {
  const pct = required > 0 ? Math.min(100, Math.max(0, (value / required) * 100)) : 0;
  const done = value >= required;
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="truncate font-medium text-text-secondary">{label}</span>
        <span className={cn("shrink-0 tabular-nums", done ? "font-semibold text-emerald-700 dark:text-emerald-300" : "text-text-muted")}>
          {value}/{required}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle dark:bg-surface-elevated">
        <div
          className={cn("h-full rounded-full", done ? "bg-emerald-500" : "bg-brand-500")}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function AssistantRolloutPanel() {
  const { t } = useTranslation("admin");
  const [config, setConfig] = useState<Rollout | null>(null);
  const [savedConfig, setSavedConfig] = useState<Rollout | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [messageTone, setMessageTone] = useState<MessageTone>("info");
  const [killConfirm, setKillConfirm] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      const results = await Promise.allSettled([
        apiClient.get<{ data: Rollout }>("/api/assistant/admin/rollout", { signal }),
        apiClient.get<{ data: Metrics }>("/api/assistant/admin/metrics", {
          params: { windowMinutes: 60 },
          signal,
        }),
        apiClient.get<{ data: Readiness }>("/api/assistant/admin/promotion-readiness", { signal }),
      ]);
      if (signal?.aborted) return;
      const configuration = results[0];
      if (configuration.status === "fulfilled" && rollout(configuration.value.data.data)) {
        setConfig(configuration.value.data.data);
        setSavedConfig(configuration.value.data.data);
      } else {
        setMessage(t("aiSystem.rollout.loadFailed"));
        setMessageTone("error");
      }
      const statistics = results[1];
      if (statistics.status === "fulfilled" && typeof statistics.value.data.data?.accepted === "number") {
        setMetrics(statistics.value.data.data);
      }
      const gate = results[2];
      if (gate.status === "fulfilled" && typeof gate.value.data.data?.offlineValidated === "boolean") {
        setReadiness(gate.value.data.data);
      }
      setLoading(false);
    },
    [t],
  );

  useEffect(() => {
    const abort = new AbortController();
    void load(abort.signal);
    return () => abort.abort();
  }, [load]);

  async function persist(override?: Rollout) {
    const next = override ?? config;
    if (!next || !rollout(next) || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await apiClient.put<{ data: Rollout }>("/api/assistant/admin/rollout", next);
      if (!rollout(result.data.data)) throw new Error("Invalid rollout response");
      setConfig(result.data.data);
      setSavedConfig(result.data.data);
      setMessage(t("aiSystem.rollout.saved"));
      setMessageTone("success");
      void load();
    } catch {
      setMessage(t("aiSystem.rollout.saveFailed"));
      setMessageTone("error");
    } finally {
      setBusy(false);
    }
  }

  const dirty = !!config && !!savedConfig && JSON.stringify(config) !== JSON.stringify(savedConfig);
  const killed = !!config?.killSwitch;
  const statusTone = killed ? "danger" : config?.enabled ? "success" : "neutral";
  const statusLabel = killed
    ? t("aiSystem.rollout.statusKilled")
    : config?.enabled
      ? t("aiSystem.rollout.statusEnabled")
      : t("aiSystem.rollout.statusDisabled");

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

  function update(patch: Partial<Rollout>) {
    if (!config) return;
    setConfig({ ...config, ...patch });
  }

  return (
    <section
      aria-label={t("aiSystem.rollout.sectionAria")}
      className="min-w-0 overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-sm"
    >
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-ui-border bg-surface-base/40 px-4 py-3.5 dark:bg-surface-elevated/25">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
            <Bot className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-text-primary">{t("aiSystem.rollout.title")}</h2>
              <Pill tone={statusTone} dot>
                {statusLabel}
              </Pill>
              {dirty ? (
                <CapabilityChip tone="warning">{t("aiSystem.rollout.dirtyHint")}</CapabilityChip>
              ) : null}
            </div>
            <p className="mt-0.5 text-[11px] text-text-muted">{t("aiSystem.rollout.description")}</p>
          </div>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={busy || loading}
          onClick={() => {
            setMessage("");
            void load();
          }}
        >
          {busy || loading ? <LoadingSpinner variant="inline" className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />}
          {t("aiSystem.rollout.reload")}
        </Button>
      </header>

      {loading && !config ? (
        <div className="flex items-center justify-center gap-2 px-4 py-12 text-sm font-medium text-text-muted">
          <LoadingSpinner variant="inline" className="h-5 w-5" /> {t("aiSystem.loadingConfig")}
        </div>
      ) : config ? (
        <div className="grid min-w-0 gap-4 p-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <div className="min-w-0 space-y-4">
            <div className="rounded-xl border border-ui-border bg-surface-base/40 p-3.5 dark:bg-surface-elevated/25">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-card text-brand-700 ring-1 ring-inset ring-ui-border dark:bg-surface-elevated dark:text-brand-300">
                    <Power className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-text-primary">{t("aiSystem.rollout.enable")}</p>
                    <p className="text-[11px] text-text-muted">{t("aiSystem.rollout.enableHint")}</p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.enabled}
                  aria-label={t("aiSystem.rollout.enable")}
                  disabled={busy || killed}
                  onClick={() => update({ enabled: !config.enabled })}
                  className={cn(
                    "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50",
                    config.enabled ? "bg-brand-600" : "bg-slate-300 dark:bg-slate-600",
                  )}
                >
                  <span
                    className={cn(
                      "inline-block h-5 w-5 transform rounded-full bg-white shadow transition",
                      config.enabled ? "translate-x-6" : "translate-x-1",
                    )}
                  />
                </button>
              </div>

              <div className="mt-4 border-t border-ui-border pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-text-secondary">
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    {t("aiSystem.rollout.percent")}
                  </span>
                  <span className="text-lg font-bold tabular-nums text-text-primary">{config.rolloutPercent}%</span>
                </div>
                <div className="mt-2 flex min-w-0 items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={config.rolloutPercent}
                    disabled={busy || killed}
                    aria-label={t("aiSystem.rollout.percent")}
                    onChange={(event) => update({ rolloutPercent: event.target.valueAsNumber })}
                    className="h-2 min-w-0 flex-1 cursor-pointer accent-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={config.rolloutPercent}
                    disabled={busy || killed}
                    aria-label={t("aiSystem.rollout.percent")}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      if (Number.isFinite(next)) update({ rolloutPercent: Math.max(0, Math.min(100, next)) });
                    }}
                    className={cn(inputClass, "h-9 w-20 shrink-0 text-center tabular-nums")}
                  />
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-text-muted">{t("aiSystem.rollout.percentHint")}</p>
              </div>
            </div>

            <div
              className={cn(
                "flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5",
                killed
                  ? "border-rose-200 bg-rose-50 dark:border-rose-400/20 dark:bg-rose-500/10"
                  : "border-ui-border bg-surface-base/40 dark:bg-surface-elevated/25",
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                    killed
                      ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                      : "bg-surface-card text-text-muted ring-1 ring-inset ring-ui-border dark:bg-surface-elevated",
                  )}
                >
                  <ShieldAlert className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className={cn("text-sm font-semibold", killed ? "text-rose-800 dark:text-rose-200" : "text-text-primary")}>
                    {t("aiSystem.rollout.killSwitch")}
                  </p>
                  <p className="text-[11px] text-text-muted">{t("aiSystem.rollout.killHint")}</p>
                </div>
              </div>
              {killed ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => update({ killSwitch: false })}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t("aiSystem.rollout.resume")}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={busy}
                  onClick={() => setKillConfirm(true)}
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {t("aiSystem.rollout.killAction")}
                </Button>
              )}
            </div>

            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                {message ? (
                  <p
                    role="status"
                    className={cn(
                      "flex items-start gap-1.5 text-xs font-medium",
                      messageTone === "error"
                        ? "text-rose-700 dark:text-rose-300"
                        : messageTone === "success"
                          ? "text-emerald-700 dark:text-emerald-300"
                          : "text-text-muted",
                    )}
                  >
                    {messageTone === "error" ? (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    ) : messageTone === "success" ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    ) : null}
                    {message}
                  </p>
                ) : (
                  <p className="text-[11px] text-text-muted">
                    {dirty ? t("aiSystem.rollout.dirtyHint") : t("aiSystem.rollout.noChanges")}
                  </p>
                )}
              </div>
              <Button
                type="button"
                size="sm"
                isLoading={busy}
                disabled={!dirty || !rollout(config) || killed}
                onClick={() => void persist()}
              >
                <Save className="h-4 w-4" />
                {busy ? t("aiSystem.rollout.saving") : t("aiSystem.rollout.save")}
              </Button>
            </div>
          </div>

          <div className="min-w-0 space-y-3">
            <div className="rounded-xl border border-ui-border bg-surface-base/40 p-3.5 dark:bg-surface-elevated/25">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                  <Activity className="h-3.5 w-3.5 text-brand-600 dark:text-brand-300" />
                  {t("aiSystem.rollout.gateTitle")}
                </p>
                {readiness ? (
                  <Pill tone={readiness.canIncrease ? "success" : "warning"} dot>
                    {readiness.canIncrease ? t("aiSystem.rollout.canIncrease") : t("aiSystem.rollout.cannotIncrease")}
                  </Pill>
                ) : null}
              </div>

              {readiness ? (
                <div className="mt-3 space-y-2">
                  <div className="flex items-start gap-2 text-[11px]">
                    {readiness.offlineValidated ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    )}
                    <span className={readiness.offlineValidated ? "text-text-secondary" : "text-amber-800 dark:text-amber-200"}>
                      {readiness.offlineValidated
                        ? t("aiSystem.rollout.offlineValidated")
                        : t("aiSystem.rollout.offlineMissing")}
                    </span>
                  </div>
                  <div className="flex items-start gap-2 text-[11px]">
                    {readiness.canIncrease ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    )}
                    <span className="text-text-secondary">
                      {t(gateReasonKeys[readiness.reason] ?? "aiSystem.rollout.gateChecking")}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2 border-t border-ui-border pt-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-text-muted">
                      {t("aiSystem.rollout.samplesTitle")}
                    </p>
                    <SampleBar
                      label={t("aiSystem.rollout.sampleNormal")}
                      value={readiness.normalSamples}
                      required={readiness.requiredPerClass}
                    />
                    <SampleBar
                      label={t("aiSystem.rollout.sampleComplex")}
                      value={readiness.complexSamples}
                      required={readiness.requiredPerClass}
                    />
                    <SampleBar
                      label={t("aiSystem.rollout.sampleConversations")}
                      value={readiness.conversations}
                      required={20}
                    />
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-text-muted">{t("aiSystem.rollout.gateChecking")}</p>
              )}
            </div>

            <div className="rounded-xl border border-ui-border bg-surface-base/40 p-3.5 dark:bg-surface-elevated/25">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                  <Gauge className="h-3.5 w-3.5 text-brand-600 dark:text-brand-300" />
                  {t("aiSystem.rollout.metricsTitle")}
                </p>
                {metrics ? (
                  <span className="text-[11px] text-text-muted">
                    {t("aiSystem.rollout.windowMinutes", { count: metrics.windowMinutes })}
                  </span>
                ) : null}
              </div>

              {metrics ? (
                <>
                  <div className="mt-2 flex flex-wrap gap-1">
                    <CapabilityChip tone="neutral">
                      {t("aiSystem.rollout.acceptedShort")} {metrics.accepted}
                    </CapabilityChip>
                    <CapabilityChip tone="success">
                      {t("aiSystem.rollout.completedShort")} {metrics.completed}
                    </CapabilityChip>
                    <CapabilityChip tone={metrics.failed ? "danger" : "neutral"}>
                      {t("aiSystem.rollout.failedShort")} {metrics.failed}
                    </CapabilityChip>
                    <CapabilityChip tone="neutral">
                      {t("aiSystem.rollout.queuedShort")} {metrics.queued}
                    </CapabilityChip>
                    <CapabilityChip tone="neutral">
                      {t("aiSystem.rollout.rejectedShort")} {metrics.admissionRejected}
                    </CapabilityChip>
                  </div>
                  <div className="mt-3 space-y-3">
                    <MetricBar
                      label={t("aiSystem.rollout.normal")}
                      valueMs={metrics.p95NormalMs}
                      targetSeconds={15}
                    />
                    <MetricBar
                      label={t("aiSystem.rollout.complex")}
                      valueMs={metrics.p95ComplexMs}
                      targetSeconds={30}
                    />
                    <MetricBar
                      label={t("aiSystem.rollout.smallTalk")}
                      valueMs={metrics.p95SmallTalkMs}
                      targetSeconds={15}
                    />
                  </div>
                  <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-text-muted">
                    <MessagesSquare className="mt-0.5 h-3 w-3 shrink-0" />
                    {t("aiSystem.rollout.smallSamples")}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-[11px] text-text-muted">{t("aiSystem.rollout.noMetrics")}</p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="px-4 py-8 text-center text-xs text-text-muted">{t("aiSystem.rollout.loadFailed")}</div>
      )}

      <Modal
        isOpen={killConfirm}
        onClose={() => setKillConfirm(false)}
        title={t("aiSystem.rollout.killTitle")}
        className="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 dark:border-rose-400/20 dark:bg-rose-500/10">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-300" />
            <p className="text-sm leading-relaxed text-rose-800 dark:text-rose-200">
              {t("aiSystem.rollout.killMessage")}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setKillConfirm(false)}>
              {t("ui.cancel")}
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              isLoading={busy}
              onClick={() => {
                setKillConfirm(false);
                void persist({ ...config, killSwitch: true });
              }}
            >
              <ShieldAlert className="h-4 w-4" />
              {t("aiSystem.rollout.killConfirm")}
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
