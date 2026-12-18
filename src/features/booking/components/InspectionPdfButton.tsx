import { useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import { apiClient, getApiErrorMessage } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
import { showToast } from "@/components/common/toastStore";
import type { BookingResponse, InspectionReportResponse } from "../types";

export default function InspectionPdfButton({ booking, report }: { booking: BookingResponse; report: InspectionReportResponse }) {
  const { t } = useTranslation("booking");
  const [busy, setBusy] = useState(false);
  async function download() {
    if (busy) return;
    setBusy(true);
    try {
      const response = await apiClient.get(`${endpoints.bookings.byId(booking.id)}/inspection-reports/${report.id}/pdf`, { responseType: "blob" });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url; link.download = `MoveVN-${booking.id}-${report.type}-v${report.displayVersion ?? report.version ?? 1}.pdf`;
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      showToast({ type: "error", title: t("inspection.pdf.errorTitle"), message: getApiErrorMessage(error, t("inspection.pdf.retry")) });
    } finally { setBusy(false); }
  }
  return <Button variant="secondary" onClick={download} isLoading={busy}>{t(report.type === "CheckIn" ? "inspection.pdf.downloadCheckIn" : "inspection.pdf.downloadCheckOut")}</Button>;
}
