import { FileDown } from "lucide-react";
import Modal from "@/components/common/Modal";
import Button from "@/components/common/Button";
import type { ContractContent, ContractSnapshot } from "@/features/contract/types";

type ContractContentModalProps = {
  content: ContractContent | null;
  onClose: () => void;
};

function formatCurrency(n: number) {
  return new Intl.NumberFormat("vi-VN").format(n) + "đ";
}

function formatDate(value?: string) {
  if (!value) return "-";
  const d = new Date(value);
  return `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getFullYear()}`;
}

function formatDateTime(value?: string) {
  if (!value) return "-";
  const d = new Date(value);
  return `${formatDate(value)} ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}

function SignStatus({ status, signedAt }: { status: string; signedAt?: string }) {
  const isSigned = status === "Signed";
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className={`text-sm font-bold ${isSigned ? "text-emerald-700" : "text-slate-500"}`}>
        {isSigned ? "Đã ký" : "Chưa ký"}
      </p>
      <p className="mt-1 text-xs text-slate-500">
        {isSigned ? `Ngày ký: ${formatDateTime(signedAt)}` : "Chờ xác nhận ký qua OTP gửi email."}
      </p>
    </div>
  );
}

function LawTerms() {
  const items = [
    ["1", "Bên A đồng ý cho Bên B thuê xe theo thông tin và số tiền nêu tại Hợp đồng này đồng thời bàn giao xe đúng hạn, đúng tình trạng đã cam kết."],
    ["2", "Bên B phải thanh toán đầy đủ các khoản tiền cho thuê, tiền đặt cọc theo đúng thời hạn; sử dụng xe đúng mục đích, đúng luật giao thông và chịu mọi chi phí phát sinh trong quá trình sử dụng."],
    ["3", "Thời hạn thuê và giá thuê được ghi tại mục ‘Thời gian thuê’ và ‘Chi phí thuê’. Quá thời hạn trả xe, Bên B phải chịu phí phụ thu theo đúng Quy định phí phụ thu đã chốt trong Hợp đồng."],
    ["4", "Bên B phải bồi thường mọi hư hỏng, tổn thất của xe do lỗi của Bên B theo biên bản kiểm tra xe lúc bàn giao; trường hợp mất mát, tai nạn phải thông báo ngay cho Bên A và cơ quan chức năng."],
    ["5", "Bên B không được tự ý sửa chữa, thay thế linh kiện, cho người khác mượn xe hoặc sử dụng xe vào mục đích phi pháp."],
    ["6", "Khi kết thúc thời hạn thuê, Bên B trả xe đúng thời gian, đúng địa điểm kèm đầy đủ giấy tờ xe; Bên A kiểm tra, lập biên bản bàn giao xe."],
    ["7", "Hai bên có trách nhiệm tuân thủ hợp đồng; bên vi phạm phải chịu mọi chi phí, thiệt hại phát sinh. Các điều khoản chưa ghi trong hợp đồng sẽ được hai bên thương lượng trên tinh thần thiện chí."],
    ["8", "Hợp đồng được lập và ký xác nhận bằng phương thức điện tử thông qua mã OTP xác thực gửi về email của hai bên; hiệu lực pháp lý tương đương hợp đồng có chữ ký trực tiếp."],
  ];
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-slate-700">
      {items.map(([num, text]) => (
        <div key={num} className="flex gap-2.5">
          <span className="shrink-0 font-bold text-slate-900">Điều {num}.</span>
          <span>{text}</span>
        </div>
      ))}
    </div>
  );
}

function Money({ label, value, className = "" }: { label: string; value: number; className?: string }) {
  return (
    <div className={`flex items-center justify-between gap-3 py-1.5 ${className}`}>
      <span className="text-sm text-slate-600">{label}</span>
      <span className="text-sm font-semibold text-slate-900">{formatCurrency(value)}</span>
    </div>
  );
}

function SurchargeTable({ snapshot }: { snapshot: ContractSnapshot | undefined }) {
  const terms = snapshot?.surchargeTerms ?? [];
  if (terms.length === 0) {
    return <p className="text-sm text-slate-500 italic">Không có quy định phí phụ thu nào.</p>;
  }
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-slate-200 text-left text-xs font-bold uppercase tracking-wider text-slate-400">
          <th className="px-2 py-2">Phí</th>
          <th className="px-2 py-2">Cách tính</th>
          <th className="px-2 py-2 text-right">Đơn giá</th>
          <th className="px-2 py-2 text-right">Tối đa</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {terms.map((term, index) => (
          <tr key={index}>
            <td className="px-2 py-2">
              <p className="font-semibold text-slate-900">{term.name}</p>
              <p className="text-xs text-slate-400 uppercase">{term.feeType}</p>
            </td>
            <td className="px-2 py-2 text-slate-600">
              {term.calculationMethod === "Fixed" ? "Cố định" : term.calculationMethod === "PerKm" ? "Theo km" : "Theo giờ"}
              {term.lateGraceHours != null ? ` · miễn trễ ${term.lateGraceHours}h` : ""}
              {term.lateDayThresholdHours != null ? ` · quá ${term.lateDayThresholdHours}h tính +1 ngày` : ""}
            </td>
            <td className="px-2 py-2 text-right font-semibold text-slate-900">{formatCurrency(term.unitPrice)}</td>
            <td className="px-2 py-2 text-right text-slate-700">{term.maxAmount ? formatCurrency(term.maxAmount) : "-"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PricingTable({ snapshot }: { snapshot: ContractSnapshot | undefined }) {
  const days = snapshot?.pricingDetails ?? [];
  if (days.length === 0) {
    return <p className="text-sm text-slate-500 italic">Không có dữ liệu giá theo ngày.</p>;
  }
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-slate-200 text-left text-xs font-bold uppercase tracking-wider text-slate-400">
          <th className="px-2 py-2">Ngày</th>
          <th className="px-2 py-2 text-right">Giá gốc</th>
          <th className="px-2 py-2 text-right">Điều chỉnh</th>
          <th className="px-2 py-2 text-right">Giá chốt</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {days.map((day, index) => (
          <tr key={index}>
            <td className="px-2 py-2 text-slate-700">{formatDate(day.rentalDate)}</td>
            <td className="px-2 py-2 text-right text-slate-600">{formatCurrency(day.basePrice)}</td>
            <td className="px-2 py-2 text-right text-slate-600">
              {day.totalAdjustment >= 0 ? "+" : "\u2212"}
              {formatCurrency(Math.abs(day.totalAdjustment))}
            </td>
            <td className="px-2 py-2 text-right font-semibold text-slate-900">{formatCurrency(day.finalDailyPrice)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-2 text-sm">
      <span className="shrink-0 font-semibold text-slate-500">{label}:</span>
      <span className="text-slate-900">{value || "-"}</span>
    </div>
  );
}

export default function ContractContentModal({ content, onClose }: ContractContentModalProps) {
  if (!content) {
    return null;
  }

  const snapshot = content.data;
  const signMethod = content.signMethod === "OTP" ? "Xác thực qua OTP email" : content.signMethod;

  return (
    <Modal isOpen onClose={onClose} title={`Hợp đồng ${content.contractNumber} · v${content.version}`} className="max-w-3xl">
      <style>
        {`
          @media print {
            body * { visibility: hidden; }
            #contract-print-area, #contract-print-area * { visibility: visible; }
            #contract-print-area { position: absolute; left: 0; top: 0; width: 100%; }
            #contract-print-area .no-print { display: none !important; }
          }
        `}
      </style>

      <div id="contract-print-area" className="space-y-6">
        <div className="flex items-center justify-between gap-3 no-print pb-1">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Đóng
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => window.print()}
          >
            <FileDown className="h-4 w-4" />
            Tải PDF / In
          </Button>
        </div>

        <div className="border rounded-xl overflow-hidden">
          <div className="bg-slate-900 px-6 py-5 text-center">
            <p className="text-[11px] uppercase tracking-[0.3em] text-slate-400">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
            <p className="text-xs text-slate-500 mt-1">Độc lập - Tự do - Hạnh phúc</p>
            <h1 className="mt-4 text-lg font-extrabold text-white">HỢP ĐỒNG CHO THUÊ XE</h1>
            <p className="mt-1 text-sm text-slate-300">
              Số: {content.contractNumber} (v{content.version})
            </p>
            <p className="text-xs text-slate-400 mt-1">Mã đơn: {snapshot?.bookingCode ?? "-"}</p>
          </div>

          <div className="p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="rounded-lg border border-slate-200 p-4">
                <p className="text-sm font-bold text-slate-900 mb-3">BÊN CHO THUÊ (Bên A)</p>
                <div className="space-y-1.5">
                  <Row label="Họ tên" value={snapshot?.owner.fullName} />
                  <Row label="SĐT" value={snapshot?.owner.phone} />
                  <Row label="Email" value={snapshot?.owner.email} />
                  <Row label="Số CCCD" value={snapshot?.owner.nationalId} />
                  <Row label="Địa chỉ" value={snapshot?.owner.address} />
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-4">
                <p className="text-sm font-bold text-slate-900 mb-3">BÊN THUÊ XE (Bên B)</p>
                <div className="space-y-1.5">
                  <Row label="Họ tên" value={snapshot?.customer.fullName} />
                  <Row label="SĐT" value={snapshot?.customer.phone} />
                  <Row label="Email" value={snapshot?.customer.email} />
                  <Row label="Số CCCD" value={snapshot?.customer.nationalId} />
                  <Row label="Địa chỉ" value={snapshot?.customer.address} />
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <p className="text-sm font-bold text-slate-900 mb-3">PHƯƠNG TIỆN</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
                <Row label="Xe" value={`${snapshot?.vehicle.brand} ${snapshot?.vehicle.model}${snapshot?.vehicle.variant ? ` ${snapshot.vehicle.variant}` : ""}`} />
                <Row label="Loại xe" value={snapshot?.vehicle.vehicleType} />
                <Row label="Biển số" value={snapshot?.vehicle.licensePlate} />
                <Row label="Năm sản xuất" value={snapshot?.vehicle.year} />
                <Row label="Địa chỉ xe" value={snapshot?.vehicle.address} />
                <Row label="Giá thuê / ngày" value={snapshot?.vehicle.pricePerDay ? formatCurrency(snapshot.vehicle.pricePerDay) : undefined} />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <p className="text-sm font-bold text-slate-900 mb-3">THỜI GIAN THUÊ</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
                <Row label="Nhận xe" value={formatDateTime(snapshot?.schedule.startDate)} />
                <Row label="Trả xe" value={formatDateTime(snapshot?.schedule.endDate)} />
                <Row label="Số ngày" value={snapshot?.schedule.totalDays} />
                <Row label="Địa điểm nhận" value={snapshot?.schedule.pickupAddress} />
                <Row label="Địa điểm trả" value={snapshot?.schedule.returnAddress} />
                <Row label="Ghi chú" value={snapshot?.schedule.customerNote} />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <p className="text-sm font-bold text-slate-900 mb-2">CHI PHÍ THUÊ</p>
              <Money label="Tổng tiền thuê xe (giá gốc)" value={snapshot?.money.basePrice ?? 0} />
              <Money label="Phí nền tảng MoveVN" value={snapshot?.money.platformFee ?? 0} />
              <Money label="Khuyến mãi" value={-(snapshot?.money.promotionDiscount ?? 0)} />
              <div className="border-t border-dashed border-slate-200 mt-1 pt-2">
                <Money label="Tổng cộng" value={snapshot?.money.totalAmount ?? 0} className="text-base" />
              </div>
              <div className="mt-2 space-y-1.5">
                <Money label="Tiền đặt cọc" value={snapshot?.money.depositAmount ?? 0} />
                <Money label="Tiền cọc bảo hiểm/tài sản" value={snapshot?.money.securityDepositAmount ?? 0} />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <p className="text-sm font-bold text-slate-900 mb-2">QUY ĐỊNH PHÍ PHỤ THU (chốt tại thời điểm đặt xe)</p>
              <SurchargeTable snapshot={snapshot} />
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <p className="text-sm font-bold text-slate-900 mb-2">CHI TIẾT GIÁ THEO NGÀY</p>
              <PricingTable snapshot={snapshot} />
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <p className="text-sm font-bold text-slate-900 mb-3">ĐIỀU KHOẢN HỢP ĐỒNG</p>
              <LawTerms />
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <p className="text-sm font-bold text-slate-900 mb-3">KÝ XÁC NHẬN ({signMethod})</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SignStatus status={content.ownerSignStatus} signedAt={content.ownerSignedAt} />
                <SignStatus status={content.customerSignStatus} signedAt={content.customerSignedAt} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}