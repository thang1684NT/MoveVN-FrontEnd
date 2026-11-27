import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MapPin, ShieldCheck } from "lucide-react";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import { showToast } from "@/components/common/toastStore";
import { getApiErrorMessage } from "@/services/apiClient";
import { useGpsTrackingEnabled } from "@/features/systemConfig/configService";
import { setGpsSharingConsent } from "../trackingService";
import { useGpsPublishStore } from "../gpsPublishStore";
import { clearStoredConsent, setStoredConsent } from "../gpsConsentStorage";

function errorCode(error: unknown): string | undefined {
  return (error as { response?: { data?: { code?: string } } })?.response?.data?.code;
}

/**
 * Hộp thoại xin phép chia sẻ vị trí, hiện lần đầu khách mở đơn đang thuê.
 * Lựa chọn được lưu trên thiết bị + máy chủ để lần sau tự gửi tiếp, không hỏi lại.
 */
export default function GpsConsentDialog({ bookingId }: { bookingId: number }) {
  const { t } = useTranslation("tracking");
  const gpsEnabled = useGpsTrackingEnabled();
  const activePublishBookingId = useGpsPublishStore((state) => state.activePublishBookingId);
  const sharingState = useGpsPublishStore((state) => state.sharingState);
  const [saving, setSaving] = useState(false);

  const open = gpsEnabled === true && activePublishBookingId === bookingId && sharingState === "idle";

  async function decide(granted: boolean) {
    if (saving) return;
    setSaving(true);
    try {
      await setGpsSharingConsent(bookingId, granted);
      setStoredConsent(bookingId, granted ? "granted" : "declined");
      useGpsPublishStore.getState().setSharingState(granted ? "sharing" : "declined");
    } catch (error) {
      const code = errorCode(error);
      if (code === "GPS_13001" || code === "GPS_13003") {
        // Chuyến đã kết thúc: dọn lựa chọn, không hỏi lại.
        clearStoredConsent(bookingId);
        useGpsPublishStore.getState().setActivePublishBooking(null);
        return;
      }
      // Mất mạng: vẫn ghi nhận lựa chọn trên máy; publisher sẽ gửi lại khi có mạng.
      setStoredConsent(bookingId, granted ? "granted" : "declined");
      useGpsPublishStore.getState().setSharingState(granted ? "sharing" : "declined");
      showToast({
        type: "error",
        title: t("consent.saveErrorTitle"),
        message: getApiErrorMessage(error, t("consent.saveErrorMessage")),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal isOpen={open} onClose={() => useGpsPublishStore.getState().setSharingState("notShared")} title={t("consent.title")}>
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-brand-100 bg-brand-50/60 p-4">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700">
            <MapPin className="h-5 w-5" />
          </span>
          <p className="text-sm leading-relaxed text-text-secondary">{t("consent.description")}</p>
        </div>

        <div className="flex items-start gap-2 text-xs text-text-muted">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{t("consent.privacy")}</span>
        </div>

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => void decide(false)} disabled={saving}>
            {t("consent.decline")}
          </Button>
          <Button variant="primary" onClick={() => void decide(true)} isLoading={saving} className="font-bold">
            {t("consent.agree")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
