import type { BookingResponse } from "../types";
import { useTranslation } from "react-i18next";
import { getFormatLocale } from "@/i18n/formatLocale";
import { mileagePreview } from "../mileagePreview";

const fmt = (value: number) => new Intl.NumberFormat(getFormatLocale()).format(value);

export default function MileageFeePreview({ booking, initialKm, finalKm }: { booking: BookingResponse; initialKm?: number; finalKm: string }) {
  const { t } = useTranslation("booking");
  const value = mileagePreview(booking, initialKm, finalKm);
  if (!value) return <p className="text-xs text-text-muted">{t("checkout.mileageNoTerm")}</p>;
  if (!value.valid)
    return <p className="text-sm text-amber-700">{t("checkout.mileageInvalid")}</p>;
  const { travelled, included, excess, fee, unitPrice } = value;
  return <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-900" aria-label={t("checkout.mileageAria")}>
    <p>{t("checkout.mileageOdometer", { start: fmt(initialKm!), end: fmt(Number(finalKm)) })}</p>
    <p>{t("checkout.mileageTravelled", { travelled: fmt(travelled), included: fmt(included), excess: fmt(excess) })}</p>
    <p className="font-semibold">{t("checkout.mileageFee", { fee: `${fmt(fee)}đ`, unit: `${fmt(unitPrice)}đ` })}</p>
    <p className="text-xs">{t("checkout.mileageNote")}</p>
  </div>;
}
