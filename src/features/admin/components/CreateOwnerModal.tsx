import OperationsField from "@/components/operations/OperationsField";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScanLine } from "lucide-react";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import FormField from "@/components/common/FormField";
import Modal from "@/components/common/Modal";
import PasswordField from "@/components/common/PasswordField";
import { createOwner, previewOwnerOcr } from "@/features/admin/services/adminUserService";
import AddressTextAutocomplete from "@/features/locations/components/AddressTextAutocomplete";
import { VIETNAM_BANKS } from "@/features/owner/data/banks";
import { getApiErrorMessage } from "@/services/apiClient";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
  createOwnerFn?: typeof createOwner;
  previewOwnerOcrFn?: typeof previewOwnerOcr;
};
type VehicleType = "Car" | "Motorbike";

const initialForm = {
  fullName: "", email: "", phone: "", password: "", confirmPassword: "",
  useOcr: true, nationalId: "", dateOfBirth: "", address: "",
  driverLicenseNumber: "", driverLicenseClass: "", driverLicenseVehicleType: "Car" as VehicleType,
  bankName: "", bankAccountNumber: "", bankAccountHolderName: "",
};

function FileField({ label, required, onChange }: { label: string; required?: boolean; onChange: (file: File | null) => void }) {
  const { t } = useTranslation("admin");
  return (
    <label className="grid gap-1.5 text-sm font-semibold text-text-primary">
      {label}{required ? " *" : ""}
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onChange(e.target.files?.[0] ?? null)}
        className="block w-full rounded-md border border-ui-border bg-surface-card px-3 py-2 text-sm font-normal text-text-secondary file:mr-3 file:rounded file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:font-medium file:text-brand-700" />
      <span className="text-xs font-normal text-text-muted">{t("createOwner.fileHint")}</span>
    </label>
  );
}

