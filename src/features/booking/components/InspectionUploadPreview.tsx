import { useTranslation } from "react-i18next";
import type { InspectionUploadPhoto } from "../useInspectionPhotoUploads";

export default function InspectionUploadPreview({ photos, onRemove, disabled }: {
  photos: InspectionUploadPhoto[]; onRemove: (id: number) => void; disabled?: boolean;
}) {
  const { t } = useTranslation("booking");
  if (!photos.length) return null;
  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label={t("inspection.upload.selectedPhotosAria")}>
    {photos.map((photo, index) => <figure key={photo.id} className="overflow-hidden rounded-lg border border-ui-border bg-surface-card">
      <a href={photo.url} target="_blank" rel="noreferrer" aria-label={t("inspection.upload.zoomAria", { index: index + 1 })}>
        <img src={photo.url} alt={t("inspection.upload.alt", { index: index + 1 })} className="block aspect-[4/3] w-full bg-surface-subtle object-contain" />
      </a>
      <figcaption className="space-y-1 p-3 text-xs">
        <p className="break-all text-text-secondary">{photo.name}</p>
        <p role={photo.error ? "alert" : "status"} className={photo.error ? "text-red-700" : "text-text-secondary"}>
          {photo.error ?? (photo.prepared ? t("inspection.upload.watermarked") : t("inspection.upload.watermarking"))}
        </p>
        <button type="button" disabled={disabled} onClick={() => onRemove(photo.id)} aria-label={t("inspection.upload.removeAria", { index: index + 1 })} className="font-semibold text-red-700 disabled:opacity-50">{t("inspection.upload.remove")}</button>
      </figcaption>
    </figure>)}
  </div>;
}
