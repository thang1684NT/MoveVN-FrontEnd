import { CalendarDays, Columns3, FileSpreadsheet, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import ReportPanel from "@/features/reporting/components/ReportPanel";
import { explorerControl as control } from "@/features/reporting/components/ExplorerCommon";
import { bookingReportLabels, formatDate } from "@/features/reporting/reportUtils";
import { rangeLabels, resolveRange } from "../reportCenterUtils";
import type { ReportCatalog, ReportDefinition, ReportForm, ReportKindId, ReportRangeMode } from "../types";
import VehicleExportFilters from "./VehicleExportFilters";

export default function ReportDefinitionForm({ form, catalog, setForm, busy, editing, onCreate, onSave, onReset }: {
  form: ReportForm; catalog: ReportCatalog; setForm: (form: ReportForm) => void; busy: boolean; editing: boolean;
  onCreate: () => void; onSave: () => void; onReset: () => void;
}) {
  const { t } = useTranslation("reporting");
  const definition = form.definition;
  const kind = catalog.kinds.find(x => x.id === definition.kind)!;
  const range = resolveRange(definition);
  function patch(values: Partial<ReportDefinition>) { setForm({ ...form, definition: { ...definition, ...values } }); }
  function changeKind(id: ReportKindId) {
    patch({ kind: id, keyword: "", status: "", onlyWithoutBookings: false, vehicleType: undefined, brandId: undefined,
      modelId: undefined, city: undefined, columns: catalog.kinds.find(x => x.id === id)?.columns.map(x => x.id) || [] });
  }
  return <ReportPanel icon={FileSpreadsheet} title={editing ? t("reportDefinition.editTitle") : t("reportDefinition.createTitle")} description={t("reportDefinition.description")}>
    <form className="space-y-5" onSubmit={event => { event.preventDefault(); onCreate(); }}>
      <fieldset disabled={busy} className="space-y-5 disabled:opacity-70">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm font-medium"><span>{t("reportDefinition.name")}</span><input className={control} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} maxLength={100} placeholder={t("reportDefinition.namePlaceholder")} required /></label>
          <label className="space-y-2 text-sm font-medium"><span>{t("reportDefinition.kind")}</span><FormDropdown menuClassName="reports-compact" aria-label={t("reportDefinition.kind")} className="mt-0 w-full" value={definition.kind} onChange={value => changeKind(value as ReportKindId)} options={catalog.kinds.map(item => ({ value: item.id, label: item.label }))} /></label>
          <label className="space-y-2 text-sm font-medium"><span>{t("reportDefinition.range")}</span><FormDropdown menuClassName="reports-compact" aria-label={t("reportDefinition.range")} className="mt-0 w-full" value={definition.rangeMode} onChange={value => patch({ rangeMode: value as ReportRangeMode, ...(value === "custom" ? { fromDate: range.fromDate, toDate: range.toDate } : { fromDate: null, toDate: null }) })} options={Object.entries(rangeLabels).map(([id, label]) => ({ value: id, label }))} /></label>
          <label className="space-y-2 text-sm font-medium"><span>{t("reportDefinition.granularity")}</span><FormDropdown menuClassName="reports-compact" aria-label={t("reportDefinition.granularity")} className="mt-0 w-full" value={definition.granularity} onChange={value => patch({ granularity: value as ReportDefinition["granularity"] })} options={[{ value: "day", label: t("reportDefinition.day") }, { value: "week", label: t("reportDefinition.week") }, { value: "month", label: t("reportDefinition.month") }]} /></label>
          {definition.rangeMode === "custom" && <><label className="space-y-2 text-sm font-medium"><span>{t("reportDefinition.fromDate")}</span><input type="date" className={control} value={definition.fromDate || ""} onChange={e => patch({ fromDate: e.target.value })} required /></label><label className="space-y-2 text-sm font-medium"><span>{t("reportDefinition.toDate")}</span><input type="date" className={control} value={definition.toDate || ""} onChange={e => patch({ toDate: e.target.value })} required /></label></>}
          {["bookings", "vehicles", "users"].includes(definition.kind) && <label className="space-y-2 text-sm font-medium"><span>{t("reportDefinition.keyword")}</span><input className={control} value={definition.keyword || ""} onChange={e => patch({ keyword: e.target.value })} maxLength={100} placeholder={definition.kind === "bookings" ? t("reportDefinition.keywordBooking") : definition.kind === "vehicles" ? t("reportDefinition.keywordVehicle") : t("reportDefinition.keywordUser")} /></label>}
          {definition.kind === "bookings" && <label className="space-y-2 text-sm font-medium"><span>{t("reportDefinition.bookingStatus")}</span><FormDropdown menuClassName="reports-compact" aria-label={t("reportDefinition.bookingStatus")} className="mt-0 w-full" value={definition.status || ""} onChange={value => patch({ status: value })} options={[{ value: "", label: t("reportDefinition.allStatuses") }, ...["Pending", "Approved", "DepositPaid", "Confirmed", "InProgress", "Completed", "Cancelled", "Rejected"].map(status => ({ value: status, label: bookingReportLabels[status] || status }))]} /></label>}
        </div>
        {definition.kind === "vehicles" && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={definition.onlyWithoutBookings} onChange={e => patch({ onlyWithoutBookings: e.target.checked })} className="h-4 w-4 accent-violet-600" />{t("reportDefinition.onlyWithoutBookings")}</label>}
        {definition.kind === "vehicles" && <VehicleExportFilters definition={definition} onChange={patch} />}
        <div className="flex items-start gap-3 rounded-lg border border-brand-100 bg-brand-50/60 p-4 text-sm dark:border-brand-900 dark:bg-brand-950/25"><CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" /><div><p className="font-medium">{t("reportDefinition.currentRange", { from: range.fromDate ? formatDate(range.fromDate) : t("reportDefinition.notChosen"), to: range.toDate ? formatDate(range.toDate) : t("reportDefinition.notChosen") })}</p><p className="mt-1 text-xs leading-5 text-text-secondary">{definition.rangeMode === "custom" ? t("reportDefinition.customHint") : t("reportDefinition.relativeHint")}</p></div></div>
        {kind.columns.length > 0 && <div className="space-y-3 rounded-lg border border-ui-border p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="flex items-center gap-2 text-sm font-semibold"><Columns3 className="h-4 w-4" />{t("reportDefinition.columns", { selected: definition.columns.length, total: kind.columns.length })}</p><Button type="button" variant="ghost" size="sm" onClick={() => patch({ columns: kind.columns.map(x => x.id) })}>{t("reportDefinition.selectAll")}</Button></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{kind.columns.map(column => <label key={column.id} className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-violet-600" checked={definition.columns.includes(column.id)} onChange={e => patch({ columns: e.target.checked ? [...definition.columns, column.id] : definition.columns.filter(x => x !== column.id) })} />{column.label}</label>)}</div></div>}
        <div className="flex flex-wrap items-center gap-3 border-t border-ui-border pt-4"><Button type="submit" disabled={busy}><FileSpreadsheet className="h-4 w-4" />{t("reportDefinition.create")}</Button><Button type="button" variant="secondary" disabled={busy} onClick={onSave}><Save className="h-4 w-4" />{editing ? t("reportDefinition.updateTemplate") : t("reportDefinition.saveTemplate")}</Button>{editing && <Button type="button" variant="ghost" onClick={onReset}>{t("reportDefinition.newTemplate")}</Button>}</div>
      </fieldset>
    </form>
  </ReportPanel>;
}
