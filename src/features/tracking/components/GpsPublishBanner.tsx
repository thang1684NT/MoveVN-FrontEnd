import { Clock3, MapPin, AlertTriangle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGpsPublishStore } from "../gpsPublishStore";

/**
 * Banner trạng thái chia sẻ GPS của khách thuê (web) trong chuyến InProgress/Returning:
 * đang chia sẻ + thời gian cập nhật cuối, hoặc cảnh báo khi chưa cấp quyền / lỗi gửi.
 * Tự subscribe store để trang chi tiết không bị re-render mỗi lần gửi điểm GPS.
 */
export default function GpsPublishBanner({ bookingId }: { bookingId: number }) {
  const { t } = useTranslation("tracking");
  const activePublishBookingId = useGpsPublishStore((state) => state.activePublishBookingId);
  const permissionStatus = useGpsPublishStore((state) => state.permissionStatus);
  const publishError = useGpsPublishStore((state) => state.publishError);
  const lastPublishedAt = useGpsPublishStore((state) => state.lastPublishedAt);

  if (activePublishBookingId !== bookingId) return null;

  if (permissionStatus === "denied" || publishError) {
    return (
      <div className="flex gap-2.5 items-center rounded-xl bg-amber-50 p-4 border border-amber-200">
        <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
        <p className="text-sm text-amber-800">
          {publishError || t("banner.permissionDenied")}
        </p>
      </div>
    );
  }

  const lastUpdated = lastPublishedAt
    ? new Date(lastPublishedAt).toLocaleTimeString("vi-VN")
    : null;
  return (
    <div className="flex gap-2.5 items-center rounded-xl bg-emerald-50 p-4 border border-emerald-200">
      <MapPin className="h-5 w-5 text-emerald-600 shrink-0" />
      <p className="text-sm text-emerald-800">
        {t("banner.ownerFollowing")}
        {lastUpdated && (
          <span className="flex items-center gap-1 text-emerald-700/80">
            <Clock3 className="h-3.5 w-3.5" /> {t("banner.updated", { time: lastUpdated })}
          </span>
        )}
      </p>
    </div>
  );
}
