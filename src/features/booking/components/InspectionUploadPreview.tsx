import type { InspectionUploadPhoto } from "../useInspectionPhotoUploads";

export default function InspectionUploadPreview({ photos, onRemove, disabled }: {
  photos: InspectionUploadPhoto[]; onRemove: (id: number) => void; disabled?: boolean;
}) {
  if (!photos.length) return null;
  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label="Ảnh đã chọn">
    {photos.map((photo, index) => <figure key={photo.id} className="overflow-hidden rounded-lg border border-ui-border bg-surface-card">
      <a href={photo.url} target="_blank" rel="noreferrer" aria-label={`Phóng to ảnh đã chọn ${index + 1}`}>
        <img src={photo.url} alt={`Ảnh đã chọn ${index + 1}`} className="block aspect-[4/3] w-full bg-surface-subtle object-contain" />
      </a>
      <figcaption className="space-y-1 p-3 text-xs">
        <p className="break-all text-text-secondary">{photo.name}</p>
        <p role={photo.error ? "alert" : "status"} className={photo.error ? "text-red-700" : "text-text-secondary"}>
          {photo.error ?? (photo.prepared ? "Đã gắn watermark · Bấm ảnh để phóng to" : "Đang gắn watermark…")}
        </p>
        <button type="button" disabled={disabled} onClick={() => onRemove(photo.id)} aria-label={`Xóa ảnh đã chọn ${index + 1}`} className="font-semibold text-red-700 disabled:opacity-50">Xóa ảnh</button>
      </figcaption>
    </figure>)}
  </div>;
}
