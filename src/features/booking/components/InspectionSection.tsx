import { useEffect, useRef, useState, type ReactNode } from "react";
import { Camera, Expand, Loader2, X } from "lucide-react";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import type { InspectionReportResponse } from "@/features/booking/types";
import { formatVietnamDateTime, getServerTimeISO } from "@/services/serverTime";
import { stampInspectionPhoto } from "@/features/booking/utils/photoStamp";

export const INSPECTION_MAX_IMAGES = 12;
const ACCEPTED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

/** Một số trình duyệt di động để trống file.type — đoán theo đuôi file. */
function isAcceptedImage(file: File): boolean {
  if (file.type.startsWith("image/")) return true;
  const name = file.name.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext));
}

function formatDateTime(dateStr: string) {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(date);
}

function formatMoney(value: number) {
  return `${new Intl.NumberFormat("vi-VN").format(value)}đ`;
}

/* ------------------------------------------------------------------ */
/* PhotoPicker: chụp ảnh, đóng dấu giờ chụp, XEM TRƯỚC NGAY.           */
/* ------------------------------------------------------------------ */

export type StampedPhoto = {
  file: File;
  /** ISO 8601 (UTC): EXIF gốc nếu có, không thì giờ server lúc đóng dấu. */
  capturedAt: string;
  previewUrl: string;
};

type PhotoPickerProps = {
  photos: StampedPhoto[];
  onChange: (photos: StampedPhoto[]) => void;
  label: string;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  max?: number;
  /** true = mở thẳng camera (chặn chọn ảnh thư viện trên trình duyệt di động). */
  captureOnly?: boolean;
  /** Dòng tiêu đề in trên watermark, vd "CHECK-IN" / "CHECK-OUT". */
  watermarkKind?: string;
  /** Mã đơn in trên watermark để đối chiếu. */
  bookingCode?: string;
};

/** Giờ chụp gốc trong EXIF (nếu file còn). Ảnh thư viện cũ giữ nguyên giờ cũ. */
async function readExifCaptureTime(file: File): Promise<string | undefined> {
  try {
    const exifr = (await import("exifr")).default;
    const tags = (await exifr.parse(file, ["DateTimeOriginal", "CreateDate", "DateTime"])) as
      | { DateTimeOriginal?: Date; CreateDate?: Date; DateTime?: Date }
      | undefined;
    const date = tags?.DateTimeOriginal ?? tags?.CreateDate ?? tags?.DateTime;
    if (date instanceof Date && !Number.isNaN(date.getTime())) return date.toISOString();
  } catch {
    // File không có EXIF: dùng giờ server bên dưới.
  }
  return undefined;
}

