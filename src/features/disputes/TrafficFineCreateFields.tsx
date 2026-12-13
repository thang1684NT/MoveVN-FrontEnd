import FilePhotoPreview from "@/components/common/FilePhotoPreview";
import { useTranslation } from "react-i18next";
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

  const field = (key: keyof TrafficFineForm, label: string, type = "text", maxLength?: number) => <label className="block text-sm">{label}
    <input required type={type} value={value[key]} maxLength={maxLength} min={type === "number" ? 1 : undefined} step={type === "number" ? 1 : undefined}
      onChange={e => onChange({ ...value, [key]: e.target.value })} className="mt-1 w-full rounded-md border border-ui-border-strong p-2" /></label>;
  return <fieldset className="space-y-3 rounded-md border border-sky-200 bg-sky-50/40 p-4"><legend className="px-2 font-semibold">{t("createTrafficFine.legend")}</legend>
    <div className="grid gap-3 sm:grid-cols-2">{field("noticeNumber", t("trafficFine.noticeNumber"), "text", 100)}{field("issuingAuthority", t("trafficFine.issuingAuthority"), "text", 200)}
      {field("licensePlate", t("trafficFine.licensePlate"), "text", 32)}{field("amount", t("createTrafficFine.amountLabel"), "number")}
      {field("violationAt", t("createTrafficFine.violationAtLabel"), "datetime-local")}{field("dueAt", t("trafficFine.dueAt"), "date")}</div>
    <label className="block text-sm">{t("createTrafficFine.paymentModeLabel")}<select value={value.paymentMode} onChange={e => onChange({ ...value, paymentMode: e.target.value as TrafficFineForm["paymentMode"] })} className="mt-1 w-full rounded-md border border-ui-border-strong p-2">
      <option value="CustomerPaysAuthority">{t("createTrafficFine.paymentModeCustomer")}</option>{owner && <option value="ReimburseOwner">{t("createTrafficFine.paymentModeReimburse")}</option>}</select></label>
    {value.paymentMode === "ReimburseOwner" && <>{field("ownerPaidAt", t("createTrafficFine.ownerPaidAtLabel"), "datetime-local")}
      <label className="block text-sm">{t("createTrafficFine.receiptLabel")}<input required={!receipts.length} type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e => addReceipts(e.currentTarget)} className="mt-1 block w-full" /></label>
      <p className="text-xs text-text-muted">{t("createTrafficFine.receiptCount", { count: receipts.length })}</p><FilePhotoPreview files={receipts} onRemove={index => onReceipts(receipts.filter((_, i) => i !== index))} /></>}
    <p className="text-sm text-text-secondary">{t("createTrafficFine.noticeHint")}</p>
  </fieldset>;
}
