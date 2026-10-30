import { useCallback, useEffect, useState } from "react";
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
  const [policy, setPolicy] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  useEffect(() => { setPolicy(value); setSuccess(false); setError(null); }, [value]);
  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(null); setSuccess(false);
    try { const result = await saveSlaPolicy(policy); setPolicy(result); setSuccess(true); }
    catch (err) { setError(getApiErrorMessage(err, "Không thể lưu cấu hình.")); }
    finally { setBusy(false); }
  }
  return <form onSubmit={save} aria-label={`Cấu hình ${supportTicketPriorityLabels[policy.priority]}`} className="ops-card rounded-md border border-ui-border bg-surface-card p-5">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h3 className="text-base font-semibold text-text-primary">{supportTicketPriorityLabels[policy.priority]}</h3><label className="flex items-center gap-2 text-sm text-text-secondary"><input type="checkbox" checked={policy.enabled} disabled={busy} onChange={event => setPolicy(x => ({ ...x, enabled: event.target.checked }))} className="h-4 w-4 accent-purple-600" />Nhận ticket mới</label></div>
    <div className="grid gap-3 sm:grid-cols-3">{[{ field: "responseMinutes" as const, label: "Hạn phản hồi (phút)", max: 43200 }, { field: "resolutionMinutes" as const, label: "Hạn giải quyết (phút)", max: 43200 }, { field: "warningMinutes" as const, label: "Nhắc trước hạn (phút)", max: policy.responseMinutes }].map(item => <label key={item.field} className="text-xs font-medium text-text-secondary">{item.label}<input required type="number" min={item.field === "resolutionMinutes" ? policy.responseMinutes : 1} max={item.max} step={1} disabled={busy} className={`${control} mt-1`} value={Number.isNaN(policy[item.field]) ? "" : policy[item.field]} onChange={event => { setPolicy(x => ({ ...x, [item.field]: event.target.valueAsNumber })); setSuccess(false); }} /></label>)}</div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-text-secondary">Cập nhật: {qualityTimestamp(policy.updatedAt)}</p><Button type="submit" size="sm" disabled={busy} isLoading={busy}>Lưu cấu hình</Button></div>
    {success && <p role="status" className="mt-3 text-sm text-emerald-600">Đã lưu cấu hình. Ticket đang theo dõi giữ nguyên thời hạn.</p>}
    {error && <div role="alert" className="mt-3 text-sm text-rose-600">{error} <button type="button" onClick={onSaved} className="underline">Tải lại cấu hình</button></div>}
  </form>;
}
export default function QualityPolicies() {
  const loader = useCallback((signal: AbortSignal) => getSlaPolicies(signal), []);
  const { data, loading, error, reload } = useQualityLoad(loader);
  return <SectionPanel title="Cấu hình thời hạn hỗ trợ" description="Chỉ Admin được thay đổi. Thời hạn tính liên tục 24/7, gồm cuối tuần; tối đa 30 ngày.">
    <div className="mb-5 rounded-md border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">Thay đổi áp dụng cho ticket mới và đợt mở lại tiếp theo. Ticket đang xử lý giữ nguyên thời hạn đã nhận. Tắt “Nhận ticket mới” không ngừng theo dõi những ticket đã được ghi nhận, kể cả khi chúng được mở lại.</div>
    <ExplorerState loading={loading} error={error} retry={reload} />
    {!loading && !error && data && <div className="grid gap-4 xl:grid-cols-2">{data.map(policy => <PolicyForm key={policy.priority} value={policy} onSaved={reload} />)}</div>}
  </SectionPanel>;
}
