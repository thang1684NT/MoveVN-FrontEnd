import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, ChevronDown, ChevronUp, ListOrdered } from "lucide-react";
import Card from "@/components/ui/Card";
import { type GpsLogPoint } from "../gpsLogPoints";

const COLLAPSED_ROWS = 8;

function formatTime(timestamp: string) {
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? "--:--:--" : date.toLocaleTimeString("vi-VN");
}

/**
 * Nhật ký toạ độ đã gửi về trong chuyến: mới nhất trên cùng, gọn 3 cột
 * thời gian / toạ độ / tốc độ. Mặc định thu gọn để không chiếm chỗ bản đồ.
 * Bấm một dòng để tua bản đồ về đúng thời điểm đó (onSelectPoint).
 */
export default function GpsCoordinateLog({
  points,
  selectedTimestamp = null,
  onSelectPoint,
  className = "",
}: {
  points: GpsLogPoint[];
  /** Mốc đang được xem lại trên bản đồ (null = đang xem trực tiếp). */
  selectedTimestamp?: string | null;
  onSelectPoint?: (point: GpsLogPoint) => void;
  className?: string;
}) {
  const { t } = useTranslation("tracking");
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? points : points.slice(0, COLLAPSED_ROWS);
  const canToggle = points.length > COLLAPSED_ROWS;

  return (
    <Card className={`p-4 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <ListOrdered className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-text-primary">{t("log.title")}</p>
            <p className="text-xs text-text-muted">{t("log.count", { count: points.length })}</p>
          </div>
        </div>
        {canToggle && (
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            className="inline-flex items-center gap-1 rounded-lg border border-ui-border px-2.5 py-1.5 text-xs font-semibold text-text-secondary transition-colors hover:bg-surface-subtle hover:text-text-primary"
          >
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {expanded ? t("log.collapse") : t("log.showAll", { count: points.length })}
          </button>
        )}
      </div>

      {points.length === 0 ? (
        <p className="mt-3 rounded-lg bg-surface-subtle px-3 py-2.5 text-sm text-text-muted">{t("log.empty")}</p>
      ) : (
        <>
          {onSelectPoint && <p className="mt-2 text-xs text-text-muted">{t("log.selectHint")}</p>}
          <div className="mt-3 hidden grid-cols-[72px_minmax(0,1fr)_80px] gap-2 border-b border-ui-border pb-1.5 text-[11px] font-bold uppercase tracking-wide text-text-muted sm:grid">
            <span>{t("log.columns.time")}</span>
            <span>{t("log.columns.coordinates")}</span>
            <span className="text-right">{t("log.columns.speed")}</span>
          </div>
          <div className={expanded ? "max-h-80 overflow-y-auto" : ""}>
            <ol className="divide-y divide-ui-border">
              {visible.map((point) => {
                const selected = selectedTimestamp === point.timestamp;
                return (
                  <li key={point.timestamp}>
                    <button
                      type="button"
                      onClick={() => onSelectPoint?.(point)}
                      aria-pressed={selected}
                      title={onSelectPoint ? t("log.selectHint") : undefined}
                      className={`grid w-full grid-cols-[64px_minmax(0,1fr)] items-center gap-x-2 gap-y-0.5 rounded-md px-1 py-2 text-left text-xs transition-colors sm:grid-cols-[72px_minmax(0,1fr)_80px] ${
                        selected
                          ? "bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-300 dark:bg-brand-950/40 dark:text-brand-200"
                          : onSelectPoint
                            ? "hover:bg-surface-subtle"
                            : ""
                      }`}
                    >
                      <span className="font-mono font-semibold text-text-secondary">{formatTime(point.timestamp)}</span>
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate font-mono text-text-primary">
                          {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}
                        </span>
                        {point.isMock && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                            <AlertTriangle className="h-3 w-3" />
                            {t("log.mock")}
                          </span>
                        )}
                      </span>
                      <span className="col-start-2 text-text-muted sm:col-start-3 sm:text-right">
                        {point.speedKmh != null ? t("log.speed", { speed: Math.round(point.speedKmh) }) : "—"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </>
      )}
    </Card>
  );
}