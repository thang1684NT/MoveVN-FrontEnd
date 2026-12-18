import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import { fieldClass, getVehicleRestriction, panelClass, submitVehicleAppeal, uploadEvidence, violationError, type VehicleRestriction } from "./violationService";

export default function VehicleAppealPanel({ vehicleId, held }: { vehicleId: number; held: boolean }) {
  const { t } = useTranslation("violations");
  const [data, setData] = useState<VehicleRestriction | null>(null);
  const [reason, setReason] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    getVehicleRestriction(vehicleId, abort.signal).then(value => {
      if (!abort.signal.aborted) setData(value);
    }).catch(err => {
      if (!abort.signal.aborted) setError(violationError(err));
    });
    return () => abort.abort();
  }, [vehicleId, reload]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !data || reason.trim().length < 20) return;
    setBusy(true);
    setError("");
    try {
      const evidenceUrls: string[] = [];
      for (const file of files) evidenceUrls.push(await uploadEvidence(file));
      setData(await submitVehicleAppeal(vehicleId, { version: data.version, reason: reason.trim(), evidenceUrls }));
      setOpened(false);
      setFiles([]);
    } catch (err) {
      setError(violationError(err));
    } finally {
      setBusy(false);
    }
  }

  if (!data && !held) return null;
  return <section className={panelClass + " space-y-3 text-sm"}>
    <h2 className="font-semibold">{t("appeal.title")}</h2>
    {data?.appeal && <p role="status">{t(`appeal.${data.appeal.status}`)}</p>}
    {data?.appeal?.resolution && <p className="whitespace-pre-wrap break-words">{data.appeal.resolution}</p>}
    {data?.isHeld && !data.appeal && !opened && <Button type="button" onClick={() => setOpened(true)}>{t("appeal.open")}</Button>}
    {opened && data?.isHeld && !data.appeal && <form onSubmit={submit} className="space-y-3">
      <label className="block">{t("appeal.reason")}
        <textarea className={fieldClass} rows={4} minLength={20} maxLength={2000} required
          value={reason} onChange={e => setReason(e.target.value)} disabled={busy} />
      </label>
      <label className="block">{t("appeal.evidence")}
        <input type="file" className={fieldClass} accept="image/jpeg,image/png,image/webp" multiple disabled={busy}
          onChange={e => {
            const selected = Array.from(e.target.files ?? []);
            if (selected.length > 5 || selected.some(file => file.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
              setFiles([]);
              e.currentTarget.value = "";
              setError(t("appeal.invalidFiles"));
            } else { setFiles(selected); setError(""); }
          }} />
      </label>
      <Button type="submit" disabled={busy || reason.trim().length < 20}>{t("appeal.submit")}</Button>
    </form>}
    {error && <p role="alert" className="text-rose-700">{error} <button type="button" onClick={() => { setError(""); setReload(n => n + 1); }}>{t("detail.reload")}</button></p>}
  </section>;
}
