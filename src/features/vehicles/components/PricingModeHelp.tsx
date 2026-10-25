import { HelpCircle } from "lucide-react";

export default function PricingModeHelp() {
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        aria-label="Giải thích hình thức định giá"
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-text-muted transition hover:text-brand-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
      >
        <HelpCircle className="h-4 w-4" />
      </button>
      <span className="pointer-events-none absolute left-1/2 top-7 z-50 hidden w-80 -translate-x-1/2 rounded-lg border border-ui-border bg-surface-card p-3 text-left text-xs font-normal leading-5 text-text-secondary shadow-xl group-hover:block group-focus-within:block">
        <span className="block font-semibold text-text-primary">Tự nhập giá</span>
        <span className="block">Giá cố định do chủ xe đặt và không bị hệ thống tăng/giảm theo nhu cầu, ngày cuối tuần hay ngày lễ.</span>
        <span className="mt-2 block font-semibold text-text-primary">Giá tự động</span>
        <span className="block">
          Chủ xe đặt giá tối thiểu và tối đa. MoveVN tính giá từng ngày trong khung này dựa trên giá cơ sở theo dòng xe/khu vực,
          quy tắc ngày lễ hoặc cuối tuần, tỷ lệ xe đã được đặt trong khu vực và số ngày xe đang rảnh.
        </span>
      </span>
    </span>
  );
}
