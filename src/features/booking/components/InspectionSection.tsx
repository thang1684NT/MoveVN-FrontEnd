import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Camera, Expand, X } from "lucide-react";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import type { InspectionReportResponse } from "@/features/booking/types";

export const INSPECTION_MAX_IMAGES = 12;
const ACCEPTED_IMAGE_TYPES = "image/jpeg,image/png,image/webp";

function formatDateTime(dateStr: string) {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(date);
}

function formatMoney(value: number) {
  return `${new Intl.NumberFormat("vi-VN").format(value)}đ`;
}

/* ------------------------------------------------------------------ */
/* PhotoPicker: chọn ảnh và XEM TRƯỚC NGAY, không cần bấm gửi.         */
/* ------------------------------------------------------------------ */

type PhotoPickerProps = {
  files: File[];
  onChange: (files: File[]) => void;
  label: string;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  max?: number;
};

export function PhotoPicker({ files, onChange, label, hint, required, disabled, max = INSPECTION_MAX_IMAGES }: PhotoPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const previews = useMemo(
    () => files.map((file, index) => ({ file, index, url: URL.createObjectURL(file) })),
    [files],
  );

  useEffect(() => {
    return () => {
      previews.forEach((preview) => URL.revokeObjectURL(preview.url));
    };
  }, [previews]);

  function handleSelect(list: FileList | null) {
    if (!list || disabled) return;
    const accepted = Array.from(list).filter((file) => file.type.startsWith("image/"));
    if (accepted.length === 0) return;
    onChange([...files, ...accepted].slice(0, max));
    if (inputRef.current) inputRef.current.value = "";
  }

  function removeAt(index: number) {
    if (disabled) return;
    onChange(files.filter((_, position) => position !== index));
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
          {label} {required && <span className="text-rose-500">(Bắt buộc)</span>}
        </label>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${files.length > 0 ? "bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-900/30 dark:text-brand-200 dark:ring-brand-800" : "bg-slate-100 text-slate-500 ring-slate-200 dark:bg-neutral-800 dark:text-slate-400 dark:ring-neutral-700"}`}>
          Đã tải lên {files.length}/{max} ảnh
        </span>
      </div>

      <label className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-6 text-center text-sm transition ${disabled ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400 dark:border-neutral-700 dark:bg-neutral-800" : "border-slate-300 bg-white text-slate-600 hover:border-brand-400 hover:bg-brand-50/40 dark:border-neutral-600 dark:bg-neutral-800 dark:text-slate-300 dark:hover:border-brand-500 dark:hover:bg-brand-950/30"}`}>
        <Camera className="mb-2 h-7 w-7 text-brand-600 dark:text-brand-400" />
        <span className="font-semibold text-brand-600 dark:text-brand-300">Bấm để chọn ảnh từ thiết bị</span>
        <span className="mt-1 text-xs text-slate-400">{hint ?? `JPG, PNG, WebP - tối đa ${max} ảnh`}</span>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES}
          multiple
          disabled={disabled}
          className="hidden"
          onChange={(event) => handleSelect(event.target.files)}
        />
      </label>

      {previews.length > 0 && (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3 dark:border-neutral-700 dark:bg-neutral-800/60">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Ảnh sẽ gửi kèm biên bản</p>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange([])}
              className="text-xs font-bold text-rose-600 hover:underline disabled:opacity-40"
            >
              Xóa hết chọn lại
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {previews.map((preview) => (
              <div key={`${preview.file.name}-${preview.file.size}-${preview.index}`} className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-neutral-600">
                <img src={preview.url} alt={`Ảnh ${preview.index + 1}`} className="h-full w-full object-cover" />
                <span className="absolute left-1.5 top-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-bold text-white">
                  {preview.index + 1}
                </span>
                <button
                  type="button"
                  aria-label={`Xóa ảnh ${preview.index + 1}`}
                  disabled={disabled}
                  onClick={() => removeAt(preview.index)}
                  className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white opacity-100 transition hover:bg-rose-600 disabled:opacity-40 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* InspectionReportCard: hiển thị biên bản đã lập, bấm ảnh để xem lớn. */
/* ------------------------------------------------------------------ */

type InspectionReportCardProps = {
  report: InspectionReportResponse;
  title: string;
  photosLabel: string;
  /** Khối lịch sử sửa biên bản (team CheckoutReportHistory) — trang nào cần thì truyền vào. */
  history?: ReactNode;
  children?: ReactNode;
};

export function InspectionReportCard({ report, title, photosLabel, history, children }: InspectionReportCardProps) {
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const confirmed = report.isCustomerConfirmed;

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-neutral-700 dark:bg-neutral-800/50">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3 dark:border-neutral-700">
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${confirmed ? "bg-emerald-500" : "bg-amber-500 animate-pulse"}`} />
          <span className="text-sm font-bold text-slate-900 dark:text-white">{title}</span>
        </div>
        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold shadow-sm ${confirmed ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300" : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"}`}>
          {confirmed ? "Khách đã xác nhận" : "Chờ khách xác nhận"}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-100 bg-white p-3 shadow-sm dark:border-neutral-700 dark:bg-neutral-800">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Số km</p>
          <p className="mt-0.5 text-base font-bold text-slate-800 dark:text-slate-100">{report.odometerKm ?? "-"}{report.odometerKm != null ? " km" : ""}</p>
        </div>
        <div className="rounded-lg border border-slate-100 bg-white p-3 shadow-sm dark:border-neutral-700 dark:bg-neutral-800">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Nhiên liệu</p>
          <p className="mt-0.5 text-base font-bold text-slate-800 dark:text-slate-100">{report.fuelLevel || "-"}</p>
        </div>
        <div className="rounded-lg border border-slate-100 bg-white p-3 shadow-sm dark:border-neutral-700 dark:bg-neutral-800">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Tình trạng</p>
          <p className={`mt-0.5 text-base font-bold ${report.damageNoted ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
            {report.damageNoted ? "Có ghi nhận hư hỏng" : "Không hư hại"}
          </p>
        </div>
        <div className="rounded-lg border border-slate-100 bg-white p-3 shadow-sm dark:border-neutral-700 dark:bg-neutral-800">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Ngày lập</p>
          <p className="mt-0.5 text-base font-bold text-slate-800 dark:text-slate-100">{formatDateTime(report.createdAt)}</p>
        </div>
        {report.actualReturnAt && (
          <div className="rounded-lg border border-slate-100 bg-white p-3 shadow-sm dark:border-neutral-700 dark:bg-neutral-800">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Giờ bàn giao thực tế</p>
            <p className="mt-0.5 text-base font-bold text-slate-800 dark:text-slate-100">{formatDateTime(report.actualReturnAt)}</p>
          </div>
        )}
        {report.lateReturnFee != null && report.lateReturnFee > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 shadow-sm dark:border-amber-800 dark:bg-amber-950/40">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">Phụ phí trả trễ</p>
            <p className="mt-0.5 text-base font-bold text-amber-700 dark:text-amber-300">{formatMoney(report.lateReturnFee)}</p>
          </div>
        )}
      </div>

      {history}

      {report.damageDescription && (
        <div className="rounded-lg border border-slate-100 bg-white p-3.5 shadow-sm dark:border-neutral-700 dark:bg-neutral-800">
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-400">Mô tả tình trạng</p>
          <p className="text-sm text-slate-700 dark:text-slate-200">{report.damageDescription}</p>
        </div>
      )}

      {report.images && report.images.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {photosLabel} ({report.images.length} ảnh)
          </p>
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
            {report.images.map((image, position) => (
              <button
                key={image.id}
                type="button"
                onClick={() => setPreviewIndex(position)}
                className="group relative block aspect-square overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-neutral-600"
                title={`Xem ảnh ${position + 1}`}
              >
                <img
                  src={image.imageUrl}
                  alt={`${photosLabel} ${position + 1}`}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-110"
                />
                <span className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition group-hover:opacity-100">
                  <Expand className="h-4 w-4 text-white" />
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {children}

      {previewIndex !== null && report.images && (
        <ImagePreviewModal
          images={report.images.map((image, position) => ({ url: image.imageUrl, label: `${photosLabel} ${position + 1}` }))}
          index={previewIndex}
          onIndexChange={setPreviewIndex}
          onClose={() => setPreviewIndex(null)}
        />
      )}
    </div>
  );
}
