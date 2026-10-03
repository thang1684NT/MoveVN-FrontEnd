import { createPortal } from "react-dom";
import { FileDown, FileSignature, X } from "lucide-react";
import Button from "@/components/common/Button";
import { ContractPaper, contractPaperStyles } from "@/features/contract/components/ContractPaper";
import type { ContractContent } from "@/features/contract/types";

type Props = {
  open: boolean;
  title: string;
  content: ContractContent | null;
  canSign: boolean;
  onClose: () => void;
  onDownloadPdf: () => void;
  onSign: () => void;
};

export default function ContractDrawer({ open, title, content, canSign, onClose, onDownloadPdf, onSign }: Props) {
  if (!open || !content) return null;
  return createPortal(
    <div className="fixed inset-0 z-[90]">
      <div className="absolute inset-0 bg-slate-950/60" onClick={onClose} />
      <aside className="absolute inset-y-0 right-0 flex w-full flex-col bg-white shadow-2xl sm:w-1/2">
        <style>{`${contractPaperStyles}`}</style>
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900">{title}</h2>
            <p className="text-xs text-slate-500">Kéo xuống để đọc toàn bộ hợp đồng rồi ký</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <ContractPaper content={content} />
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-white px-5 py-3">
          <Button type="button" variant="secondary" size="sm" onClick={onDownloadPdf}>
            <FileDown className="h-4 w-4" />
            Tải PDF
          </Button>
          {canSign && (
            <Button type="button" variant="warning" size="sm" onClick={onSign}>
              <FileSignature className="h-4 w-4" />
              Ký hợp đồng
            </Button>
          )}
        </div>
      </aside>
    </div>,
    document.body,
  );
}