export default function CreateOwnerModal({ isOpen, onClose, onCreated, createOwnerFn, previewOwnerOcrFn }: Props) {
  const { t } = useTranslation("admin");
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(initialForm);
  const [nationalFront, setNationalFront] = useState<File | null>(null);
  const [licenseFront, setLicenseFront] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);

  function reset() {
    setStep(1); setForm(initialForm); setNationalFront(null); setLicenseFront(null); setError(""); setNotice("");
  }

  function close() { reset(); onClose(); }

  function next() {
    setError("");
    if (step === 1 && (!form.fullName.trim() || !form.email.trim() || !form.phone.trim() || !form.password || form.password !== form.confirmPassword)) {
      setError("createOwner.accountRequired"); return;
    }
    if (step === 2 && (!nationalFront || !licenseFront || !form.nationalId.trim() || !form.driverLicenseNumber.trim() || !form.driverLicenseClass.trim())) {
      setError("createOwner.documentsRequired"); return;
    }
    if (step === 3 && (!form.bankName || !form.bankAccountNumber.trim() || !form.bankAccountHolderName.trim())) {
      setError("createOwner.bankRequired"); return;
    }
    setStep((current) => Math.min(4, current + 1));
  }

  async function runOcr() {
    if (!nationalFront && !licenseFront) { setError("createOwner.ocrRequired"); return; }
    setError(""); setNotice(""); setOcrLoading(true);
    try {
      const result = await (previewOwnerOcrFn ?? previewOwnerOcr)(form.fullName, nationalFront, licenseFront);
      setForm((current) => ({
        ...current,
        fullName: result.nationalId?.fullName || result.driverLicense?.fullName || current.fullName,
        nationalId: result.nationalId?.nationalId || current.nationalId,
        dateOfBirth: result.nationalId?.dateOfBirth || current.dateOfBirth,
        address: result.nationalId?.address || current.address,
        driverLicenseNumber: result.driverLicense?.driverLicenseNumber || current.driverLicenseNumber,
        driverLicenseClass: result.driverLicense?.licenseClass || current.driverLicenseClass,
      }));
      setNotice("createOwner.ocrNotice");
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "createOwner.ocrError"));
    } finally { setOcrLoading(false); }
  }

  async function submit() {
    if (!nationalFront || !licenseFront) return;
    setError(""); setLoading(true);
    try {
      await (createOwnerFn ?? createOwner)({
        ...form,
        fullName: form.fullName.trim(), email: form.email.trim(), phone: form.phone.trim(),
        dateOfBirth: form.dateOfBirth || null, address: form.address.trim() || null,
        nationalIdFrontImage: nationalFront,
        driverLicenseFrontImage: licenseFront,
      });
      reset(); onCreated(); onClose();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "createOwner.error"));
    } finally { setLoading(false); }
  }

  return (
    <Modal isOpen={isOpen} title={t("users.addOwner")} onClose={close} className="max-w-3xl">
      <div className="space-y-5">
        <div className="grid grid-cols-4 gap-2 text-xs font-medium text-text-muted">
          {["account", "documents", "bank", "confirm"].map((key, index) => (
            <div key={key} className={`border-b-2 pb-2 text-center ${step === index + 1 ? "border-brand-600 text-brand-700" : "border-ui-border"}`}>{index + 1}. {t(`createOwner.${key}`)}</div>
          ))}
        </div>
        {error && <Alert variant="error">{t(error, { defaultValue: error })}</Alert>}
        {notice && <Alert variant="success">{t(notice)}</Alert>}

        {step === 1 && <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={t("users.fullName")} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          <FormField label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <FormField label={t("createCustomer.phone")} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <div />
          <PasswordField label={t("users.password")} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <PasswordField label={t("users.confirmPassword")} value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} />
          <div className="sm:col-span-2"><Alert variant="info">{t("createOwner.accountNotice")}</Alert></div>
        </div>}

        {step === 2 && <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-ui-border bg-surface-base p-3">
            <label className="flex items-center gap-2 text-sm font-medium text-text-secondary">
              <input type="checkbox" checked={form.useOcr} onChange={(e) => setForm({ ...form, useOcr: e.target.checked })} />
              {t("createOwner.useOcr")}
            </label>
            {form.useOcr && <Button variant="secondary" isLoading={ocrLoading} onClick={() => void runOcr()}><ScanLine className="h-4 w-4" />{t("createOwner.runOcr")}</Button>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FileField label={t("createOwner.nationalFront")} required onChange={setNationalFront} />
            <FormField label={t("createOwner.nationalId")} value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} />
            <FormField label={t("createOwner.birthDate")} type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} />
            <div className="sm:col-span-2">
              <AddressTextAutocomplete
                label={t("createOwner.address")}
                placeholder={t("createOwner.addressPlaceholder")}
                value={form.address}
                onChange={(address) => setForm((current) => ({ ...current, address }))}
                onSelect={(address) => setForm((current) => ({ ...current, address }))}
              />
            </div>
            <FileField label={t("createOwner.licenseImage")} required onChange={setLicenseFront} />
            <OperationsField className="grid gap-1.5"><label className="text-sm font-semibold text-text-primary">{t("createOwner.vehicleType")}</label><select value={form.driverLicenseVehicleType} onChange={(e) => setForm({ ...form, driverLicenseVehicleType: e.target.value as VehicleType })} className="h-11 rounded-md border border-ui-border bg-surface-card px-3 text-sm outline-none focus:border-brand-500"><option value="Car">{t("createOwner.car")}</option><option value="Motorbike">{t("createOwner.motorbike")}</option></select></OperationsField>
            <FormField label={t("createOwner.licenseNumber")} value={form.driverLicenseNumber} onChange={(e) => setForm({ ...form, driverLicenseNumber: e.target.value })} />
            <FormField label={t("createOwner.licenseClass")} value={form.driverLicenseClass} onChange={(e) => setForm({ ...form, driverLicenseClass: e.target.value })} />
          </div>
        </div>}

        {step === 3 && <div className="grid gap-4 sm:grid-cols-2">
          <OperationsField className="grid gap-1.5 sm:col-span-2"><label className="text-sm font-semibold text-text-primary">{t("createOwner.bank")}</label><select value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} className="h-11 rounded-md border border-ui-border bg-surface-card px-3 text-sm outline-none focus:border-brand-500"><option value="">{t("createOwner.chooseBank")}</option>{VIETNAM_BANKS.map((bank) => <option key={bank.code} value={bank.name}>{bank.name}</option>)}</select></OperationsField>
          <FormField label={t("createOwner.accountNumber")} value={form.bankAccountNumber} onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })} />
          <FormField label={t("createOwner.accountHolder")} value={form.bankAccountHolderName} onChange={(e) => setForm({ ...form, bankAccountHolderName: e.target.value.toUpperCase() })} />
        </div>}

        {step === 4 && <div className="space-y-3 text-sm text-text-secondary">
          <Alert variant="warning">{t("createOwner.reviewWarning")}</Alert>
          <div className="grid gap-3 rounded-md border border-ui-border p-4 sm:grid-cols-2">
            <p><span className="text-text-muted">{t("createOwner.owner")}:</span> {form.fullName}</p><p><span className="text-text-muted">Email:</span> {form.email}</p>
            <p><span className="text-text-muted">{t("createOwner.nationalIdShort")}:</span> {form.nationalId}</p><p><span className="text-text-muted">{t("createOwner.licenseShort")}:</span> {form.driverLicenseNumber} - {form.driverLicenseClass}</p>
            <p><span className="text-text-muted">{t("createOwner.verification")}:</span> {form.useOcr ? t("createOwner.ocrConfirmed") : t("createOwner.manual")}</p><p><span className="text-text-muted">{t("createOwner.bank")}:</span> {form.bankName}</p>
          </div>
        </div>}

        <div className="flex justify-between border-t border-ui-border pt-4">
          <Button variant="secondary" onClick={() => step === 1 ? close() : setStep(step - 1)}>{step === 1 ? t("users.cancel") : t("createOwner.back")}</Button>
          {step < 4 ? <Button onClick={next}>{t("createOwner.next")}</Button> : <Button isLoading={loading} onClick={() => void submit()}>{t("createOwner.submit")}</Button>}
        </div>
      </div>
    </Modal>
  );
}
