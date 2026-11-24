import { useState } from "react";
import { AlertTriangle, Clock3, MapPin, PauseCircle, PlayCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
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
 * Banner trạng thái chia sẻ GPS của khách thuê (web) trong chuyến InProgress/Returning:
 * đang chia sẻ + thời gian cập nhật cuối, kèm nút Dừng/Chia sẻ tiếp; cảnh báo khi
 * chưa cấp quyền hoặc lỗi gửi. Tự subscribe store để trang chi tiết không re-render
 * mỗi lần gửi điểm GPS.
 */
export default function GpsPublishBanner({ bookingId }: { bookingId: number }) {
  const { t } = useTranslation("tracking");
  const gpsEnabled = useGpsTrackingEnabled();
  const activePublishBookingId = useGpsPublishStore((state) => state.activePublishBookingId);
  const sharingState = useGpsPublishStore((state) => state.sharingState);
  const permissionStatus = useGpsPublishStore((state) => state.permissionStatus);
  const publishError = useGpsPublishStore((state) => state.publishError);
  const lastPublishedAt = useGpsPublishStore((state) => state.lastPublishedAt);
  const [busy, setBusy] = useState(false);

  if (gpsEnabled !== true) return null;
  if (activePublishBookingId !== bookingId) return null;
  // Chưa quyết định: modal xin phép đang mở, chưa hiện banner.
  if (sharingState === "idle") return null;

  async function updateConsent(granted: boolean) {
    if (busy) return;
    setBusy(true);
    // Tắt khi đang chia sẻ = "đã dừng"; tắt khi chưa từng gửi = "từ chối".
    const nextState = granted ? "sharing" : sharingState === "sharing" ? "paused" : "declined";
    try {
      await setGpsSharingConsent(bookingId, granted);
      setStoredConsent(bookingId, granted ? "granted" : "declined");
      const store = useGpsPublishStore.getState();
      store.setPublishError(null);
      store.setSharingState(nextState);
    } catch (error) {
      const code = errorCode(error);
      if (code === "GPS_13001" || code === "GPS_13003") {
        // Chuyến đã kết thúc: dọn lựa chọn, không hiện lại banner.
        clearStoredConsent(bookingId);
        const store = useGpsPublishStore.getState();
        store.setActivePublishBooking(null);
        store.setSharingState("ended");
        return;
      }
      // Mất mạng: vẫn ghi nhận lựa chọn trên máy; publisher gửi lại khi có mạng.
      setStoredConsent(bookingId, granted ? "granted" : "declined");
      useGpsPublishStore.getState().setSharingState(nextState);
      showToast({
        type: "error",
        title: t("banner.updateErrorTitle"),
        message: getApiErrorMessage(error, t("banner.updateErrorMessage")),
      });
    } finally {
      setBusy(false);
    }
  }

  const stopButton = (
    <Button variant="secondary" size="sm" onClick={() => void updateConsent(false)} isLoading={busy} className="shrink-0 font-semibold">
      <PauseCircle className="h-4 w-4" />
      {t("banner.stop")}
    </Button>
  );

  if (sharingState === "paused" || sharingState === "declined" || sharingState === "notShared") {
    const declined = sharingState === "declined";
    return (
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <MapPin className="h-5 w-5 shrink-0 text-slate-500" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-800">
            {declined ? t("banner.declinedTitle") : sharingState === "paused" ? t("banner.pausedTitle") : t("banner.notSharedTitle")}
          </p>
          <p className="text-xs text-slate-500">
            {declined ? t("banner.declinedHint") : sharingState === "paused" ? t("banner.pausedHint") : t("banner.notSharedHint")}
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => void updateConsent(true)} isLoading={busy} className="shrink-0 font-semibold">
          <PlayCircle className="h-4 w-4" />
          {sharingState === "paused" ? t("banner.resume") : t("banner.enable")}
        </Button>
      </div>
    );
  }

  if (permissionStatus === "denied" || publishError) {
    return (
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4">
        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
        <p className="min-w-0 flex-1 text-sm text-amber-800">
          {publishError || t("banner.permissionDenied")}
        </p>
        {stopButton}
      </div>
    );
  }

  const lastUpdated = lastPublishedAt
    ? new Date(lastPublishedAt).toLocaleTimeString("vi-VN")
    : null;
  return (
    <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
      <MapPin className="h-5 w-5 shrink-0 text-emerald-600" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-emerald-800">{t("banner.sharingTitle")}</p>
        {lastUpdated && (
          <span className="flex items-center gap-1 text-xs text-emerald-700/80">
            <Clock3 className="h-3.5 w-3.5" /> {t("banner.updated", { time: lastUpdated })}
          </span>
        )}
      </div>
      {stopButton}
    </div>
  );
}
