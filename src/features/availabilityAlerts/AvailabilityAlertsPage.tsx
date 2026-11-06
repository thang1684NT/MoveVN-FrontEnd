import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BellRing } from "lucide-react";
import { Link } from "react-router-dom";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import Button from "@/components/common/Button";
import { getApiErrorMessage } from "@/services/apiClient";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { alertVehiclePath, cancelAvailabilityAlert, formatAlertDate, listAvailabilityAlerts, type AvailabilityAlert } from "./availabilityAlertService";

export default function AvailabilityAlertsPage() {
  const { t } = useTranslation("owner");
  const userId = useAuthStore(s => s.user?.userId);
  const [page, setPage] = useState(1), [total, setTotal] = useState(0);
  const [items, setItems] = useState<AvailabilityAlert[]>([]);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState<number | null>(null), [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => { setPage(1); setItems([]); }, [userId]);
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    listAvailabilityAlerts(page).then(data => { if (active) { setItems(data.items); setTotal(data.totalCount); } })
      .catch(e => { if (active) setError(getApiErrorMessage(e, t("availabilityAlerts.loadFailed"))); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, userId, revision, t]);
  const refresh = useCallback(() => setRevision(n => n + 1), []);
  return <div className="mx-auto max-w-7xl space-y-5 p-4 md:p-6">
    <DashboardHeader eyebrow={t("availabilityAlerts.header.eyebrow")} title={t("availabilityAlerts.header.title")} description={t("availabilityAlerts.header.description")}
      actions={<Button variant="secondary" onClick={refresh} disabled={loading}>{t("availabilityAlerts.refresh")}</Button>} />
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700">{error}</p>}
    <section className="overflow-hidden rounded-2xl border border-ui-border bg-surface-card">
      <h2 className="flex items-center gap-2 border-b border-ui-border p-4 font-semibold"><BellRing className="h-5 w-5 text-brand-600" />{t("availabilityAlerts.myRegistrations")} <span className="text-sm text-text-muted">({total})</span></h2>
      {loading ? <p role="status" className="p-6 text-center">{t("availabilityAlerts.loading")}</p> : items.length === 0 ? <p className="p-8 text-center text-text-secondary">{t("availabilityAlerts.empty")}</p> : <ul className="divide-y divide-ui-border">{items.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0 space-y-1"><Link className="font-semibold text-brand-700" to={alertVehiclePath(item)}>{item.vehicleName}</Link><p className="text-xs text-text-muted">{item.licensePlate}</p>
          <p className="text-sm text-text-primary">{formatAlertDate(item.startDate)} → {formatAlertDate(item.endDate)} <span className="text-xs text-text-muted">({t("availabilityAlerts.vietnamTime")})</span></p></div>
        <div className="flex flex-wrap items-center gap-3"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${item.status === "Active" ? "bg-brand-50 text-brand-700" : item.status === "Notified" ? "bg-emerald-50 text-emerald-700" : "bg-surface-subtle text-text-secondary"}`}>{t(`availabilityAlerts.status.${item.status}`)}</span>
          {item.status === "Active" && <Button variant="secondary" className="text-xs" disabled={busy !== null} isLoading={busy === item.id} onClick={async () => {
            setBusy(item.id); setError("");
            try { await cancelAvailabilityAlert(item.id); refresh(); } catch (e) { setError(getApiErrorMessage(e, t("availabilityAlerts.cancelFailed"))); } finally { setBusy(null); }
          }}>{t("availabilityAlerts.cancel")}</Button>}
        </div>
      </li>)}</ul>}
      <div className="flex items-center justify-between border-t border-ui-border p-4 text-sm"><span>{t("availabilityAlerts.pagination", { page, total: Math.max(1, Math.ceil(total / 20)) })}</span><div className="flex gap-2"><Button variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)}>{t("availabilityAlerts.prev")}</Button><Button variant="secondary" disabled={page * 20 >= total || loading} onClick={() => setPage(p => p + 1)}>{t("availabilityAlerts.next")}</Button></div></div>
    </section>
  </div>;
}
