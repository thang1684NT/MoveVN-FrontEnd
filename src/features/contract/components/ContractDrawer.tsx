import { createPortal } from "react-dom";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, FileDown, FileSignature, History, X } from "lucide-react";
import Button from "@/components/common/Button";
import { ContractPaper, contractPaperStyles } from "@/features/contract/components/ContractPaper";
import type { ContractAuditLogItem } from "@/features/contract/contractService";
import type { ContractContent } from "@/features/contract/types";
import { getFormatLocale } from "@/i18n/formatLocale";
import useDialogFocus from "@/hooks/useDialogFocus";

type Props = {
  open: boolean;
  title: string;
  content: ContractContent | null;
  canSign: boolean;
  signLoading?: boolean;
  audit: ContractAuditLogItem[];
  auditLoading: boolean;
  onClose: () => void;
  onDownloadPdf: () => void;
  onSign: () => void;
};

const auditActionKeys: Record<string, string> = {
  "Contract.Create": "Create",
  "Contract.SendForSigning": "SendForSigning",
  "Contract.Sign": "Sign",
  "Contract.Extend": "Extend",
  "Contract.Cancel": "Cancel",
  "Contract.Complete": "Complete",
  "Contract.Terminate": "Terminate",
  "Contract.Updated": "Updated",
};

export default function ContractDrawer({ open, title, content, canSign, signLoading = false, audit, auditLoading, onClose, onDownloadPdf, onSign }: Props) {
  const { t, i18n } = useTranslation("contract");
  const [showHistory, setShowHistory] = useState(false);
  const dialogRef = useDialogFocus(open && !!content, onClose);
  const formatTimestamp = (value: string) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "-";
    return new Intl.DateTimeFormat(getFormatLocale(), {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date);
  };
  if (!open || !content) return null;
  return createPortal(
    <div className="fixed inset-0 z-[120]">
      <div className="absolute inset-0 bg-slate-950/60" onClick={onClose} />
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-surface-card shadow-2xl">
          <style>{`${contractPaperStyles}`}</style>
        <div className="flex items-center justify-between gap-3 border-b border-ui-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-text-primary">{title}</h2>
            <p className="text-xs text-text-muted">{t(canSign ? "drawer.scrollHint" : "drawer.readHint")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("drawer.close")}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {i18n.resolvedLanguage === "en" && (
            <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
              {t("legalNote")}
            </p>
          )}
          <ContractPaper content={content} />
          <div className="mt-4 rounded-lg border border-ui-border">
            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-sm font-semibold text-text-primary"
            >
              <span className="inline-flex items-center gap-1.5">
                <History className="h-4 w-4 text-brand-600" />
                {t("drawer.history", { count: audit.length })}
              </span>
              <ChevronDown className={`h-4 w-4 text-text-muted transition-transform ${showHistory ? "rotate-180" : ""}`} />
            </button>
            {showHistory && (
              <div className="border-t border-ui-border px-4 py-3">
                {auditLoading ? (
                  <p className="text-xs text-text-muted">{t("drawer.loading")}</p>
                ) : audit.length === 0 ? (
                  <p className="text-xs text-text-muted">{t("drawer.emptyHistory")}</p>
                ) : (
                  <div className="space-y-2.5">
                    {audit.map((item, index) => (
                      <div key={`${item.contractId}:${item.timestamp}:${item.action}:${item.actorId ?? "system"}:${index}`} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span className="font-bold text-text-primary">
                          {auditActionKeys[item.action] ? t(`auditAction.${auditActionKeys[item.action]}`) : item.action}
                        </span>
                        {item.actorName && <span className="font-semibold text-text-secondary">{item.actorName}</span>}
                        <span className="rounded-full bg-surface-subtle px-2 py-0.5 font-semibold text-text-secondary">
                          {t(`role.${item.actorRole ?? "System"}`, { defaultValue: item.actorRole ?? t("role.System") })}
                        </span>
                        <span className="ml-auto text-text-muted">{formatTimestamp(item.timestamp)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-ui-border bg-surface-card px-5 py-3">
          <Button type="button" variant="secondary" size="sm" onClick={onDownloadPdf}>
            <FileDown className="h-4 w-4" />
            {t("drawer.downloadPdf")}
          </Button>
          {canSign && (
            <Button type="button" variant="warning" size="sm" onClick={onSign} isLoading={signLoading}>
              <FileSignature className="h-4 w-4" />
              {t("drawer.sign")}
            </Button>
          )}
        </div>
      </div>
      </div>
    </div>,
    document.body,
  );
}
