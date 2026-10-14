import { createPortal } from "react-dom";
import { useState } from "react";
import { ChevronDown, FileDown, FileSignature, History, X } from "lucide-react";
import Button from "@/components/common/Button";
import { ContractPaper, contractPaperStyles } from "@/features/contract/components/ContractPaper";
import type { ContractAuditLogItem } from "@/features/contract/contractService";
import type { ContractContent } from "@/features/contract/types";
import { formatVietnameseDateTime } from "@/utils/formatDate";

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

const auditActionLabels: Record<string, string> = {
  "Contract.Create": "Đã tạo hợp đồng",
  "Contract.SendForSigning": "Đã gửi để ký",
  "Contract.Sign": "Đã ký",
  "Contract.Extend": "Đã gia hạn",
  "Contract.Cancel": "Đã hủy",
  "Contract.Complete": "Đã hoàn tất",
  "Contract.Terminate": "Đã chấm dứt",
  "Contract.Updated": "Đã cập nhật",
};

const roleLabels: Record<string, string> = {
  Owner: "Chủ xe",
  Customer: "Khách hàng",
  Staff: "Nhân viên",
  Admin: "Quản trị",
  System: "Hệ thống",
};

export default function ContractDrawer({ open, title, content, canSign, signLoading = false, audit, auditLoading, onClose, onDownloadPdf, onSign }: Props) {
  const [showHistory, setShowHistory] = useState(false);
  if (!open || !content) return null;
  return createPortal(
    <div className="fixed inset-0 z-[90]">
      <div className="absolute inset-0 bg-slate-950/60" onClick={onClose} />
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <aside className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-xl bg-white shadow-2xl">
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
          <div className="mt-4 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800"
            >
              <span className="inline-flex items-center gap-1.5">
                <History className="h-4 w-4 text-brand-600" />
                Lịch sử hợp đồng ({audit.length})
              </span>
              <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${showHistory ? "rotate-180" : ""}`} />
            </button>
            {showHistory && (
              <div className="border-t border-slate-100 px-4 py-3">
                {auditLoading ? (
                  <p className="text-xs text-slate-400">Đang tải...</p>
                ) : audit.length === 0 ? (
                  <p className="text-xs text-slate-400">Chưa có lịch sử.</p>
                ) : (
                  <div className="space-y-2.5">
                    {audit.map((item, index) => (
                      <div key={`${item.contractId}:${item.timestamp}:${item.action}:${item.actorId ?? "system"}:${index}`} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span className="font-bold text-slate-900">{auditActionLabels[item.action] ?? item.action}</span>
                        {item.actorName && <span className="font-semibold text-slate-700">{item.actorName}</span>}
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                          {roleLabels[item.actorRole ?? ""] ?? item.actorRole ?? "Hệ thống"}
                        </span>
                        <span className="ml-auto text-slate-400">{formatVietnameseDateTime(item.timestamp)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-white px-5 py-3">
          <Button type="button" variant="secondary" size="sm" onClick={onDownloadPdf}>
            <FileDown className="h-4 w-4" />
            Tải PDF
          </Button>
          {canSign && (
            <Button type="button" variant="warning" size="sm" onClick={onSign} isLoading={signLoading}>
              <FileSignature className="h-4 w-4" />
              Ký hợp đồng
            </Button>
          )}
        </div>
      </aside>
      </div>
    </div>,
    document.body,
  );
}
