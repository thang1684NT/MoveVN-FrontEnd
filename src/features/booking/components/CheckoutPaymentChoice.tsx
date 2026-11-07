import { useTranslation } from "react-i18next";
import type { CheckoutPaymentMethod } from "../types";
export default function CheckoutPaymentChoice({ value, onChange, disabled }: { value: CheckoutPaymentMethod | null; onChange: (value: CheckoutPaymentMethod) => void; disabled?: boolean }) {
  const { t } = useTranslation("booking");
  return <fieldset disabled={disabled} className="space-y-2 rounded border p-3 text-sm">
    <legend className="px-1 font-semibold">{t("checkout.paymentLegend")}</legend>
    <label className="flex items-center gap-2"><input type="radio" name="checkout-payment" checked={value === "Wallet"} onChange={() => onChange("Wallet")} />{t("checkout.paymentWallet")}</label>
    <label className="flex items-center gap-2"><input type="radio" name="checkout-payment" checked={value === "External"} onChange={() => onChange("External")} />{t("checkout.paymentExternal")}</label>
    <p className="text-xs text-text-secondary">{!value ? t("checkout.paymentHintNone") : value === "Wallet" ? t("checkout.paymentHintWallet") : t("checkout.paymentHintExternal")}</p>
  </fieldset>;
}
