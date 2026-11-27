import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ImagePreviewModal from "./ImagePreviewModal";

export default function FilePhotoPreview({ files, onRemove, disabled }: { files: File[]; onRemove: (index: number) => void; disabled?: boolean }) {
  const { t } = useTranslation("bookingGuide");
  const [selected, setSelected] = useState<string | null>(null);
  const photos = useMemo(() => files.map(file => ({ file, url: URL.createObjectURL(file) })), [files]);
  useEffect(() => () => { photos.forEach(photo => URL.revokeObjectURL(photo.url)); }, [photos]);
  useEffect(() => { setSelected(null); }, [files]);
  return <><div className="flex flex-wrap gap-3">{photos.map((photo, index) => <div key={photo.url} className="w-32 space-y-1">
    <button type="button" className="block w-full" aria-label={t("view", { index: index + 1 })} onClick={() => setSelected(photo.url)}>
      <img src={photo.url} alt={photo.file.name} className="h-28 w-full rounded-lg border border-ui-border object-contain" />
    </button>
    <p className="truncate text-xs text-text-secondary">{photo.file.name}</p>
    <button type="button" disabled={disabled} onClick={() => onRemove(index)} className="min-h-11 text-xs text-red-700">{t("remove", { index: index + 1 })}</button>
  </div>)}</div>{selected ? <ImagePreviewModal src={selected} onClose={() => setSelected(null)} /> : null}</>;
}
