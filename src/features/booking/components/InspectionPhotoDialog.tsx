import { useEffect, useRef, useState } from "react";
import { Trash2, Columns2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import Modal from "@/components/common/Modal";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import InspectionCamera from "./InspectionCamera";
import InspectionComparison from "./InspectionComparison";
import InspectionAngleIllustration from "./InspectionAngleIllustration";
import type { PhotoCategory } from "../inspectionGuide";
import type { InspectionUploadPhoto } from "../useInspectionPhotoUploads";

export default function InspectionPhotoDialog({ category, photo, reference, vehicleType, disabled, remaining, onSelect, onRemove, onClose }: {
  category: PhotoCategory; photo?: InspectionUploadPhoto; reference?: string; vehicleType?: string | null;
  disabled: boolean; remaining: number; onSelect: (files: File[]) => Promise<void>; onRemove: () => void; onClose: () => void;
}) {
  const { t } = useTranslation("bookingGuide");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [comparing, setComparing] = useState(false);
  const active = useRef(true);
  const selecting = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  function close() {
    if (!active.current || selecting.current) return;
    active.current = false;
    onClose();
  }
  async function select(files: File[]) {
    // Encoding can finish after this dialog was closed or another angle was opened.
    if (!active.current || selecting.current || !files.length) return;
    selecting.current = true;
    setBusy(true);
    try {
      await onSelect(files);
      if (active.current) { active.current = false; onClose(); }
    } finally {
      selecting.current = false;
      if (active.current) setBusy(false);
    }
  }
  return <>
    <Modal isOpen title={t(`labels.${category}`)} onClose={close} className="handover-photo-dialog">
      <p className="handover-photo-dialog-guidance">{t(`hints.${category}`)}</p>
      <InspectionCamera inline single hasPhoto={!!photo} disabled={disabled || busy} remaining={remaining} onCapture={select}
        placeholder={photo ? <button type="button" className="handover-photo-enlarge" aria-label={t("booking:inspection.upload.zoomAria", { index: 1 })} onClick={() => setPreview(photo.url)}><img src={photo.url} alt={t(`labels.${category}`)} /></button> : <InspectionAngleIllustration category={category} vehicleType={vehicleType} />} />
      <p className="handover-photo-dialog-guidance">{t("cameraOnly")}</p>
      {photo ? <div className="handover-photo-file-status">
        <p className="handover-photo-filename">{photo.name}</p>
        <p role={photo.error ? "alert" : "status"} className={photo.error ? "handover-camera-error" : ""}>{photo.error ?? t(photo.prepared ? "booking:inspection.upload.watermarked" : "booking:inspection.upload.watermarking")}</p>
      </div> : null}
      {reference ? <button type="button" className="handover-photo-compare" onClick={() => setComparing(true)}><Columns2 size={16} aria-hidden="true" />{t("booking:inspection.comparison.title")}</button> : null}
      {photo ? <button type="button" className="handover-photo-remove" disabled={disabled || busy} aria-label={t("booking:inspection.upload.removeAria", { index: 1 })} onClick={() => { onRemove(); close(); }}><Trash2 size={15} aria-hidden="true" />{t("booking:inspection.upload.remove")}</button> : null}
    </Modal>
    {preview ? <ImagePreviewModal src={preview} title={t(`labels.${category}`)} onClose={() => setPreview(null)} /> : null}
    {comparing && reference ? <Modal isOpen title={t("booking:inspection.comparison.title")} onClose={() => setComparing(false)} className="max-w-4xl">
      <InspectionComparison before={[{ id: "reference", imageUrl: reference, photoCategory: category }]} after={photo ? [{ id: photo.id, imageUrl: photo.url, photoCategory: category }] : []} />
    </Modal> : null}
  </>;
}
