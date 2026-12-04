import { useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import { resolveRestrictedBooking, staffConfirmCheckOut } from "../bookingService";
import type { BookingResponse } from "../types";

interface Props {
  booking: BookingResponse;
  staff: boolean;
  customer: boolean;
  checkoutVersion?: number;
  onResolved: (updated: BookingResponse) => void;
}

export default function BookingRestrictionNotice({ booking, staff, customer, checkoutVersion, onResolved }: Props) {
  const { t } = useTranslation("booking");
  const [reason, setReason] = useState("");
  const [customerFault, setCustomerFault] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!booking.restrictionCode) return null;
  const beforePickup = ["Pending", "Approved", "DepositPaid", "Confirmed"].includes(booking.status);
  const allowDeduction = booking.restrictionCode === "Customer" && booking.status === "DepositPaid";

  const confirmReturn = staff && booking.isCustomerRestricted && !!checkoutVersion && ["InProgress", "Returning"].includes(booking.status);

  async function resolve() {
    if (busy || !reason.trim()) return;
    setBusy(true);
    setFailed(false);
    try {
      const updated = confirmReturn && checkoutVersion
        ? await staffConfirmCheckOut(booking.id, checkoutVersion, reason.trim())
        : await resolveRestrictedBooking(booking.id, reason.trim(), allowDeduction && customerFault);
      onResolved(updated);
      setReason("");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" role="status">
      <h2 className="font-semibold">{t("restriction.title")}</h2>
      <p>{t(`restriction.${booking.restrictionCode}`)}{" "}
        {!beforePickup ? t("restriction.ongoing") : customer && booking.canCancelForRestriction ? t("restriction.refund") : null}
      </p>
      {staff && (beforePickup || confirmReturn) && (
        <div className="space-y-3">
          <label className="block">{t("restriction.reason")}
            <textarea className="mt-1 block w-full rounded-lg border border-amber-300 bg-white p-2" value={reason} onChange={e => setReason(e.target.value)} />
          </label>
          {allowDeduction && <label className="flex items-center gap-2">
            <input type="checkbox" checked={customerFault} onChange={e => setCustomerFault(e.target.checked)} />
            {t("restriction.fault")}
          </label>}
          <Button variant="secondary" disabled={!reason.trim() || busy} isLoading={busy} onClick={resolve}>
            {t(confirmReturn ? "restriction.confirmReturn" : allowDeduction && customerFault ? "restriction.confirm" : "restriction.resolve")}
          </Button>
          {failed && <p role="alert">{t("restriction.failed")}</p>}
        </div>
      )}
    </section>
  );
}
