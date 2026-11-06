import { useState } from "react";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import { showToast } from "@/components/common/toastStore";
import { reportOwnerNoShow } from "../bookingService";
import type { BookingResponse } from "../types";
import { useTranslation } from "react-i18next";

export default function UnavailablePickupCard({ booking, hasCheckIn, onCancelled }: {
  booking: BookingResponse; hasCheckIn: boolean; onCancelled: (booking: BookingResponse) => void;
}) {
  const { t } = useTranslation("booking");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (booking.status !== "DepositPaid" || hasCheckIn || new Date(booking.startDate).getTime() > Date.now()) return null;
  async function cancel() {
    if (busy) return;
    setBusy(true);
    try {
      onCancelled(await reportOwnerNoShow(booking.id));
      setOpen(false);
      showToast({ type: "success", title: t("cancel.cancelledTitle"), message: t("cancel.noShowCancelledMessage") });
    } catch (error: any) {
      showToast({ type: "error", title: t("cancel.noShowErrorTitle"), message: error?.response?.data?.message ?? t("cancel.noShowError") });
    } finally { setBusy(false); }
  }
  return <>
    <div className="space-y-3 rounded-md border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm">{t("cancel.noShowDescription")}</p>
      <Button variant="secondary" onClick={() => setOpen(true)}>{t("cancel.noShowButton")}</Button>
    </div>
    <Modal isOpen={open} onClose={() => { if (!busy) setOpen(false); }} title={t("cancel.noShowModalTitle")}>
      <div className="space-y-4">
        <p>{t("cancel.noShowModalBody")}</p>
        <Button variant="primary" onClick={cancel} isLoading={busy}>{t("cancel.noShowConfirm")}</Button>
      </div>
    </Modal>
  </>;
}
