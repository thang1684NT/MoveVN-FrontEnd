import { ChevronLeft, ChevronRight, ImageOff, Maximize2 } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { inspectionComparison, type ComparisonPhoto } from "../inspectionComparison";
import "./inspectionPhotos.css";

type Side = "before" | "after";

export default function InspectionComparison({ before, after, embedded = false }: {
  before: ComparisonPhoto[];
  after: ComparisonPhoto[];
  embedded?: boolean;
}) {
  const { t } = useTranslation("booking");
  const id = useId();
  const groups = inspectionComparison(before, after);
  const [selected, setSelected] = useState<string>();
  const [indices, setIndices] = useState({ before: 0, after: 0 });
  const [preview, setPreview] = useState<Side>();
  const current = groups.find(group => group.category === selected) ?? groups[0];
  if (!current) return null;
  const angle = t(`inspection.comparison.angles.${current.category}`);
  const photoIndex = (side: Side) => Math.max(0, Math.min(indices[side], current[side].length - 1));
  const selectPhoto = (side: Side, index: number) => setIndices(value => ({ ...value, [side]: index }));

  return <section className={`inspection-comparison${embedded ? " is-embedded" : ""}`} aria-label={t("inspection.comparison.title")}>
    <div className={embedded ? "sr-only" : "inspection-comparison-heading"}>
      <h3>{t("inspection.comparison.title")}</h3>
      <p>{t("inspection.comparison.hint")}</p>
    </div>
    <div className="inspection-comparison-toolbar">
      <label htmlFor={`${id}-angle`}>{t("inspection.comparison.angle")}</label>
      <select id={`${id}-angle`} value={current.category} onChange={event => {
        setSelected(event.target.value);
        setIndices({ before: 0, after: 0 });
      }}>
        {groups.map(group => <option key={group.category} value={group.category}>{t(`inspection.comparison.angles.${group.category}`)}</option>)}
      </select>
    </div>
    <div className="inspection-comparison-grid">
      {(["before", "after"] as const).map(side => {
        const photos = current[side];
        const index = photoIndex(side);
        const photo = photos[index];
        const sideLabel = t(`inspection.comparison.${side}`);
        return <div key={side} className={`inspection-comparison-side is-${side}`}>
          <div className="inspection-comparison-label"><h4>{sideLabel}</h4><span>{t("inspection.comparison.count", { count: photos.length })}</span></div>
          {photo ? <button type="button" className="inspection-comparison-image" onClick={() => setPreview(side)}
            aria-label={`${t("inspection.comparison.zoom")} · ${sideLabel} · ${angle}`}>
            <img src={photo.imageUrl} alt={`${sideLabel} · ${angle}`} />
            <span className="inspection-comparison-zoom" aria-hidden="true"><Maximize2 size={15} /></span>
          </button> : <div className="inspection-comparison-missing"><ImageOff size={22} aria-hidden="true" /><p>{t("inspection.comparison.missing")}</p></div>}
          {photos.length > 1 && <div className="inspection-comparison-pagination">
            <button type="button" disabled={index === 0} onClick={() => selectPhoto(side, index - 1)} aria-label={t("inspection.comparison.previous", { side: sideLabel })}><ChevronLeft size={16} aria-hidden="true" /></button>
            <span aria-live="polite">{index + 1} / {photos.length}</span>
            <button type="button" disabled={index === photos.length - 1} onClick={() => selectPhoto(side, index + 1)} aria-label={t("inspection.comparison.next", { side: sideLabel })}><ChevronRight size={16} aria-hidden="true" /></button>
          </div>}
        </div>;
      })}
    </div>
    {preview && <ImagePreviewModal images={current[preview].map(photo => ({ url: photo.imageUrl, label: `${t(`inspection.comparison.${preview}`)} · ${angle}` }))}
      index={photoIndex(preview)} onIndexChange={index => selectPhoto(preview, index)} onClose={() => setPreview(undefined)} />}
  </section>;
}
