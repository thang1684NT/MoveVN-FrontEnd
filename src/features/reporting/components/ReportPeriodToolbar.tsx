import { useState } from "react";
import { CalendarDays, Check, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import Modal from "@/components/common/Modal";
import { formatDate, validateReportFilters, vietnamToday } from "../reportUtils";
import type { ReportFilters, ReportGranularity } from "../types";
import { getFormatLocale } from "@/i18n/formatLocale";

type Preset = "7" | "30" | "month" | "previousMonth";
const control = "ui-control w-full min-w-0 px-3 py-2 text-[16px] sm:text-sm";

export default function ReportPeriodToolbar({ filters, onApply, onPreset, disabled, comparisonPeriod, updatedAt }: { filters: ReportFilters; onApply: (filters: ReportFilters) => void; onPreset: (key: Preset) => void; disabled: boolean; comparisonPeriod?: Pick<ReportFilters, "fromDate" | "toDate">; updatedAt?: string }) {
  const { t } = useTranslation("reporting");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(filters);
  const [error, setError] = useState<string | null>(null);
  const presets: { key: Preset; label: string }[] = [
    { key: "7", label: t("statistical.presets.days7") }, { key: "30", label: t("statistical.presets.days30") },
    { key: "month", label: t("statistical.presets.month") }, { key: "previousMonth", label: t("statistical.presets.previousMonth") },
  ];
  return <>
    <section aria-label={t("statistical.period.title")} className="report-period min-w-0 rounded-xl border border-ui-border bg-surface-card px-4 py-3 shadow-xs">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300"><CalendarDays className="h-5 w-5" aria-hidden="true" /></span>
          <div className="min-w-0"><p className="text-xs text-text-secondary">{t("statistical.period.title")} · {t(`statistical.period.${filters.granularity}`)}</p><p className="mt-0.5 break-words text-sm font-semibold tabular-nums">{formatDate(filters.fromDate)} – {formatDate(filters.toDate)}</p></div>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <div className="grid w-full max-w-full grid-cols-2 gap-1 rounded-lg bg-surface-base p-1 sm:flex sm:w-auto">{presets.map(({ key, label }) => <button key={key} type="button" disabled={disabled} onClick={() => onPreset(key)} className="min-h-11 rounded-md sm:min-h-9 px-2.5 text-xs font-medium text-text-secondary transition hover:bg-surface-card hover:text-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 disabled:opacity-50">{label}</button>)}</div>
          <Button size="sm" variant="outline" disabled={disabled} aria-haspopup="dialog" onClick={event => { event.currentTarget.focus(); setDraft({ ...filters }); setError(null); setOpen(true); }}><SlidersHorizontal className="h-4 w-4" />{t("reportUi.customPeriod")}</Button>
        </div>
      </div>
      {(comparisonPeriod || updatedAt) && <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-ui-border pt-2.5 text-xs text-text-secondary">
        {comparisonPeriod && <p>{t("statistical.compare")} <span className="font-medium tabular-nums">{formatDate(comparisonPeriod.fromDate)} – {formatDate(comparisonPeriod.toDate)}</span></p>}
        {updatedAt && <p>{t("statistical.updatedAt", { time: new Date(updatedAt).toLocaleString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh" }) })}</p>}
      </div>}
    </section>
    <Modal isOpen={open} title={t("statistical.period.title")} onClose={() => setOpen(false)} className="report-dialog reports-compact ops-dash">
      <p className="mb-5 text-sm leading-6 text-text-secondary">{t("statistical.period.description")}</p>
      <form onSubmit={event => { event.preventDefault(); const invalid = validateReportFilters(draft); setError(invalid); if (!invalid) { onApply(draft); setOpen(false); } }} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">{t("statistical.period.fromDate")}<input type="date" min="2000-01-01" max={vietnamToday()} value={draft.fromDate} onChange={event => setDraft({ ...draft, fromDate: event.target.value })} className={control} required /></label>
          <label className="space-y-1.5">{t("statistical.period.toDate")}<input type="date" min="2000-01-01" max={vietnamToday()} value={draft.toDate} onChange={event => setDraft({ ...draft, toDate: event.target.value })} className={control} required /></label>
        </div>
        <label className="block space-y-1.5">{t("statistical.period.granularity")}<FormDropdown menuClassName="reports-compact report-menu" aria-label={t("statistical.period.granularity")} className="mt-0 w-full" value={draft.granularity} onChange={value => setDraft({ ...draft, granularity: value as ReportGranularity })} options={(["day", "week", "month"] as const).map(key => ({ value: key, label: t(`statistical.period.${key}`) }))} /></label>
        {error && <p role="alert" className="text-sm text-rose-600 dark:text-rose-300">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2 border-t border-ui-border pt-4"><Button type="button" variant="outline" onClick={() => setOpen(false)}>{t("reportUi.cancel")}</Button><Button type="submit"><Check className="h-4 w-4" />{t("statistical.apply")}</Button></div>
      </form>
    </Modal>
  </>;
}
