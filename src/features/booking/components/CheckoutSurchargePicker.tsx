import type { BookingResponse, CheckoutSurchargeSelection } from "../types";
import { selectableSurcharges, surchargeAmount, surchargeUnit } from "../checkoutSurcharges";
import { useTranslation } from "react-i18next";
import { getFormatLocale } from "@/i18n/formatLocale";

const fmt = (value: number) => new Intl.NumberFormat(getFormatLocale()).format(value);

export default function CheckoutSurchargePicker({ booking, value, onChange, disabled = false }: {
  booking: BookingResponse; value: CheckoutSurchargeSelection[]; onChange: (value: CheckoutSurchargeSelection[]) => void; disabled?: boolean;
}) {
  const { t } = useTranslation("booking");
  const terms = selectableSurcharges(booking);
  const update = (id: number, patch: Partial<CheckoutSurchargeSelection>) => onChange(value.map(s => s.termId === id ? { ...s, ...patch } : s));
  return <fieldset disabled={disabled} className="space-y-3 rounded border p-3">
    <legend className="px-1 font-semibold">{t("checkout.pickerLegend")}</legend>
    <p className="text-xs text-text-muted">{t("checkout.pickerHint")}</p>
    {!terms.length && <p className="text-sm text-text-muted">{t("checkout.pickerNoTerms")}</p>}
    {terms.map(term => {
      const selected = value.find(s => s.termId === term.id);
      return <div key={term.id} className="space-y-2">
        <label className="flex items-start gap-2"><input type="checkbox" checked={!!selected} onChange={e => onChange(e.target.checked ? [...value, { termId: term.id, quantity: 1, note: "" }] : value.filter(s => s.termId !== term.id))} /><span>{term.name} · {fmt(term.unitPrice)}đ/{surchargeUnit(term.calculationMethod)}{term.maxAmount != null ? ` · ${t("checkout.pickerMax", { amount: `${fmt(term.maxAmount)}đ` })}` : ""}</span></label>
        {selected && <div className="ml-5 space-y-2">
          <label className="block">{t("checkout.pickerQuantity", { unit: surchargeUnit(term.calculationMethod) })}<input aria-label={t("checkout.pickerQuantityAria", { name: term.name })} type="number" min={term.calculationMethod === "Fixed" ? "1" : "0.01"} step={term.calculationMethod === "Fixed" ? "1" : "0.01"} value={Number.isFinite(selected.quantity) ? selected.quantity : ""} onChange={e => update(term.id, { quantity: e.target.value === "" ? NaN : Number(e.target.value) })} className="block w-full rounded border p-2" /></label>
          <label className="block">{t("checkout.pickerReason")}<textarea aria-label={t("checkout.pickerReasonAria", { name: term.name })} required maxLength={1000} value={selected.note} onChange={e => update(term.id, { note: e.target.value })} className="block w-full rounded border p-2" /></label>
          <p className="font-semibold">{t("checkout.pickerSubtotal", { name: term.name, amount: `${Number.isFinite(selected.quantity) && selected.quantity > 0 ? fmt(surchargeAmount(term, selected.quantity)) : "—"}đ` })}</p>
        </div>}
      </div>;
    })}
  </fieldset>;
}
