import { useRef, useState } from "react";
import type { BookingResponse, InspectionReportResponse } from "../types";
import { settleCheckoutSurcharges } from "../bookingService";
import { getApiErrorMessage } from "@/services/apiClient";
import Button from "@/components/common/Button";
import { useTranslation } from "react-i18next";
import { getFormatLocale } from "@/i18n/formatLocale";

const fmt = (value: number) => `${new Intl.NumberFormat(getFormatLocale()).format(value)}đ`;

export default function OutstandingSurchargeCard({ booking, report, role, onUpdated }: {
  booking: BookingResponse; report?: InspectionReportResponse; role?: "Owner" | "Customer"; onUpdated?: () => void | Promise<void>;
}) {
  const { t } = useTranslation("booking");
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [note, setNote] = useState("");
  const actionLock = useRef(false);
  const external = report?.externalPendingSurchargeAmount ?? booking.externalPendingSurchargeAmount ?? 0;
  const amount = Math.max(report?.outstandingSurchargeAmount ?? booking.outstandingSurchargeAmount ?? 0, external);
  async function pay(action: "Wallet" | "External" | "ConfirmExternal") {
    if (actionLock.current || !report || action === "ConfirmExternal" && !note.trim()) return;
    actionLock.current = true;
    setBusy(true); setError("");
    try {
      const updated = await settleCheckoutSurcharges(booking.id, { action, expectedVersion: report.version ?? 1, ...(action === "ConfirmExternal" ? { note: note.trim() } : {}) });
      await onUpdated?.(); setNote("");
      if (action === "Wallet" && (updated.outstandingSurchargeAmount ?? 0) > 0) setError(t("checkout.outstandingWalletInsufficient"));
    } catch (e) {
      setError(getApiErrorMessage(e, t("checkout.outstandingUpdateError")));
      try { await onUpdated?.(); } catch { /* Keep the payment error and draft available for retry. */ }
    }
    finally { actionLock.current = false; setBusy(false); }
  }
  if (amount <= 0 || !["Returned", "Completed"].includes(booking.status)) return null;
  return <section aria-label={t("checkout.outstandingAria")} className="booking-checkout-payment space-y-3 rounded-xl border p-4 text-sm">
    <h3 className="font-bold">{role === "Owner" && external > 0 ? t("checkout.outstandingOwnerTitle") : t("checkout.outstandingTitle")}</h3>
    <p className="font-semibold">{t("checkout.outstandingRemaining", { amount: fmt(amount) })}</p>
    {external > 0 ? <p>{t("checkout.outstandingExternalPending", { amount: fmt(external) })}</p> : <p>{t("checkout.outstandingUnpaid")}</p>}
    {role === "Customer" && report ? <div className="flex flex-wrap gap-2">
      <Button onClick={() => pay("Wallet")} isLoading={busy}>{t("checkout.outstandingPayWallet")}</Button>
      <Button variant="secondary" onClick={() => pay("External")} disabled={busy || external >= amount}>{t("checkout.outstandingChooseExternal")}</Button>
      <a href="/account/wallet" className="self-center underline">{t("checkout.outstandingTopUp")}</a>
    </div> : null}
    {role === "Owner" && external > 0 && report ? <div className="space-y-2">
      <label className="block">{t("checkout.outstandingNoteLabel")}<textarea aria-label={t("checkout.outstandingNoteAria")} value={note} maxLength={1000} disabled={busy} onChange={e => setNote(e.target.value)} className="mt-1 w-full rounded border bg-surface-card p-2" placeholder={t("checkout.outstandingNotePlaceholder")} /></label>
      <Button onClick={() => pay("ConfirmExternal")} isLoading={busy} disabled={!note.trim()}>{t("checkout.outstandingConfirmExternal")}</Button>
    </div> : null}
    {error ? <p role="alert" className="text-red-700">{error}</p> : null}
  </section>;
}
