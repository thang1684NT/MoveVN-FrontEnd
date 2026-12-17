import FilePhotoPreview from "@/components/common/FilePhotoPreview";
import { FileText, Info } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import DisputeSelect from "./DisputeSelect";
import { showToast } from "@/components/common/toastStore";
import { validProofFiles } from "./disputeEvidence";

export type TrafficFineForm = {
  noticeNumber: string; issuingAuthority: string; licensePlate: string; violationAt: string;
  dueAt: string; amount: string; paymentMode: "CustomerPaysAuthority" | "ReimburseOwner"; ownerPaidAt: string;
};
export const emptyTrafficFineForm: TrafficFineForm = {
  noticeNumber: "", issuingAuthority: "", licensePlate: "", violationAt: "", dueAt: "", amount: "",
  paymentMode: "CustomerPaysAuthority", ownerPaidAt: "",
};

export default function TrafficFineCreateFields({ value, onChange, owner, receipts, onReceipts }: {
  value: TrafficFineForm; onChange: (v: TrafficFineForm) => void; owner: boolean; receipts: File[]; onReceipts: (files: File[]) => void;
}) {
  const { t } = useTranslation("disputes");
  const headingId = useId();
  const paymentModes = [{ value: "CustomerPaysAuthority", label: t("createTrafficFine.paymentModeCustomer") }];
  if (owner) paymentModes.push({ value: "ReimburseOwner", label: t("createTrafficFine.paymentModeReimburse") });

  function addReceipts(fileInput: HTMLInputElement) {
    const selected = Array.from(fileInput.files ?? []);
    fileInput.value = "";
    if (!selected.length) return;
    const combined = [...receipts, ...selected];
    if (!validProofFiles(combined)) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: t("toast.invalidImagesLimitMessage") });
      return;
    }
    onReceipts(combined);
  }

  const field = (key: keyof TrafficFineForm, label: string, type = "text", maxLength?: number) => (
    <label className="dispute-create-field">
      {label}
      <input required type={type} value={value[key]} maxLength={maxLength} min={type === "number" ? 1 : undefined} step={type === "number" ? 1 : undefined}
        onChange={event => onChange({ ...value, [key]: event.target.value })} />
    </label>
  );

  return (
    <section className="dispute-create-fine" aria-labelledby={headingId}>
      <h4 id={headingId}><FileText aria-hidden="true" />{t("createTrafficFine.legend")}</h4>
      <div className="dispute-create-fine-grid">
        {field("noticeNumber", t("trafficFine.noticeNumber"), "text", 100)}
        {field("issuingAuthority", t("trafficFine.issuingAuthority"), "text", 200)}
        {field("licensePlate", t("trafficFine.licensePlate"), "text", 32)}
        {field("amount", t("createTrafficFine.amountLabel"), "number")}
        {field("violationAt", t("createTrafficFine.violationAtLabel"), "datetime-local")}
        {field("dueAt", t("trafficFine.dueAt"), "date")}
      </div>
      <DisputeSelect label={t("createTrafficFine.paymentModeLabel")} value={value.paymentMode} options={paymentModes}
        onChange={paymentMode => onChange({ ...value, paymentMode: paymentMode as TrafficFineForm["paymentMode"] })} />
      {value.paymentMode === "ReimburseOwner" && (
        <div className="dispute-create-fine-receipt">
          {field("ownerPaidAt", t("createTrafficFine.ownerPaidAtLabel"), "datetime-local")}
          <label className="dispute-create-field">
            {t("createTrafficFine.receiptLabel")}
            <input required={!receipts.length} type="file" multiple accept="image/jpeg,image/png,image/webp" className="dispute-evidence-upload"
              onChange={event => addReceipts(event.currentTarget)} />
          </label>
          <p className="text-xs text-text-muted">{t("createTrafficFine.receiptCount", { count: receipts.length })}</p>
          <FilePhotoPreview files={receipts} onRemove={index => onReceipts(receipts.filter((_, i) => i !== index))} />
        </div>
      )}
      <p className="dispute-create-fine-hint"><Info aria-hidden="true" />{t("createTrafficFine.noticeHint")}</p>
    </section>
  );
}
