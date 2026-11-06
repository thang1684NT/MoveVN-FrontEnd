import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/services/apiClient";

type Rollout = { enabled: boolean; rolloutPercent: number; killSwitch: boolean };
type Metrics = { windowMinutes: number; accepted: number; completed: number; failed: number; queued: number; projecting: number; p95NormalMs: number | null; p95ComplexMs: number | null; p95SmallTalkMs: number | null; admissionRejected: number };
type Readiness = { offlineValidated: boolean; canIncrease: boolean; reason: string; requiredPerClass: number; normalSamples: number; complexSamples: number; conversations: number; admissionRejectionRate?: number | null; tokenRatio?: number | null };
function rollout(value: unknown): value is Rollout {
  const row = value as Rollout | null;
  return !!row && typeof row.enabled === "boolean" && typeof row.killSwitch === "boolean" && Number.isInteger(row.rolloutPercent) && row.rolloutPercent >= 0 && row.rolloutPercent <= 100;
}
export default function AssistantRolloutPanel() {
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
    else setMessage("Chưa tải được cấu hình triển khai chatbot. Bạn có thể tải lại.");
    const statistics = results[1];
    if (statistics.status === "fulfilled" && typeof statistics.value.data.data?.accepted === "number") setMetrics(statistics.value.data.data);
    const gate = results[2];
    if (gate.status === "fulfilled" && typeof gate.value.data.data?.offlineValidated === "boolean") setReadiness(gate.value.data.data);
  }, []);
  useEffect(() => { const abort = new AbortController(); void load(abort.signal); return () => abort.abort(); }, [load]);
  async function save() {
    if (!config || !rollout(config) || busy) return;
    setBusy(true); setMessage("");
    try {
      const result = await apiClient.put<{ data: Rollout }>("/api/assistant/admin/rollout", config);
      if (!rollout(result.data.data)) throw new Error("Invalid rollout response");
      setConfig(result.data.data); setMessage("Đã lưu triển khai chatbot."); void load();
    } catch { setMessage("Chưa lưu được triển khai chatbot. Cấu hình trên máy chủ chưa được xác nhận; hãy tải lại."); }
    finally { setBusy(false); }
  }
  const latency = (value: number | null | undefined) => typeof value === "number" && Number.isFinite(value) ? `${(value / 1000).toFixed(1)}s` : "Chưa đủ dữ liệu";
  const gateReason: Record<string, string> = {
    offline_gate: "Chưa xác nhận bộ kiểm thử chất lượng trước triển khai. V3 vẫn chưa được mở cho người dùng.",
    stage_too_young: "Mỗi giai đoạn cần ít nhất 24 giờ trước khi tăng tỷ lệ.",
    insufficient_samples: "Chưa đủ số hội thoại và mẫu của từng loại yêu cầu để tăng tỷ lệ.",
    latency_target: "Thời gian phản hồi chưa đạt mục tiêu để tăng tỷ lệ.",
    failure_rate: "Tỷ lệ lỗi chưa đạt yêu cầu để tăng tỷ lệ.",
    token_samples_missing: "Chưa đủ mẫu đo chi phí token của từng loại yêu cầu để tăng tỷ lệ.",
    token_budget: "Chi phí token đang vượt giới hạn so với phiên bản đối chứng.",
    admission_rejections: "Tỷ lệ tin chưa được nhận còn cao; cần kiểm tra năng lực xử lý trước khi tăng tỷ lệ.",
    ready: "Đủ điều kiện vận hành để tăng sang giai đoạn tiếp theo.",
  };
  return <section aria-label="Triển khai chatbot V3" className="rounded-md border border-ui-border bg-surface-card p-4 space-y-4">
    <div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">Chatbot V3</h2><p className="text-xs text-text-muted">Triển khai theo hội thoại và theo dõi kết quả thực tế.</p></div><button type="button" disabled={busy} onClick={() => { setMessage(""); void load(); }} className="text-sm font-semibold text-emerald-700">Tải lại chatbot</button></div>
    {config && <div className="flex flex-wrap items-center gap-4 text-sm">
      <label className="flex items-center gap-2"><input type="checkbox" checked={config.enabled} disabled={busy} onChange={event => setConfig({ ...config, enabled: event.target.checked })} />Bật V3</label>
      <label className="flex items-center gap-2">Tỷ lệ hội thoại V3 (%)<input aria-label="Tỷ lệ hội thoại V3 (%)" type="number" min={0} max={100} step={1} value={config.rolloutPercent} disabled={busy} onChange={event => setConfig({ ...config, rolloutPercent: event.target.valueAsNumber })} className="w-20 rounded border border-ui-border bg-surface-base p-2" /></label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={config.killSwitch} disabled={busy} onChange={event => setConfig({ ...config, killSwitch: event.target.checked })} />Dừng V3 khẩn cấp</label>
      <button type="button" onClick={() => void save()} disabled={busy || !rollout(config)} className="rounded bg-emerald-700 px-3 py-2 text-white disabled:opacity-40">{busy ? "Đang lưu…" : "Lưu triển khai chatbot"}</button>
    </div>}
    {readiness && <p className="text-xs text-text-muted">{gateReason[readiness.reason] ?? "Đang kiểm tra điều kiện triển khai."} Mẫu thông thường: {readiness.normalSamples}/{readiness.requiredPerClass} · phức tạp: {readiness.complexSamples}/{readiness.requiredPerClass} · hội thoại: {readiness.conversations}/20.</p>}
    {metrics ? <><p className="text-xs text-text-muted">Trong {metrics.windowMinutes} phút · {metrics.accepted} tin được nhận · {metrics.completed} hoàn tất · {metrics.failed} lỗi · {metrics.queued} chờ · {metrics.projecting} đang đồng bộ · {metrics.admissionRejected} tin chưa nhận</p><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th>Chỉ số p95</th><th>Thực tế</th><th>Mục tiêu</th></tr></thead><tbody><tr><td>Hội thoại thông thường</td><td>{latency(metrics.p95NormalMs)}</td><td>≤15s</td></tr><tr><td>Yêu cầu phức tạp</td><td>{latency(metrics.p95ComplexMs)}</td><td>≤30s</td></tr><tr><td>Chào hỏi</td><td>{latency(metrics.p95SmallTalkMs)}</td><td>≤15s</td></tr></tbody></table></div><p className="text-xs text-text-muted">Mẫu nhỏ chưa đủ để kết luận chất lượng hoặc tăng tỷ lệ triển khai.</p></> : <p className="text-xs text-text-muted">Chưa có số liệu chatbot.</p>}
    {message && <p role="status" className="text-sm text-text-secondary">{message}</p>}
  </section>;
}
