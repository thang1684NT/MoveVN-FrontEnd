import type { BookingResponse } from "../types";
import { useTranslation } from "react-i18next";
import { getFormatLocale } from "@/i18n/formatLocale";

const fmt = (value: number) => new Intl.NumberFormat(getFormatLocale()).format(value);

export default function MileageFeePreview({ booking, initialKm, finalKm }: { booking: BookingResponse; initialKm?: number; finalKm: string }) {
  const { t } = useTranslation("booking");
  const term = booking.surchargeTerms.find(t => t.feeType === "ExcessMileage");
  if (!term) return <p className="text-xs text-text-muted">{t("checkout.mileageNoTerm")}</p>;
  const included = (term.includedKm ?? 0) * (term.allowanceScope === "PerDay" ? Math.max(booking.totalDays, 1) : 1);
  if (initialKm == null || !/^\d+$/.test(finalKm) || Number(finalKm) < initialKm)
    return <p className="text-sm text-amber-700">{t("checkout.mileageInvalid")}</p>;
  const travelled = Number(finalKm) - initialKm;
  const excess = Math.max(travelled - included, 0);
  const fee = Math.round(Math.min(excess * term.unitPrice, term.maxAmount ?? Infinity));
  return <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-900" aria-label={t("checkout.mileageAria")}>
    <p>{t("checkout.mileageOdometer", { start: fmt(initialKm), end: fmt(Number(finalKm)) })}</p>
    <p>{t("checkout.mileageTravelled", { travelled: fmt(travelled), included: fmt(included), excess: fmt(excess) })}</p>
    <p className="font-semibold">{t("checkout.mileageFee", { fee: `${fmt(fee)}đ`, unit: `${fmt(term.unitPrice)}đ` })}</p>
    <p className="text-xs">{t("checkout.mileageNote")}</p>
  </div>;
}
