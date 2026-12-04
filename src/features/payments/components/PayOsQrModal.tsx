import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import Modal from "@/components/common/Modal";
import Button from "@/components/common/Button";
import Alert from "@/components/common/Alert";
import { showToast } from "@/components/common/toastStore";
import { findVietnamBank } from "@/features/owner/data/banks";
import { getFormatLocale } from "@/i18n/formatLocale";
import { checkPaymentStatus, type CreatePaymentLinkResponse } from "../services/paymentService";

export type PayOsQrPayment = CreatePaymentLinkResponse & { title: string };

export default function PayOsQrModal({ payment, onClose, onSettled }: {
  payment: PayOsQrPayment | null;
  onClose: () => void;
  onSettled: () => void;
}) {
  // A new order gets its own request/timer lifecycle, including when reopening.
  return payment ? <PaymentDialog key={payment.orderCode} payment={payment} onClose={onClose} onSettled={onSettled} /> : null;
}

function PaymentDialog({ payment, onClose, onSettled }: {
  payment: PayOsQrPayment; onClose: () => void; onSettled: () => void;
}) {
  const { t } = useTranslation("payments");
  const [now, setNow] = useState(Date.now);
  const [checking, setChecking] = useState(false);
  const [nextCheckAt, setNextCheckAt] = useState(0);
  const [message, setMessage] = useState("");
  const [terminal, setTerminal] = useState(false);
  const callbacks = useRef({ onSettled, t });
  callbacks.current = { onSettled, t };
  const checkNow = useRef<() => void>(() => {});
  const expiresAt = payment.expiredAt ? payment.expiredAt * 1000 : null;
  const expired = expiresAt !== null && now >= expiresAt;
  const seconds = expiresAt === null ? null : Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const bank = findVietnamBank(payment.bin);

  useEffect(() => {
    let disposed = false, inFlight = false, finished = false, lastCheck = 0;
    let timer: number | undefined;
    // Stop automatic requests after a bounded window; manual reconciliation remains available.
    const autoUntil = Math.min(expiresAt ? expiresAt + 5 * 60_000 : Infinity, Date.now() + 35 * 60_000);
    async function check() {
      if (disposed || inFlight || finished) return;
      const cooldown = 5000 - (Date.now() - lastCheck);
      if (cooldown > 0) {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => void check(), cooldown);
        return;
      }
      window.clearTimeout(timer);
      inFlight = true;
      lastCheck = Date.now();
      setChecking(true);
      setNextCheckAt(lastCheck + 5000);
      try {
        const result = await checkPaymentStatus(payment.orderCode);
        if (disposed) return;
        const { t: translate } = callbacks.current;
        if (result.isConfirmed) {
          finished = true;
          showToast({ type: "success", title: translate("toast.successTitle"), message: result.message || translate("qr.success") });
          callbacks.current.onSettled();
        } else if (["Refunded", "PartiallyRefunded"].includes(result.status)) {
          finished = true;
          showToast({ type: "info", title: translate("toast.noticeTitle"), message: result.message || translate("qr.refunded") });
          callbacks.current.onSettled();
        } else if (["Cancelled", "Expired", "Failed", "NotFound"].includes(result.status)) {
          finished = true;
          setTerminal(true);
          setMessage(result.message || translate("polling.expired"));
        } else {
          setMessage(result.message || translate("qr.waiting"));
        }
      } catch {
        if (!disposed) setMessage(callbacks.current.t("polling.checkFailed"));
      } finally {
        inFlight = false;
        if (!disposed) {
          setChecking(false);
          if (!finished && Date.now() < autoUntil) timer = window.setTimeout(() => void check(), 5000);
        }
      }
    }
    checkNow.current = () => { void check(); };
    void check();
    const clock = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { disposed = true; window.clearInterval(clock); window.clearTimeout(timer); };
  }, [payment.orderCode, expiresAt]);

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      showToast({ type: "success", title: t("toast.successTitle"), message: t("qr.copied") });
    } catch { showToast({ type: "error", title: t("toast.errorTitle"), message: t("qr.copyFailed") }); }
  }

  return <Modal isOpen title={payment.title} onClose={onClose} className="sm:max-w-xl">
    <div className="space-y-5">
      <p className="text-sm text-text-secondary">{t("qr.instructions")}</p>
      <div className="text-center">
        <p className="text-sm text-text-muted">{t("qr.amount")}</p>
        <p className="mt-1 text-3xl font-bold text-brand-600">{new Intl.NumberFormat(getFormatLocale(), { style: "currency", currency: "VND" }).format(payment.amount)}</p>
        {payment.qrCode && !expired && !terminal ? <div className="mx-auto mt-4 w-full max-w-[254px] rounded-2xl border border-ui-border bg-white p-4">
          <QRCodeSVG value={payment.qrCode} size={220} level="M" marginSize={4} aria-label={t("qr.codeLabel")} className="h-auto max-w-full" />
        </div> : <div className="mt-4"><Alert variant="warning">{terminal ? message : expired ? t("qr.expired") : t("qr.noQr")}</Alert></div>}
        {seconds !== null && !expired && !terminal && <p className="mt-3 text-sm text-text-secondary">{t("qr.expiresIn", { time: `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}` })}</p>}
      </div>
      <dl className="space-y-3 rounded-xl bg-surface-subtle p-4 text-sm">
        <div className="flex justify-between gap-3"><dt className="text-text-muted">{t("qr.bank")}</dt><dd className="font-semibold">{bank?.shortName ?? payment.bin ?? "PayOS"}</dd></div>
        {payment.accountName && <div className="flex justify-between gap-3"><dt className="shrink-0 text-text-muted">{t("qr.accountName")}</dt><dd className="break-words text-right font-semibold">{payment.accountName}</dd></div>}
        {payment.accountNumber && <div className="flex items-center justify-between gap-3"><dt className="text-text-muted">{t("qr.accountNumber")}</dt><dd className="flex min-w-0 items-center gap-2"><span className="break-all font-semibold">{payment.accountNumber}</span><button type="button" className="ui-icon-button shrink-0" onClick={() => void copy(payment.accountNumber!)} aria-label={t("qr.copyAccount")}><Copy size={16} /></button></dd></div>}
        <div className="flex justify-between gap-3"><dt className="text-text-muted">{t("qr.orderCode")}</dt><dd className="break-all font-semibold">{payment.orderCode}</dd></div>
      </dl>
      <p role="status" className="text-center text-sm text-text-secondary">{message || t("qr.waiting")}</p>
      <Button className="w-full" variant="secondary" disabled={checking || terminal || now < nextCheckAt} onClick={() => checkNow.current()}><RefreshCw size={16} className={checking ? "mr-2 animate-spin" : "mr-2"} />{t("qr.check")}</Button>
      <p className="text-xs text-text-muted">{t("qr.closeNote")}</p>
    </div>
  </Modal>;
}