export function PhotoPicker({ photos, onChange, label, hint, required, disabled, max = INSPECTION_MAX_IMAGES, captureOnly = true, watermarkKind = "BIÊN BẢN", bookingCode }: PhotoPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const photosRef = useRef(photos);
  photosRef.current = photos;
  const [stamping, setStamping] = useState(false);
  const [stampError, setStampError] = useState<string | null>(null);

  useEffect(() => {
    const current = photosRef.current;
    return () => {
      current.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
    };
  }, []);

  function removeAt(index: number) {
    if (disabled || stamping) return;
    const removed = photos[index];
    if (removed) URL.revokeObjectURL(removed.previewUrl);
    onChange(photos.filter((_, position) => position !== index));
  }

  function clearAll() {
    if (disabled || stamping) return;
    photos.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
    onChange([]);
  }

  async function handleSelect(list: FileList | null) {
    if (!list || disabled || stamping) return;
    const picked = Array.from(list);
    if (picked.length === 0) return;
    const accepted = picked.filter(isAcceptedImage);
    if (accepted.length === 0) {
      setStampError("Không đọc được file nào. Hãy chụp trực tiếp bằng camera (JPG/PNG/WebP).");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    // Giờ chụp: EXIF gốc nếu còn (ảnh thư viện cũ giữ giờ cũ -> server loại),
    // không thì giờ hệ thống (server). Watermark in đúng giờ đó.
    setStamping(true);
    setStampError(null);
    try {
      const serverIso = await getServerTimeISO();
      const titleLine = `MoveVN${bookingCode ? ` | ${bookingCode}` : ""} | ${watermarkKind}`;
      const stamped: StampedPhoto[] = [];
      let skipped = 0;
      for (const file of accepted) {
        try {
          const capturedAt = (await readExifCaptureTime(file)) ?? serverIso;
          const timeLine = `${formatVietnamDateTime(capturedAt)} (UTC+07:00)`;
          const stampedFile = await stampInspectionPhoto(file, [titleLine, timeLine]);
          stamped.push({ file: stampedFile, capturedAt, previewUrl: URL.createObjectURL(stampedFile) });
        } catch {
          skipped += 1;
        }
      }
      if (stamped.length === 0) {
        setStampError("Không đóng dấu được ảnh. Vui lòng chụp lại bằng camera.");
        return;
      }
      const next = [...photos, ...stamped].slice(0, max);
      stamped.filter((photo) => !next.includes(photo)).forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
      onChange(next);
      if (skipped > 0) {
        setStampError(`${skipped} ảnh lỗi đã được bỏ qua. Chỉ ảnh có watermark ngày giờ mới được giữ lại.`);
      }
    } finally {
      setStamping(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
          {label} {required && <span className="text-rose-500">(Bắt buộc)</span>}
        </label>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${photos.length > 0 ? "bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-900/30 dark:text-brand-200 dark:ring-brand-800" : "bg-slate-100 text-slate-500 ring-slate-200 dark:bg-neutral-800 dark:text-slate-400 dark:ring-neutral-700"}`}>
          Đã tải lên {photos.length}/{max} ảnh
        </span>
      </div>

      <label className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-6 text-center text-sm transition ${(disabled || stamping) ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400 dark:border-neutral-700 dark:bg-neutral-800" : "border-slate-300 bg-white text-slate-600 hover:border-brand-400 hover:bg-brand-50/40 dark:border-neutral-600 dark:bg-neutral-800 dark:text-slate-300 dark:hover:border-brand-500 dark:hover:bg-brand-950/30"}`}>
        {stamping ? <Loader2 className="mb-2 h-7 w-7 animate-spin text-brand-600 dark:text-brand-400" /> : <Camera className="mb-2 h-7 w-7 text-brand-600 dark:text-brand-400" />}
        <span className="font-semibold text-brand-600 dark:text-brand-300">{stamping ? "Đang gắn ngày giờ lên ảnh…" : "Bấm để chụp ảnh bằng camera"}</span>
        <span className="mt-1 text-xs text-slate-400">{hint ?? (captureOnly ? `Chụp trực tiếp, không dùng ảnh thư viện · JPG/PNG/WebP · tối đa ${max} ảnh · tự gắn ngày giờ hệ thống` : `JPG, PNG, WebP - tối đa ${max} ảnh`)}</span>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          capture={captureOnly ? "environment" : undefined}
          multiple
          disabled={disabled || stamping}
          className="hidden"
          onChange={(event) => void handleSelect(event.target.files)}
        />
      </label>
      {stampError && <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">{stampError}</p>}

      {photos.length > 0 && (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3 dark:border-neutral-700 dark:bg-neutral-800/60">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Ảnh sẽ gửi kèm biên bản</p>
            <button
              type="button"
              disabled={disabled || stamping}
              onClick={clearAll}
              className="text-xs font-bold text-rose-600 hover:underline disabled:opacity-40"
            >
              Xóa hết chọn lại
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {photos.map((photo, index) => (
              <div key={`${photo.file.name}-${photo.file.size}-${index}`} className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-neutral-600">
                <img src={photo.previewUrl} alt={`Ảnh ${index + 1}`} className="h-full w-full object-cover" />
                <span className="absolute left-1.5 top-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-bold text-white">
                  {index + 1}
                </span>
                <button
                  type="button"
                  aria-label={`Xóa ảnh ${index + 1}`}
                  disabled={disabled || stamping}
                  onClick={() => removeAt(index)}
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
