import { useState } from "react";
import { Camera, Check, CircleCheck, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import InspectionPhotoDialog from "./InspectionPhotoDialog";
import InspectionComparison from "./InspectionComparison";
import { inspectionAngles, missingInspectionAngles, MAX_INSPECTION_PHOTOS, type PhotoCategory } from "../inspectionGuide";
import type { useInspectionPhotoUploads } from "../useInspectionPhotoUploads";
import type { CheckInOutImageResponse } from "../types";
import InspectionAngleIllustration from "./InspectionAngleIllustration";

export default function InspectionGuide({ upload, vehicleType, references = [], disabled, damageNoted }: {
  upload: ReturnType<typeof useInspectionPhotoUploads>; vehicleType?: string | null;
  references?: CheckInOutImageResponse[]; disabled: boolean; damageNoted: boolean;
}) {
  const { t } = useTranslation("bookingGuide");
  const [selected, setSelected] = useState<{ category: PhotoCategory; id?: number } | null>(null);
  const [photoGroup, setPhotoGroup] = useState<"outside" | "inside">("outside");
  const angles = inspectionAngles(vehicleType);
  const recorded = angles.length - missingInspectionAngles(vehicleType, upload.photos).length;
  const selectedPhoto = selected?.id == null ? undefined : upload.photos.find(photo => photo.id === selected.id);
  return <section className="handover-photo-guide space-y-4" aria-label={t("title")}>
    <h3 className="sr-only">{t("title")}</h3>
    <div className="handover-photo-status">
      <p aria-live="polite"><strong>{recorded}/{angles.length}</strong> {t("booking:handover.recordedAngles")}<span className="handover-photo-limit"> · {upload.photos.length}/{MAX_INSPECTION_PHOTOS} {t("booking:handover.photoUnit")}</span></p>
      <details className="handover-photo-help"><summary>{t("booking:handover.photoHelp")}</summary><p>{t("intro")}</p></details>
      <div className="handover-photo-track" role="progressbar" aria-label={t("title")} aria-valuemin={0} aria-valuemax={angles.length} aria-valuenow={recorded}><i style={{ width: `${recorded / angles.length * 100}%` }} /></div>
    </div>
    <div className="handover-photo-tabs" role="group" aria-label={t("title")}>
      <button type="button" aria-pressed={photoGroup === "outside"} onClick={() => setPhotoGroup("outside")}>{t("booking:handover.outsidePhotos")}</button>
      <button type="button" aria-pressed={photoGroup === "inside"} onClick={() => setPhotoGroup("inside")}>{t(vehicleType === "Car" ? "booking:handover.insidePhotos" : "booking:handover.dashboardPhotos")} · {t("booking:handover.angleCount", { count: angles.length - 8 })}</button>
    </div>
    <div className="handover-photo-grid grid gap-3 md:grid-cols-2">{angles.map(category => {
      const photo = upload.photos.find(item => item.photoCategory === category);
      const original = references.find(item => item.photoCategory === category);
      return <div key={category} hidden={photoGroup === "inside" ? !["Dashboard", "Interior"].includes(category) : ["Dashboard", "Interior"].includes(category)} className={`handover-photo-tile ${photo ? "is-filled " : ""}`}>
        <button type="button" className="handover-photo-open" title={t(`hints.${category}`)} aria-haspopup="dialog" aria-label={t(photo ? "editAngle" : "addAngle", { angle: t(`labels.${category}`) })} onClick={() => setSelected({ category, id: photo?.id })}>
          <span className="handover-angle-preview">{photo ? <img src={photo.url} alt={t(`labels.${category}`)} /> : <InspectionAngleIllustration category={category} vehicleType={vehicleType} />}{photo ? <span className="handover-photo-check"><Check size={13} aria-hidden="true" /></span> : null}{original ? <span className="handover-photo-reference-tag">{t("referenceAvailable")}</span> : null}</span>
          <span className="handover-photo-label"><span>{t(`labels.${category}`)}</span>{photo ? <CircleCheck size={14} aria-hidden="true" /> : <Camera size={14} aria-hidden="true" />}</span>
        </button>
        {photo?.error ? <p role="alert" className="handover-photo-tile-error">{photo.error}</p> : null}
      </div>;
    })}</div>
    <div className="handover-photo-extra">
      <div><h4>{t("extraDescription", { damage: damageNoted ? t("extraDamage") : "" })}</h4><p>{t("extraLimit", { count: MAX_INSPECTION_PHOTOS })}</p></div>
      <div className="handover-photo-extra-actions">
        {damageNoted ? <button type="button" className="handover-photo-add" disabled={disabled || upload.preparing || upload.photos.length >= MAX_INSPECTION_PHOTOS} aria-haspopup="dialog" onClick={() => setSelected({ category: "Damage" })}><Plus size={16} aria-hidden="true" />{t("addDamage")}</button> : null}
        <button type="button" className="handover-photo-add" disabled={disabled || upload.preparing || upload.photos.length >= MAX_INSPECTION_PHOTOS} aria-haspopup="dialog" onClick={() => setSelected({ category: "Other" })}><Plus size={16} aria-hidden="true" />{t("addExtra")}</button>
      </div>
    </div>
    {upload.photos.some(photo => !angles.some(angle => angle === photo.photoCategory)) ? <div className="handover-photo-grid handover-photo-extra-grid">{upload.photos.filter(photo => !angles.some(angle => angle === photo.photoCategory)).map((photo, index) => <div className="handover-photo-tile is-filled" key={photo.id}><button type="button" className="handover-photo-open" aria-haspopup="dialog" aria-label={t("view", { index: index + 1 })} onClick={() => setSelected({ category: photo.photoCategory ?? "Other", id: photo.id })}><span className="handover-angle-preview"><img src={photo.url} alt={t(`labels.${photo.photoCategory ?? "Other"}`)} /><span className="handover-photo-check"><Check size={13} aria-hidden="true" /></span></span><span className="handover-photo-label"><span>{t(`labels.${photo.photoCategory ?? "Other"}`)} {index + 1}</span><CircleCheck size={14} aria-hidden="true" /></span></button>{photo.error ? <p role="alert" className="handover-photo-tile-error">{photo.error}</p> : null}</div>)}</div> : null}
    {references.length > 0 ? <InspectionComparison before={references} after={upload.photos.map(photo => ({ id: photo.id, imageUrl: photo.url, photoCategory: photo.photoCategory }))} /> : null}
    {selected ? <InspectionPhotoDialog key={`${selected.category}-${selected.id ?? "new"}`} category={selected.category} photo={selectedPhoto} reference={references.find(photo => photo.photoCategory === selected.category)?.imageUrl} vehicleType={vehicleType} disabled={disabled || upload.preparing} remaining={selectedPhoto ? 1 : MAX_INSPECTION_PHOTOS - upload.photos.length} onSelect={files => upload.select(files, selected.category, selected.id)} onRemove={() => { if (selected.id != null) upload.remove(selected.id); }} onClose={() => setSelected(null)} /> : null}
  </section>;
}
