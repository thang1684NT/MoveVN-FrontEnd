import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import { showToast } from "@/components/common/toastStore";
import { getFormatLocale } from "@/i18n/formatLocale";
import { acceptLatePickup } from "../bookingService";
import type { BookingResponse } from "../types";

const ACCEPT_WINDOW_HOURS = 24;

function formatDateTime(dateStr: string) {
  const d = new Date(dateStr);
  return `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getFullYear()} ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat(getFormatLocale()).format(n) + "đ";
}

export default function LatePickupWaitCard({ booking, hasCheckIn, onUpdated }: {
  booking: BookingResponse; hasCheckIn: boolean; onUpdated: (booking: BookingResponse) => void;
}) {
  const { t } = useTranslation("booking");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const now = Date.now();
  const startMs = new Date(booking.startDate).getTime();
  if (!["Approved", "DepositPaid"].includes(booking.status) || hasCheckIn) return null;
  if (now < startMs - ACCEPT_WINDOW_HOURS * 3600_000) return null;

  async function accept() {
    if (busy) return;
    setBusy(true);
    try {
      onUpdated(await acceptLatePickup(booking.id));
      setOpen(false);
      showToast({ type: "success", title: t("latePickup.registeredToastTitle"), message: t("latePickup.registeredToastMessage") });
    } catch (error: any) {
      showToast({ type: "error", title: t("latePickup.registerFailedToastTitle"), message: error?.response?.data?.errors?.[0] ?? error?.response?.data?.message ?? t("latePickup.registerFailedFallback") });
    } finally { setBusy(false); }
  }

  if (booking.latePickupCompensatedAt) {
    return <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
      <p className="font-semibold">{t("latePickup.compensatedTitle")}</p>
      <p className="mt-1">
        <Trans
          ns="booking"
          i18nKey="latePickup.compensatedBody"
          values={{ hours: booking.latePickupCompensationHours, amount: formatCurrency(booking.latePickupCompensationAmount), date: formatDateTime(booking.endDate) }}
          components={{ b: <b /> }}
        />
      </p>
    </div>;
  }

  if (booking.latePickupAcceptedAt) {
    return <div className="rounded-md border border-sky-200 bg-sky-50 p-4 text-sm text-sky-800">
      <p className="font-semibold">{t("latePickup.acceptedTitle")}</p>
      <p className="mt-1">{t("latePickup.acceptedBody")}</p>
    </div>;
  }

  if (booking.hasLatePickupRisk !== true) return null;

  return <>
    <div className="space-y-3 rounded-md border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm">
        <Trans ns="booking" i18nKey="latePickup.offerBody" components={{ b: <b /> }} />
      </p>
      <Button variant="primary" onClick={() => setOpen(true)}>{t("latePickup.acceptWait")}</Button>
    </div>
    <Modal isOpen={open} onClose={() => { if (!busy) setOpen(false); }} title={t("latePickup.acceptModalTitle")}>
      <div className="space-y-4">
        <p>{t("latePickup.acceptModalBody")}</p>
        <p className="text-sm text-text-muted">{t("latePickup.acceptModalHint")}</p>
        <Button variant="primary" onClick={accept} isLoading={busy}>{t("latePickup.acceptConfirm")}</Button>
      </div>
    </Modal>
  </>;
}
