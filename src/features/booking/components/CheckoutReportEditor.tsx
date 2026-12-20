import { deviceHandoverTime } from "../handoverTime";
import ReturnTimeField from "./ReturnTimeField";
import CheckoutSurchargePicker from "./CheckoutSurchargePicker";
import { validateSurchargeSelection } from "../checkoutSurcharges";
import type { CheckoutSurchargeSelection } from "../types";
import { checkoutStartDate } from "@/features/booking/bookingStatus";
import MileageFeePreview from "./MileageFeePreview";
import { useState } from "react";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import { showToast } from "@/components/common/toastStore";
import { getApiErrorMessage } from "@/services/apiClient";
import { amendCheckout } from "../bookingService";
import type { BookingResponse, InspectionReportResponse } from "../types";
import { useTranslation } from "react-i18next";
import { getFormatLocale } from "@/i18n/formatLocale";
import { parseUtcDate } from "@/utils/formatDate";

function localTime(value?: string) {
  const date = parseUtcDate(value);
  if (!date) return "";
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}T${String(date.getHours()).padStart(2,"0")}:${String(date.getMinutes()).padStart(2,"0")}`;
}

export default function CheckoutReportEditor({ booking, report, initialKm, onSaved }: {
  booking: BookingResponse; report: InspectionReportResponse; initialKm?: number; onSaved: () => void | Promise<void>;
}) {
  const { t } = useTranslation("booking");
  const [additionalSurcharges, setAdditionalSurcharges] = useState<CheckoutSurchargeSelection[]>([]);
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  const [at, setAt] = useState(""), [km, setKm] = useState(""), [fuel, setFuel] = useState("");
  const [damage, setDamage] = useState(false), [description, setDescription] = useState(""), [reason, setReason] = useState("");
  const [applyPolicy, setApplyPolicy] = useState(false);
  const [editingVersion, setEditingVersion] = useState(1);
  if ((booking.status !== "Returning" && !(booking.status === "InProgress" && report.requiresRevision)) || report.isCustomerConfirmed) return null;
  function begin() {
    setApplyPolicy(false);
    setEditingVersion(report.version ?? 1);
    setAdditionalSurcharges((report.additionalSurcharges ?? []).map(s => ({ termId: s.termId, quantity: s.quantity, note: s.note ?? "" })));
    setAt(report.actualReturnAt ? localTime(report.actualReturnAt) : deviceHandoverTime()); setKm(report.odometerKm == null ? "" : String(report.odometerKm));
    setFuel(report.fuelLevel ?? ""); setDamage(report.damageNoted); setDescription(report.damageDescription ?? ""); setReason(""); setOpen(true);
  }
  async function save() {
    if (busy || !at || !reason.trim()) return;
    setBusy(true);
    try {
      const time = new Date(report.actualReturnAt && at === localTime(report.actualReturnAt) ? report.actualReturnAt : at).getTime();
      if (!Number.isFinite(time) || time < new Date(checkoutStartDate(booking)).getTime() || time > Date.now()) throw new Error(t("checkout.editValidationTime"));
      if (km.trim() && (!/^\d+$/.test(km.trim()) || Number(km) > 2147483647)) throw new Error(t("checkout.editValidationKm"));
      if (initialKm != null && (!km.trim() || Number(km) < initialKm)) throw new Error(t("checkout.editValidationKmLower"));
      validateSurchargeSelection(booking, additionalSurcharges);
      await amendCheckout(booking.id, { additionalSurcharges, applyCurrentLateReturnPolicy: applyPolicy, expectedVersion: editingVersion, reason: reason.trim(), actualReturnAt: report.actualReturnAt && at === localTime(report.actualReturnAt) ? report.actualReturnAt : new Date(time).toISOString(),
        odometerKm: km === "" ? undefined : Number(km), fuelLevel: fuel, damageNoted: damage, damageDescription: description });
      await onSaved(); setOpen(false);
      showToast({ type: "success", title: t("checkout.editSavedTitle"), message: t("checkout.editSavedMessage") });
    } catch (error) { showToast({ type: "error", title: t("checkout.editErrorTitle"), message: getApiErrorMessage(error, error instanceof Error ? error.message : t("checkout.editErrorFallback")) }); }
    finally { setBusy(false); }
  }
  return <>
    <Button variant={report.requiresRevision ? "primary" : "secondary"} onClick={begin}>{t(report.requiresRevision ? "checkout.revisionEditButton" : "checkout.editButton")}</Button>
    <Modal isOpen={open} onClose={() => { if (!busy) setOpen(false); }} title={t("checkout.editTitle")}>
      <div className="space-y-3 text-sm">
        <p>{t("checkout.editIntro")}</p>
        <ReturnTimeField value={at} onChange={setAt} startDate={checkoutStartDate(booking)} disabled={busy} />
        <label className="block">{t("checkout.editOdometer")}<input aria-label={t("checkout.editOdometerAria")} type="number" min="0" value={km} onChange={e => setKm(e.target.value)} className="mt-1 w-full rounded border p-2" /></label>
        <MileageFeePreview booking={booking} initialKm={initialKm} finalKm={km} />
        <CheckoutSurchargePicker booking={booking} value={additionalSurcharges} onChange={setAdditionalSurcharges} disabled={busy} />
        <label className="block">{t("checkout.editFuel")}<input value={fuel} onChange={e => setFuel(e.target.value)} className="mt-1 w-full rounded border p-2" /></label>
        <label className="flex gap-2"><input type="checkbox" checked={damage} onChange={e => setDamage(e.target.checked)} /> {t("checkout.editDamage")}</label>
        <label className="block">{t("checkout.editDamageDescription")}<textarea value={description} onChange={e => setDescription(e.target.value)} className="mt-1 w-full rounded border p-2" /></label>
        {report.lateReturnFeeStatus === "MissingPolicy" && report.proposedLateReturnFee != null ? <label className="flex items-start gap-2 rounded bg-amber-50 p-3 text-amber-900"><input aria-label={t("checkout.editApplyPolicyAria")} type="checkbox" checked={applyPolicy} onChange={e => setApplyPolicy(e.target.checked)} /><span>{t("checkout.editApplyPolicyBody", { fee: `${new Intl.NumberFormat(getFormatLocale()).format(report.proposedLateReturnFee)}đ` })}</span></label> : null}
        <label className="block">{t("checkout.editReason")}<textarea aria-label={t("checkout.editReasonAria")} value={reason} onChange={e => setReason(e.target.value)} className="mt-1 w-full rounded border p-2" /></label>
        <Button onClick={save} isLoading={busy} disabled={!reason.trim() || !at || (damage && !description.trim())}>{t(report.requiresRevision ? "inspection.resendRevised" : "checkout.editSave")}</Button>
      </div>
    </Modal>
  </>;
}
