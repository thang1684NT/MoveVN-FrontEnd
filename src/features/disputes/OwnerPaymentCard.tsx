import { useTranslation } from "react-i18next";
import { QRCodeSVG } from "qrcode.react";
import type { DisputeOwnerPayment } from "./types";
import { getFormatLocale } from "@/i18n/formatLocale";

export default function OwnerPaymentCard({ payment }: { payment?: DisputeOwnerPayment | null }) {
  const { t } = useTranslation("disputes");
  return <section aria-label={t("ownerPayment.title")} className="space-y-3 rounded-md border border-ui-border-strong bg-surface-card p-4">
    <h4 className="font-semibold">{t("ownerPayment.title")}</h4>
    {payment ? <>
      {payment.qrCode && <div className="w-fit max-w-full rounded-md bg-white p-3"><QRCodeSVG value={payment.qrCode} size={180} marginSize={2} role="img" aria-label={t("ownerPayment.qrAlt")} className="h-auto max-w-full" /></div>}
      <dl className="space-y-2 break-words text-sm">
        <div><dt className="text-text-muted">{t("ownerPayment.bank")}</dt><dd>{payment.bankName}</dd></div>
        <div><dt className="text-text-muted">{t("ownerPayment.account")}</dt><dd className="select-all font-mono">{payment.bankAccountNumber}</dd></div>
        <div><dt className="text-text-muted">{t("ownerPayment.holder")}</dt><dd>{payment.bankAccountHolderName}</dd></div>
        <div><dt className="text-text-muted">{t("ownerPayment.amount")}</dt><dd>{payment.amount.toLocaleString(getFormatLocale())}đ</dd></div>
        <div><dt className="text-text-muted">{t("ownerPayment.content")}</dt><dd className="select-all font-mono">{payment.transferContent}</dd></div>
      </dl>
      {!payment.qrCode && <p className="text-sm text-text-secondary">{t("ownerPayment.noQr")}</p>}
      <p className="text-sm text-text-secondary">{t("ownerPayment.hint")}</p>
    </> : <p className="text-sm text-text-secondary">{t("ownerPayment.missing")}</p>}
  </section>;
}
