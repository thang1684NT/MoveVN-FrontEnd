import { useRef, useState } from "react";
import { Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import { showToast } from "@/components/common/toastStore";
import { getApiErrorMessage } from "@/services/apiClient";
import { downloadDisputePackage } from "./disputeService";

export default function DisputePdfButton({ disputeId, bookingCode, disabled }: { disputeId: number; bookingCode?: string; disabled?: boolean }) {
  const { t } = useTranslation("disputes");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  async function download() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try { await downloadDisputePackage(disputeId, bookingCode); }
    catch (error) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("pdf.failed")) });
    } finally { pending.current = false; setBusy(false); }
  }
  return <Button type="button" variant="secondary" size="sm" disabled={disabled} isLoading={busy} onClick={() => void download()}><Download aria-hidden="true" className="h-4 w-4" />{t("pdf.downloadPackage")}</Button>;
}
