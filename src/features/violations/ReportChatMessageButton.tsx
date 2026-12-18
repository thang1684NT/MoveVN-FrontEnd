import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Flag } from "lucide-react";
import Button from "@/components/common/Button";
import Modal from "./ViolationDialog";
import { fieldClass, reportChatMessage, violationError } from "./violationService";

export default function ReportChatMessageButton({ roomId, messageId }: { roomId: string; messageId: string }) {
  const { t } = useTranslation("violations");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("Harassment");
  const [description, setDescription] = useState("");
  const [reportId, setReportId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || description.trim().length < 20) return;
    setBusy(true);
    setError("");
    try {
      const report = await reportChatMessage({ roomId, messageId, reason, description: description.trim() });
      setReportId(report.id);
    } catch (err) {
      setError(violationError(err));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" aria-label={t("chat.report")} title={t("chat.report")} className="grid size-8 shrink-0 place-items-center rounded-full text-text-muted hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50" onClick={() => setOpen(true)}>
      <Flag size={15} />
    </button>
    <Modal isOpen={open} title={t("chat.report")} onClose={() => { if (!busy) setOpen(false); }}>
      {reportId ? <div className="space-y-3 text-sm">
        <p role="status">{t("chat.received")}</p>
        <Link to={`/my-violations/${reportId}`} className="font-semibold text-brand-700">{t("chat.track")}</Link>
      </div> : <form onSubmit={submit} className="space-y-4 text-sm">
        <p className="text-text-secondary">{t("chat.hint")}</p>
        <label className="block">{t("chat.reason")}
          <select className={fieldClass} value={reason} onChange={e => setReason(e.target.value)} disabled={busy}>
            {["Harassment", "Fraud", "OffPlatform", "Other"].map(value => <option key={value} value={value}>{t(`chat.reasons.${value}`)}</option>)}
          </select>
        </label>
        <label className="block">{t("chat.description")}
          <textarea className={fieldClass} rows={4} minLength={20} maxLength={4000} required
            value={description} onChange={e => setDescription(e.target.value)} disabled={busy} />
        </label>
        {error && <p role="alert" className="text-rose-700">{error}</p>}
        <Button type="submit" disabled={busy || description.trim().length < 20}>{t("chat.submit")}</Button>
      </form>}
    </Modal>
  </>;
}
