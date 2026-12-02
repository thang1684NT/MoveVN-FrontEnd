import { Camera, ClipboardCheck, ShieldCheck } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { getFormatLocale } from "@/i18n/formatLocale";
import { selectableSurcharges, surchargeAmount } from "../checkoutSurcharges";
import type { BookingResponse, CheckoutSurchargeSelection } from "../types";
import type { InspectionUploadPhoto } from "../useInspectionPhotoUploads";
import MileageFeePreview from "./MileageFeePreview";

export type HandoverStep = 1 | 2 | 3;

export function HandoverPanelHeading({ type, draft, step }: { type: "CheckIn" | "CheckOut"; draft: boolean; step: HandoverStep }) {
  const { t } = useTranslation("booking");
  const checkout = type === "CheckOut";
  const Icon = !draft ? ClipboardCheck : step === 2 ? Camera : step === 3 ? ShieldCheck : ClipboardCheck;
  const title = !draft ? t(checkout ? "inspection.checkOutTitle" : "inspection.checkInTitle")
    : t(step === 1 ? checkout ? "handover.returnCondition" : "handover.pickupCondition" : step === 2 ? "handover.photoTitle" : "handover.reviewTitle");
  const hint = !draft || step === 1 ? t(checkout ? "handover.checkoutPanelHint" : "handover.checkinPanelHint")
    : t(step === 2 ? "handover.photoHint" : "handover.reviewHint");
  return <div className="handover-panel-title"><Icon aria-hidden="true" /><div><h2>{title}</h2><p>{hint}</p></div></div>;
}

/** Panels remain mounted so changing steps never discards photo or field state. */
export function HandoverStage({ active, children }: { active: boolean; children: ReactNode }) {
  return <div className="handover-stage" hidden={!active}>{children}</div>;
}

export function HandoverDraftFooter({ step, onStepChange, busy, children }: {
  step: HandoverStep; onStepChange: (step: HandoverStep) => void; busy: boolean; children: ReactNode;
}) {
  const { t } = useTranslation("booking");
  return <div className="handover-draft-footer">
    <div className="handover-draft-back">{step > 1 ? <Button variant="secondary" disabled={busy} onClick={() => onStepChange((step - 1) as HandoverStep)}>{t("handover.previous")}</Button>
      : <span><ShieldCheck size={14} aria-hidden="true" />{t("handover.sharedInspection")}</span>}</div>
    {step < 3 && <Button disabled={busy} onClick={() => onStepChange((step + 1) as HandoverStep)}>{t(step === 1 ? "handover.nextPhotos" : "handover.nextReview")}</Button>}
    <div className="handover-draft-submit" hidden={step !== 3}>{children}</div>
  </div>;
}

/** Local preview of the existing form values. Sending still uses the original page handler. */
export function HandoverDraftReview({ booking, odometer, fuel, damage, description, photos, onEdit, initialKm, returnAt, surcharges = [] }: {
  booking: BookingResponse; odometer: string; fuel: string; damage: boolean; description: string;
  photos: InspectionUploadPhoto[]; onEdit: (step: HandoverStep) => void;
  initialKm?: number; returnAt?: string; surcharges?: CheckoutSurchargeSelection[];
}) {
  const { t } = useTranslation("booking");
  const [viewing, setViewing] = useState<string | null>(null);
  const terms = selectableSurcharges(booking);
  return <div className="handover-draft-review">
    <section><div className="handover-review-heading"><h3>{t("handover.condition")}</h3><button type="button" onClick={() => onEdit(1)}>{t("handover.edit")}</button></div>
      <dl className="handover-review-stats"><div><dt>{t("inspection.odometer")}</dt><dd>{odometer ? `${new Intl.NumberFormat(getFormatLocale()).format(Number(odometer))} km` : "—"}</dd></div>
        <div><dt>{t("inspection.fuel")}</dt><dd>{fuel || "—"}</dd></div><div><dt>{t("inspection.damageStatus")}</dt><dd>{t(damage ? "inspection.damageRecorded" : "inspection.noDamage")}</dd></div></dl>
      {description && <p className="handover-review-description">{description}</p>}
      {returnAt && <p className="handover-review-description">{t("inspection.actualReturnAt")}: {Number.isFinite(new Date(returnAt).getTime()) ? new Date(returnAt).toLocaleString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric", hourCycle: "h23" }) : returnAt}</p>}
    </section>
    <section><div className="handover-review-heading"><h3>{t("handover.photoCount", { count: photos.length })}</h3><button type="button" onClick={() => onEdit(2)}>{t("handover.edit")}</button></div>
      {photos.length ? <div className="handover-review-thumbnails">{photos.map(photo => <button key={photo.id} type="button" onClick={() => setViewing(photo.url)} aria-label={t("handover.viewDraftPhoto", { name: photo.name })}><img src={photo.url} alt={photo.name} /></button>)}</div>
        : <p className="handover-review-description">{t("handover.noDraftPhotos")}</p>}
    </section>
    {returnAt && <section><div className="handover-review-heading"><h3>{t("inspection.summary.surchargeSectionTitle")}</h3><button type="button" onClick={() => onEdit(1)}>{t("handover.edit")}</button></div>
      <MileageFeePreview booking={booking} initialKm={initialKm} finalKm={odometer} />
      {surcharges.map(selection => { const term = terms.find(item => item.id === selection.termId); return term ? <div className="handover-review-fee" key={selection.termId}><div><strong>{term.name} × {selection.quantity}</strong><p>{selection.note}</p></div><span>{Number.isFinite(selection.quantity) ? `${new Intl.NumberFormat(getFormatLocale()).format(surchargeAmount(term, selection.quantity))}đ` : "—"}</span></div> : null; })}
      <p className="handover-review-description">{t("handover.feeReviewNote")}</p>
    </section>}
    {viewing && <ImagePreviewModal src={viewing} onClose={() => setViewing(null)} />}
  </div>;
}

export function HandoverPreviousReport({ collapsed, children }: { collapsed: boolean; children: ReactNode }) {
  const { t } = useTranslation("booking");
  return collapsed ? <details className="handover-previous-report"><summary>{t("handover.previousReport")}</summary>{children}</details> : <>{children}</>;
}
