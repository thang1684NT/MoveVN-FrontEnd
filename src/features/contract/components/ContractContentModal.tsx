import { useTranslation } from "react-i18next";
import { FileDown } from "lucide-react";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import { ContractPaper, contractPaperStyles } from "@/features/contract/components/ContractPaper";
import type { ContractContent } from "@/features/contract/types";

type Props = {
  content: ContractContent | null;
  onClose: () => void;
  onDownloadPdf: (id: number) => void;
};

export default function ContractContentModal({ content, onClose, onDownloadPdf }: Props) {
  const { t, i18n } = useTranslation("contract");
  if (!content) return null;

  return (
    <Modal isOpen onClose={onClose} title={t("contentModal.title", { number: content.contractNumber, version: content.version })} className="max-w-5xl" backdropBlur={false}>
      <style>{`${contractPaperStyles}.contract-article{content-visibility:auto;contain-intrinsic-size:auto 400px}@media print{.contract-article{content-visibility:visible;contain-intrinsic-size:none}}`}</style>
      <div className="mb-3 flex justify-end gap-2 print:hidden">
        <Button type="button" variant="secondary" size="sm" onClick={onClose}>{t("contentModal.close")}</Button>
        <Button type="button" variant="secondary" size="sm" onClick={() => onDownloadPdf(content.id)}><FileDown className="h-4 w-4" />{t("contentModal.downloadPdf")}</Button>
        <Button type="button" variant="primary" size="sm" onClick={() => window.print()}><FileDown className="h-4 w-4" />{t("contentModal.print")}</Button>
      </div>
      {i18n.resolvedLanguage === "en" && (
        <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
          {t("legalNote")}
        </p>
      )}
      <ContractPaper content={content} />
    </Modal>
  );
}
