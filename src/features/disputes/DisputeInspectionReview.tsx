import { Camera, CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, Clock3, Fuel, Gauge, ImageOff, Maximize2 } from "lucide-react";
import { memo, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { inspectionComparison } from "@/features/booking/inspectionComparison";
import type { InspectionReportResponse } from "@/features/booking/types";
import { getFormatLocale } from "@/i18n/formatLocale";

const EXTERIOR_SET = new Set(["Front", "Rear", "Left", "Right", "FrontLeft", "FrontRight", "RearLeft", "RearRight"]);
type AngleFilter = "all" | "exterior" | "interior";
type ViewMode = "focus" | "grid";
type Side = "before" | "after";

function DisputeInspectionReview({ reports }: { reports: InspectionReportResponse[] }) {
  const { t } = useTranslation(["disputes", "booking"]);
  const latest = (type: string) => reports.filter(report => report.type === type)
    .sort((a, b) => (b.version ?? 1) - (a.version ?? 1) || +new Date(b.createdAt) - +new Date(a.createdAt))[0];
  const before = latest("CheckIn");
  const after = latest("CheckOut");
  const money = (amount = 0) => `${amount.toLocaleString(getFormatLocale())}đ`;
  const date = (value: string) => new Date(value).toLocaleString(getFormatLocale(), {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });

  const allGroups = useMemo(
    () => inspectionComparison(before?.images ?? [], after?.images ?? []),
    [before?.images, after?.images],
  );
  const [filter, setFilter] = useState<AngleFilter>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("focus");
  const [angleIdx, setAngleIdx] = useState(0);
  const [subIdx, setSubIdx] = useState<{ before: number; after: number }>({ before: 0, after: 0 });
  const [preview, setPreview] = useState<Side | null>(null);

  const visibleGroups = useMemo(() => allGroups.filter(group => {
    if (filter === "exterior") return EXTERIOR_SET.has(group.category);
    if (filter === "interior") return !EXTERIOR_SET.has(group.category);
    return true;
  }), [allGroups, filter]);

  const extCount = allGroups.filter(g => EXTERIOR_SET.has(g.category)).length;
  const intCount = allGroups.length - extCount;
  const safeIdx = Math.min(Math.max(0, angleIdx), Math.max(0, visibleGroups.length - 1));
  const current = visibleGroups[safeIdx] ?? allGroups[0];
  const angleLabel = (category: string) => t(`booking:inspection.comparison.angles.${category}`, { defaultValue: category });
  const totalPhotos = (before?.images.length ?? 0) + (after?.images.length ?? 0);

  function selectAngle(nextIdx: number) {
    setAngleIdx(nextIdx);
    setSubIdx({ before: 0, after: 0 });
  }

  return <section className="dispute-section dispute-inspections" aria-labelledby="dispute-inspections-title">
    <header className="flex items-center justify-between gap-2 border-b border-ui-border px-4 py-3">
      <h3 id="dispute-inspections-title" className="flex items-center gap-2 text-sm font-semibold text-text-primary">
        <ClipboardCheck className="h-4 w-4 text-primary" />
        {t("disputes:detail.reportsTitle")}
      </h3>
      {totalPhotos > 0 && (
        <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-xs font-medium tabular-nums text-text-secondary">
          {totalPhotos} ảnh · {allGroups.length} góc
        </span>
      )}
    </header>

    <div className="space-y-4 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {([before, after] as const).map((report, index) => <article key={index} className="min-w-0 rounded-lg border border-ui-border bg-surface-base p-3.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-semibold text-text-primary">{t(index === 0 ? "disputes:detail.reportCheckIn" : "disputes:detail.reportCheckOut")}</h4>
            {report && (
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${report.damageNoted ? "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"}`}>
                {t(report.damageNoted ? "disputes:detail.damageNoted" : "disputes:detail.damageNone")}
              </span>
            )}
          </div>
          {report ? <>
            <p className="mt-1 text-xs text-text-muted">{date(report.createdAt)}</p>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2"><dt className="flex items-center gap-1.5 text-text-muted"><Gauge className="h-3.5 w-3.5" />{t("disputes:inspectionReview.odometer")}</dt><dd className="font-semibold tabular-nums text-text-primary">{report.odometerKm?.toLocaleString(getFormatLocale()) ?? "—"} km</dd></div>
              <div className="flex items-center justify-between gap-2"><dt className="flex items-center gap-1.5 text-text-muted"><Fuel className="h-3.5 w-3.5" />{t("disputes:inspectionReview.fuel")}</dt><dd className="font-semibold text-text-primary">{report.fuelLevel || "—"}</dd></div>
            </dl>
            {report.damageDescription && <p className="mt-2.5 whitespace-pre-line break-words text-xs text-text-secondary">{report.damageDescription}</p>}
            {report.actualReturnAt && <p className="mt-2 text-xs text-text-secondary">{t("disputes:detail.actualReturnAt")} {date(report.actualReturnAt)}</p>}
            <p className="mt-3 flex items-center gap-1.5 border-t border-ui-border pt-2.5 text-xs text-text-secondary">
              {report.isCustomerConfirmed ? <CheckCircle2 className="h-3.5 w-3.5 text-primary" /> : <Clock3 className="h-3.5 w-3.5" />}
              {t(report.isCustomerConfirmed ? "disputes:detail.reportConfirmed" : "disputes:detail.reportUnconfirmed")}
            </p>
          </> : <p className="mt-3 text-xs text-text-muted">{t("disputes:inspectionReview.missingReport")}</p>}
        </article>)}
      </div>

      {before?.odometerKm != null && after?.odometerKm != null && after.odometerKm >= before.odometerKm && (
        <p className="rounded-lg border border-ui-border bg-surface-subtle/50 px-3.5 py-2 text-xs font-medium text-text-secondary">
          {t("disputes:inspectionReview.distance", { km: (after.odometerKm - before.odometerKm).toLocaleString(getFormatLocale()) })}
        </p>
      )}

      {allGroups.length > 0 ? (
        <div className="space-y-3 border-t border-ui-border pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("booking:inspection.comparison.title")}>
              {([
                { key: "all", label: t("disputes:inspectionReview.filterAll"), count: allGroups.length },
                { key: "exterior", label: t("disputes:inspectionReview.filterExterior"), count: extCount },
                { key: "interior", label: t("disputes:inspectionReview.filterInterior"), count: intCount },
              ] as const).map(item => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => { setFilter(item.key); selectAngle(0); }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${filter === item.key ? "border-primary/40 bg-primary-subtle text-primary" : "border-ui-border bg-surface-subtle text-text-secondary hover:text-text-primary"}`}
                >
                  <span>{item.label}</span>
                  <span className="tabular-nums opacity-75">{item.count}</span>
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-lg border border-ui-border bg-surface-subtle p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("focus")}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${viewMode === "focus" ? "bg-surface-card text-primary shadow-xs" : "text-text-secondary hover:text-text-primary"}`}
              >
                {t("disputes:inspectionReview.viewFocus")}
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${viewMode === "grid" ? "bg-surface-card text-primary shadow-xs" : "text-text-secondary hover:text-text-primary"}`}
              >
                {t("disputes:inspectionReview.viewGrid", { count: visibleGroups.length })}
              </button>
            </div>
          </div>

          {viewMode === "focus" && current ? (
            <div className="space-y-3 rounded-xl border border-ui-border bg-surface-base p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <strong className="text-xs font-bold tabular-nums text-text-primary">
                    {t("disputes:inspectionReview.angleCounter", { current: safeIdx + 1, total: visibleGroups.length })}: {angleLabel(current.category)}
                  </strong>
                  <span className="text-xs tabular-nums text-text-muted">
                    ({current.before.length} / {current.after.length})
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeIdx <= 0}
                    onClick={() => selectAngle(safeIdx - 1)}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-ui-border-strong bg-surface-card px-2 text-xs font-medium text-text-primary hover:bg-surface-subtle disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("disputes:inspectionReview.prevAngle")}
                  </button>
                  <button
                    type="button"
                    disabled={safeIdx >= visibleGroups.length - 1}
                    onClick={() => selectAngle(safeIdx + 1)}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-ui-border-strong bg-surface-card px-2 text-xs font-medium text-text-primary hover:bg-surface-subtle disabled:opacity-40"
                  >
                    {t("disputes:inspectionReview.nextAngle")}
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {(["before", "after"] as const).map(side => {
                  const photos = current[side];
                  const idx = Math.max(0, Math.min(subIdx[side], photos.length - 1));
                  const photo = photos[idx];
                  const sideLabel = t(`booking:inspection.comparison.${side}`);
                  return (
                    <div key={side} className="space-y-1.5">
                      {photo ? (
                        <button
                          type="button"
                          onClick={() => setPreview(side)}
                          className="group relative block w-full overflow-hidden rounded-lg border border-ui-border bg-surface-card text-left transition-colors hover:border-primary"
                          aria-label={`${t("booking:inspection.comparison.zoom")} · ${sideLabel} · ${angleLabel(current.category)}`}
                        >
                          <span className="absolute left-2 top-2 z-10 rounded-full bg-slate-900/75 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs">
                            {sideLabel}
                          </span>
                          <span className="absolute right-2 top-2 z-10 grid h-6 w-6 place-items-center rounded-md bg-slate-900/65 text-white opacity-85 group-hover:opacity-100" aria-hidden="true">
                            <Maximize2 className="h-3.5 w-3.5" />
                          </span>
                          <img src={photo.imageUrl} alt={`${sideLabel} · ${angleLabel(current.category)}`} className="h-44 w-full object-cover" />
                          <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px] text-text-secondary">
                            <span className="truncate font-medium">{angleLabel(current.category)}</span>
                            <span className="shrink-0 tabular-nums text-text-muted">{t("booking:inspection.comparison.count", { count: photos.length })}</span>
                          </div>
                        </button>
                      ) : (
                        <div className="flex h-44 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-ui-border-strong bg-surface-card text-xs text-text-muted">
                          <ImageOff className="h-5 w-5" aria-hidden="true" />
                          <span>{sideLabel}: {t("booking:inspection.comparison.missing")}</span>
                        </div>
                      )}
                      {photos.length > 1 && (
                        <div className="flex items-center justify-center gap-2 text-xs text-text-secondary">
                          <button type="button" disabled={idx === 0} onClick={() => setSubIdx(prev => ({ ...prev, [side]: idx - 1 }))} className="rounded border border-ui-border px-1.5 py-0.5 disabled:opacity-40"><ChevronLeft className="h-3.5 w-3.5" /></button>
                          <span className="tabular-nums">{idx + 1} / {photos.length}</span>
                          <button type="button" disabled={idx === photos.length - 1} onClick={() => setSubIdx(prev => ({ ...prev, [side]: idx + 1 }))} className="rounded border border-ui-border px-1.5 py-0.5 disabled:opacity-40"><ChevronRight className="h-3.5 w-3.5" /></button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-6">
                {visibleGroups.map((group, idx) => (
                  <button
                    key={group.category}
                    type="button"
                    onClick={() => selectAngle(idx)}
                    title={angleLabel(group.category)}
                    className={`rounded-lg border p-1 text-left transition-all ${idx === safeIdx ? "border-primary bg-primary-subtle/50 ring-2 ring-primary/20" : "border-ui-border bg-surface-card hover:border-ui-border-strong"}`}
                  >
                    <div className="grid grid-cols-2 gap-0.5 overflow-hidden rounded">
                      {group.before[0] ? <img src={group.before[0].imageUrl} alt="" className="h-9 w-full object-cover" /> : <div className="h-9 bg-surface-subtle" />}
                      {group.after[0] ? <img src={group.after[0].imageUrl} alt="" className="h-9 w-full object-cover" /> : <div className="h-9 bg-surface-subtle" />}
                    </div>
                    <p className="mt-1 truncate text-[10.5px] font-medium text-text-secondary">
                      {idx + 1}. {angleLabel(group.category)}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {visibleGroups.map((group, idx) => (
                <button
                  key={group.category}
                  type="button"
                  onClick={() => { selectAngle(idx); setViewMode("focus"); }}
                  className="rounded-lg border border-ui-border bg-surface-card p-1.5 text-left transition-colors hover:border-primary"
                >
                  <div className="grid grid-cols-2 gap-1 overflow-hidden rounded">
                    {group.before[0] ? <img src={group.before[0].imageUrl} alt="" className="h-16 w-full object-cover" /> : <div className="h-16 bg-surface-subtle" />}
                    {group.after[0] ? <img src={group.after[0].imageUrl} alt="" className="h-16 w-full object-cover" /> : <div className="h-16 bg-surface-subtle" />}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-1 text-[11px]">
                    <span className="truncate font-semibold text-text-primary">{idx + 1}. {angleLabel(group.category)}</span>
                    <span className="shrink-0 tabular-nums text-text-muted">{group.before.length}/{group.after.length}</span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {preview && current && current[preview].length > 0 && (
            <ImagePreviewModal
              images={current[preview].map(photo => ({
                url: photo.imageUrl,
                label: `${t(`booking:inspection.comparison.${preview}`)} · ${angleLabel(current.category)}`,
              }))}
              index={Math.max(0, Math.min(subIdx[preview], current[preview].length - 1))}
              onIndexChange={next => setSubIdx(prev => ({ ...prev, [preview]: next }))}
              onClose={() => setPreview(null)}
            />
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-lg bg-surface-base p-3.5 text-xs text-text-muted">
          <Camera className="h-4 w-4" />
          {t("disputes:inspectionReview.noPhotos")}
        </div>
      )}

      {after && <details className="dispute-fees-disclosure">
        <summary>{t("disputes:inspectionReview.fees")}</summary>
        <dl className="space-y-2 border-t border-ui-border p-3.5 text-xs text-text-secondary">
          <div className="flex justify-between gap-3"><dt>{t("disputes:detail.lateReturn")}</dt><dd className="tabular-nums">{money(after.lateReturnFee)}</dd></div>
          <div className="flex justify-between gap-3"><dt>{t("disputes:detail.excessKm")}</dt><dd className="tabular-nums">{money(after.excessMileageFee)}</dd></div>
          {(after.additionalSurcharges ?? []).map(fee => <div key={fee.termId}><div className="flex justify-between gap-3"><dt>{fee.name}</dt><dd className="tabular-nums">{money(fee.amount)}</dd></div>{fee.note && <p className="text-[11px] text-text-muted">{fee.note}</p>}</div>)}
          <div className="flex justify-between gap-3 border-t border-ui-border pt-2"><dt>{t("disputes:detail.pendingSurcharge")}</dt><dd className="tabular-nums">{money(after.pendingSurchargeAmount)}</dd></div>
          <div className="flex justify-between gap-3"><dt>{t("disputes:detail.paidSurcharge")}</dt><dd className="tabular-nums">{money(after.paidSurchargeAmount)}</dd></div>
          <div className="flex justify-between gap-3 font-semibold text-text-primary"><dt>{t("disputes:detail.outstandingSurcharge")}</dt><dd className="tabular-nums">{money(after.outstandingSurchargeAmount)}</dd></div>
        </dl>
      </details>}
    </div>
  </section>;
}

export default memo(DisputeInspectionReview);
