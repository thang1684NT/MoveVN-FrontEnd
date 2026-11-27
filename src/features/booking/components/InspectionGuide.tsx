import { useState } from "react";
import { useTranslation } from "react-i18next";
import InspectionCamera from "./InspectionCamera";
import InspectionUploadPreview from "./InspectionUploadPreview";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { inspectionAngles, missingInspectionAngles, MAX_INSPECTION_PHOTOS, type PhotoCategory } from "../inspectionGuide";
import type { useInspectionPhotoUploads } from "../useInspectionPhotoUploads";
import type { CheckInOutImageResponse } from "../types";

export default function InspectionGuide({ upload, vehicleType, references = [], disabled, damageNoted }: {
  upload: ReturnType<typeof useInspectionPhotoUploads>; vehicleType?: string | null;
  references?: CheckInOutImageResponse[]; disabled: boolean; damageNoted: boolean;
}) {
  const { t } = useTranslation("bookingGuide");
  const [skipped, setSkipped] = useState<string[]>([]);
  const [reference, setReference] = useState<string | null>(null);
  const angles = inspectionAngles(vehicleType);
  function controls(category: PhotoCategory, replaceId?: number) {
    const remaining = replaceId == null ? MAX_INSPECTION_PHOTOS - upload.photos.length : 1;
    return <div className="flex flex-wrap items-center gap-3">
      <InspectionCamera single title={t(`labels.${category}`)} guidance={t(`hints.${category}`)} disabled={disabled || upload.preparing} remaining={remaining} onCapture={files => upload.select(files, category, replaceId)} />
      <label className={`rounded-lg border border-ui-border px-3 py-2 text-sm ${disabled || upload.preparing || remaining <= 0 ? "opacity-50" : "cursor-pointer"}`}>
        {replaceId == null ? t("choose") : t("replace")}
        <input type="file" className="sr-only" aria-label={`${t("choose")} · ${t(`labels.${category}`)}`} accept="image/jpeg,image/png,image/webp"
          multiple={category === "Other" || category === "Damage"} disabled={disabled || upload.preparing || remaining <= 0}
          onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ""; void upload.select(files, category, replaceId); }} />
      </label>
    </div>;
  }
  return <section className="space-y-4" aria-label={t("title")}>
    <h3 className="font-semibold text-text-primary">{t("title")}</h3>
    <p className="text-sm text-text-secondary">{t("intro")}</p>
    <p aria-live="polite" className="text-sm font-semibold text-brand-700">{t("progress", { done: angles.length - missingInspectionAngles(vehicleType, upload.photos).length, total: angles.length, count: upload.photos.length })}</p>
    <div className="grid gap-3 md:grid-cols-2">{angles.map(category => {
      const photo = upload.photos.find(item => item.photoCategory === category);
      const original = references.find(item => item.photoCategory === category);
      return <div key={category} className="space-y-3 rounded-xl border border-ui-border bg-surface-card p-3">
        <h4 className="text-sm font-semibold text-text-primary">{t(`labels.${category}`)}{photo ? " ✓" : skipped.includes(category) ? ` · ${t("skipped")}` : ""}</h4>
        <p className="text-xs text-text-secondary">{t(`hints.${category}`)}</p>
        {original ? <button type="button" onClick={() => setReference(original.imageUrl)} className="text-left text-xs text-brand-700"><img src={original.imageUrl} alt={t(`labels.${category}`)} className="mb-1 h-20 w-28 rounded object-contain" />{t("reference")}</button> : null}
        {photo ? <InspectionUploadPreview photos={[photo]} onRemove={upload.remove} disabled={disabled} /> : null}
        {controls(category, photo?.id)}
        {!photo ? <button type="button" disabled={disabled} onClick={() => setSkipped(values => values.includes(category) ? values.filter(value => value !== category) : [...values, category])} className="min-h-11 text-sm text-text-secondary">{t("skip")}</button> : null}
      </div>;
    })}</div>
    <h4 className="text-sm font-semibold text-text-primary">{t("additional")}</h4>
    {damageNoted ? <><p className="text-sm text-text-secondary">{t("damageHint")}</p>{controls("Damage")}</> : null}
    {controls("Other")}
    <InspectionUploadPreview photos={upload.photos.filter(photo => !angles.some(angle => angle === photo.photoCategory))} onRemove={upload.remove} disabled={disabled} />
    {reference ? <ImagePreviewModal src={reference} onClose={() => setReference(null)} /> : null}
  </section>;
}
