import { memo, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import { getBookingById } from "@/features/booking/bookingService";
import type { BookingResponse } from "@/features/booking/types";
import ContractSection from "@/features/contract/components/ContractSection";

function DisputeBookingDocuments({ bookingId }: { bookingId: number }) {
  const { t } = useTranslation("disputes");
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setBooking(null);
    setFailed(false);
    void getBookingById(bookingId).then(result => {
      if (result?.id !== bookingId) throw new Error("Booking response does not match the requested booking.");
      if (active) setBooking(result);
    })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [bookingId, attempt]);

  if (failed) return <section className="space-y-3 rounded-xl border border-ui-border p-5" aria-label={t("detail.contractTitle")}>
    <p role="alert" className="text-sm text-text-secondary">{t("documents.loadFailed")}</p>
    <Button variant="secondary" size="sm" onClick={() => setAttempt(value => value + 1)}>{t("documents.retry")}</Button>
  </section>;
  if (!booking) return <div role="status" aria-label={t("documents.loading")} className="h-32 rounded-xl bg-surface-base motion-safe:animate-pulse"><span className="sr-only">{t("documents.loading")}</span></div>;
  return <div className="dispute-documents"><ContractSection key={booking.id} booking={booking} readOnly /></div>;
}

export default memo(DisputeBookingDocuments);
