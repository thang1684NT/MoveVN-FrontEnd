import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useTranslation } from "react-i18next";
import { QRCodeSVG } from "qrcode.react";
import type { DisputeOwnerPayment } from "./types";
import { getFormatLocale } from "@/i18n/formatLocale";

export default function OwnerPaymentCard({ payment }: { payment?: DisputeOwnerPayment | null }) {
  const { t } = useTranslation("disputes");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  function copyValue(key: string, value: string) {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(value);
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(current => (current === key ? null : current)), 1800);
  }

  function CopyBtn({ fieldKey, value }: { fieldKey: string; value: string }) {
    const copied = copiedKey === fieldKey;
    return (
      <button
        type="button"
        onClick={() => copyValue(fieldKey, value)}
        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-ui-border-strong bg-surface-card px-2 py-0.5 text-xs font-medium text-text-secondary transition-colors hover:border-primary hover:text-primary"
      >
        {copied ? <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
        <span>{t(copied ? "ownerPayment.copied" : "ownerPayment.copy")}</span>
      </button>
    );
  }

  return <section aria-label={t("ownerPayment.title")} className="space-y-3 rounded-lg border border-primary/25 bg-primary-subtle/50 p-4">
    <h4 className="text-sm font-semibold text-text-primary">{t("ownerPayment.title")}</h4>
    {payment ? <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        {payment.qrCode && <div className="w-fit shrink-0 rounded-lg border border-ui-border bg-white p-2.5"><QRCodeSVG value={payment.qrCode} size={140} marginSize={2} role="img" aria-label={t("ownerPayment.qrAlt")} className="h-auto max-w-full" /></div>}
        <dl className="min-w-0 flex-1 divide-y divide-ui-border text-xs">
          <div className="flex items-center justify-between gap-2 py-1.5"><dt className="text-text-muted">{t("ownerPayment.bank")}</dt><dd className="font-semibold text-text-primary">{payment.bankName}</dd></div>
          <div className="flex items-center justify-between gap-2 py-1.5">
            <dt className="text-text-muted">{t("ownerPayment.account")}</dt>
            <dd className="flex items-center gap-2"><span className="select-all font-mono font-semibold text-text-primary">{payment.bankAccountNumber}</span><CopyBtn fieldKey="account" value={payment.bankAccountNumber} /></dd>
          </div>
          <div className="flex items-center justify-between gap-2 py-1.5"><dt className="text-text-muted">{t("ownerPayment.holder")}</dt><dd className="font-semibold text-text-primary">{payment.bankAccountHolderName}</dd></div>
          <div className="flex items-center justify-between gap-2 py-1.5">
            <dt className="text-text-muted">{t("ownerPayment.amount")}</dt>
            <dd className="flex items-center gap-2"><span className="font-bold tabular-nums text-primary">{payment.amount.toLocaleString(getFormatLocale())}đ</span><CopyBtn fieldKey="amount" value={String(payment.amount)} /></dd>
          </div>
          <div className="flex items-center justify-between gap-2 py-1.5">
            <dt className="text-text-muted">{t("ownerPayment.content")}</dt>
            <dd className="flex min-w-0 items-center gap-2"><span className="truncate select-all font-mono font-semibold text-text-primary">{payment.transferContent}</span><CopyBtn fieldKey="content" value={payment.transferContent} /></dd>
          </div>
        </dl>
      </div>
      {!payment.qrCode && <p className="text-xs text-text-secondary">{t("ownerPayment.noQr")}</p>}
      <p className="text-xs leading-relaxed text-text-secondary">{t("ownerPayment.hint")}</p>
    </> : <p className="text-xs text-text-secondary">{t("ownerPayment.missing")}</p>}
  </section>;
}
