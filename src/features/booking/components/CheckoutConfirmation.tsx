import { useEffect, useState } from "react";
import Modal from "@/components/common/Modal";
import Button from "@/components/common/Button";
import type { BookingResponse, InspectionReportResponse } from "../types";
import InspectionFinancialSummary from "./InspectionFinancialSummary";
import CheckoutPaymentChoice from "./CheckoutPaymentChoice";

export default function CheckoutConfirmation({ booking, report, busy, onClose, onConfirm }: {
  booking: BookingResponse; report: InspectionReportResponse | null; busy: boolean; onClose: () => void;
  onConfirm: (report: InspectionReportResponse, paymentMethod: "Wallet" | "External") => void;
}) {
  const [returned, setReturned] = useState(false);
  const [method, setMethod] = useState<"Wallet" | "External" | null>(null);
  useEffect(() => { setReturned(false); setMethod(null); }, [report?.id, report?.version]);
  const hasSurcharges = (report?.pendingSurchargeAmount ?? ((report?.lateReturnFee ?? 0) + (report?.excessMileageFee ?? 0) + (report?.additionalSurcharges ?? []).reduce((sum, fee) => sum + fee.amount, 0))) > 0;
  return <Modal isOpen={!!report} title={returned ? "Bước 2 · Thanh toán phụ thu" : "Bước 1 · Xác nhận bàn giao xe"} onClose={() => { if (!busy) onClose(); }}>
    {report && <div className="space-y-4">
      <p className="text-sm text-text-secondary">Biên bản trả xe · Phiên bản {report.version ?? 1}. Chỉ xác nhận khi bạn đã bàn giao xe và đồng ý với giờ trả, số km, nhiên liệu, tình trạng xe và phụ thu trong biên bản.</p>
      <InspectionFinancialSummary booking={booking} report={report} />
      {returned && <CheckoutPaymentChoice value={method} onChange={setMethod} disabled={busy} />}
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" disabled={busy} onClick={onClose}>Xem lại biên bản</Button>
        {returned ? <Button isLoading={busy} disabled={!method} onClick={() => { if (method) onConfirm(report, method); }}>Đồng ý và xác nhận trả xe</Button>
          : <Button disabled={busy} onClick={() => hasSurcharges ? setReturned(true) : onConfirm(report, "Wallet")}>{hasSurcharges ? "Tôi đã bàn giao xe · Tiếp tục" : "Tôi đã bàn giao xe · Xác nhận"}</Button>}
      </div>
      <p className="text-xs text-text-muted">Chủ xe xác nhận nhận lại xe để hoàn tất chuyến. Xác nhận nhận tiền phụ thu là thao tác riêng; tiền thuê không gộp vào phụ thu.</p>
    </div>}
  </Modal>;
}
