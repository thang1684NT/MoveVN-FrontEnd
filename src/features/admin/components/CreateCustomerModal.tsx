import { useState } from "react";
import { useTranslation } from "react-i18next";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import FormField from "@/components/common/FormField";
import Modal from "@/components/common/Modal";
import PasswordField from "@/components/common/PasswordField";
import { createCustomer } from "@/features/admin/services/adminUserService";
import { getApiErrorMessage } from "@/services/apiClient";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
  createCustomerFn?: typeof createCustomer;
};

const emptyForm = { fullName: "", email: "", phone: "", password: "", confirmPassword: "" };

export default function CreateCustomerModal({ isOpen, onClose, onCreated, createCustomerFn }: Props) {
  const { t } = useTranslation("admin");
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError("");
    if (!form.fullName.trim() || !form.email.trim() || !form.phone.trim() || !form.password) {
      setError("createCustomer.required"); return;
    }
    if (form.password !== form.confirmPassword) { setError("users.passwordMismatch"); return; }
    setLoading(true);
    try {
      await (createCustomerFn ?? createCustomer)({ ...form, fullName: form.fullName.trim(), email: form.email.trim(), phone: form.phone.trim() });
      setForm(emptyForm);
      onCreated();
      onClose();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "createCustomer.error"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal isOpen={isOpen} title={t("users.addCustomer")} onClose={onClose}>
      <div className="space-y-4">
        <Alert variant="info">{t("createCustomer.notice")}</Alert>
        {error && <Alert variant="error">{t(error, { defaultValue: error })}</Alert>}
        <FormField label={t("users.fullName")} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        <FormField label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <FormField label={t("createCustomer.phone")} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <PasswordField label={t("users.password")} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <PasswordField label={t("users.confirmPassword")} value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{t("users.cancel")}</Button>
          <Button isLoading={loading} onClick={() => void submit()}>{t("createCustomer.submit")}</Button>
        </div>
      </div>
    </Modal>
  );
}
