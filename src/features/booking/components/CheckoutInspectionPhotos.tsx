import { Camera, Columns2 } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import type { CheckInOutImageResponse } from "../types";
import InspectionComparison from "./InspectionComparison";
import InspectionImageGallery from "./InspectionImageGallery";
import "./inspectionPhotos.css";

export default function CheckoutInspectionPhotos({ before, after }: {
  before: CheckInOutImageResponse[];
  after: CheckInOutImageResponse[];
}) {
  const { t } = useTranslation("booking");
  const id = useId();
  const [view, setView] = useState<"gallery" | "comparison">("gallery");
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const canCompare = before.length > 0;
  const modes = [
    { value: "gallery", icon: Camera, label: t("inspection.photos.returnPhotos") },
    { value: "comparison", icon: Columns2, label: t("inspection.photos.compare") },
  ] as const;

  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") next = 1 - index;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = 1;
    else return;
    event.preventDefault();
    setView(modes[next].value);
    tabs.current[next]?.focus();
  }

  if (!after.length) return null;

  return <section className="checkout-inspection-photos" data-handover-section="photos" aria-labelledby={`${id}-title`}>
    <header className="inspection-photos-heading">
      <div>
        <h3 id={`${id}-title`}>{t("inspection.checkOutPhotos")}</h3>
        <p>{t("inspection.photos.hint")}</p>
      </div>
      <span className="inspection-photos-count">{t("inspection.comparison.count", { count: after.length })}</span>
    </header>
    {canCompare && <div className="inspection-photos-tabs" role="tablist" aria-label={t("inspection.photos.modes")}>
      {modes.map(({ value, icon: Icon, label }, index) => <button key={value} ref={element => { tabs.current[index] = element; }}
        id={`${id}-${value}-tab`} type="button" role="tab" aria-selected={view === value} aria-controls={`${id}-${value}-panel`}
        tabIndex={view === value ? 0 : -1} onClick={() => setView(value)} onKeyDown={event => navigateTabs(event, index)}>
        <Icon size={15} aria-hidden="true" /><span>{label}</span>
      </button>)}
    </div>}
    <div id={`${id}-gallery-panel`} className="inspection-photos-panel" role={canCompare ? "tabpanel" : undefined}
      aria-labelledby={canCompare ? `${id}-gallery-tab` : undefined} hidden={canCompare && view !== "gallery"} tabIndex={canCompare ? 0 : undefined}>
      <InspectionImageGallery images={after} />
    </div>
    {canCompare && <div id={`${id}-comparison-panel`} className="inspection-photos-panel" role="tabpanel"
      aria-labelledby={`${id}-comparison-tab`} hidden={view !== "comparison"} tabIndex={0}>
      <InspectionComparison before={before} after={after} embedded />
    </div>}
  </section>;
}
