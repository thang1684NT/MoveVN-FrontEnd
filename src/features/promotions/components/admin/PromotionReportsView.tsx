import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, Download, RotateCcw } from "lucide-react";
import Button from "@/components/common/Button";
import SponsorBudgetCard from "../SponsorBudgetCard";
import { getPromotionReport } from "../../services/promotionReportService";
import { downloadPromotionCsv, reportPeriod, sumMetrics } from "../../promotionReportUtils";
import type { PromotionReportResponse } from "../../types/reports";
import { AttributionNote, FundingDonut, inputClass, Panel, QueryState, ReportMetrics, UsageTrend, usePromotionFormat, usePromotionQuery } from "./PromotionReportShared";

export function ExportReport({ report, code }: { report: PromotionReportResponse; code?: string }) {
  const { t } = useTranslation("promotionAdmin");
  function exportCsv() {
    const rows: (string | number)[][] = [
      [t("reportTitle"), `${report.from} – ${report.to}`, report.timeZone],
      [t("reportBasis"), t("completedOnly")],
      [t("attributionNote")],
      [t("program"), t("code"), t("fundingLabel"), t("scopeLabel"), t("completedShort"), t("held"), t("released"), t("other"), t("discount"), t("funding.System"), t("funding.Owner")],
      ...report.campaigns.map((c) => [c.name, c.code, t(`funding.${c.funding}`), t(`scope.${c.scope}`), c.metrics.completed, c.metrics.held, c.metrics.released, c.metrics.other, c.metrics.discount, c.metrics.systemShare, c.metrics.ownerShare]),
      [t("total"), "", "", "", report.summary.completed, report.summary.held, report.summary.released, report.summary.other, report.summary.discount, report.summary.systemShare, report.summary.ownerShare],
    ];
    downloadPromotionCsv(`promotions-${code ? `${code.replace(/[^a-z0-9_-]/gi, "_")}-` : ""}${report.from}-${report.to}.csv`, rows);
  }
  return <Button onClick={exportCsv}><Download className="h-4 w-4" />{t("exportReport")}</Button>;
}

function Comparison({ report }: { report: PromotionReportResponse }) {
  const { t } = useTranslation("promotionAdmin");
  const { money, number } = usePromotionFormat();
  const [group, setGroup] = useState<"funding" | "scope" | "discountType">("funding");
  const keys = [...new Set(report.campaigns.map((c) => c[group]))];
  const rows = keys.map((key) => ({ key, metrics: sumMetrics(report.campaigns.filter((c) => c[group] === key).map((c) => c.metrics)) }))
    .sort((a, b) => b.metrics.discount - a.metrics.discount);
  const max = Math.max(1, ...rows.map((r) => r.metrics.discount));
  return <Panel title={t("comparison")} description={t("comparisonHelp")} action={<select aria-label={t("groupBy")} className={`${inputClass} !w-auto`} value={group} onChange={(event) => setGroup(event.target.value as typeof group)}>{["funding", "scope", "discountType"].map((key) => <option key={key} value={key}>{t(`group.${key}`)}</option>)}</select>}>
    <div className="space-y-5 px-5 pb-5">{rows.length === 0 ? <p className="py-8 text-sm text-text-muted">{t("noReportData")}</p> : rows.map(({ key, metrics: m }) => <div key={key} className="grid grid-cols-[minmax(100px,1fr)_2fr] items-center gap-x-4 gap-y-2 sm:grid-cols-[130px_minmax(0,1fr)_100px]"><div><p className="text-xs font-medium text-text-secondary">{t(`${group}.${key}`)}</p><span className="text-[11px] text-text-muted">{t("completedCount", { count: m.completed })}</span></div><div className="h-3 overflow-hidden rounded bg-surface-subtle" role="img" aria-label={`${t(`${group}.${key}`)}: ${money(m.systemShare)} / ${money(m.ownerShare)}`}><div className="flex h-full" style={{ width: `${m.discount / max * 100}%` }}><i className="h-full bg-purple-600" style={{ width: `${m.discount ? m.systemShare / m.discount * 100 : 0}%` }} /><i className="h-full bg-teal-500" style={{ width: `${m.discount ? m.ownerShare / m.discount * 100 : 0}%` }} /></div></div><strong className="col-span-2 text-right text-xs font-semibold tabular-nums text-text-primary sm:col-span-1" title={`${number(m.completed)} · ${money(m.discount)}`}>{money(m.discount)}</strong></div>)}<div className="flex flex-wrap gap-4 text-[11px] text-text-muted"><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-purple-600" />{t("funding.System")}</span><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-teal-500" />{t("funding.Owner")}</span></div></div>
  </Panel>;
}

function Ranking({ report, onOpen }: { report: PromotionReportResponse; onOpen: (id: number) => void }) {
  const { t } = useTranslation("promotionAdmin");
  const { number, money } = usePromotionFormat();
  const labels = ["completedShort", "held", "released", "discount", "funding.System", "funding.Owner"];
  const values = (m: PromotionReportResponse["summary"]) => [number(m.completed), number(m.held), number(m.released), money(m.discount), money(m.systemShare), money(m.ownerShare)];
  return <Panel title={t("ranking")} description={t("rankingHelp")}>
    <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[900px] text-left text-xs"><caption className="sr-only">{t("ranking")}</caption><thead className="bg-surface-base text-text-muted"><tr><th className="px-5 py-3">{t("program")}</th>{labels.map((label) => <th key={label} className="px-3 py-3 text-right font-medium">{t(label)}</th>)}<th className="px-3 py-3"><span className="sr-only">{t("detail")}</span></th></tr></thead><tbody className="divide-y divide-ui-border">{report.campaigns.map((c) => <tr key={`${c.id}-${c.funding}`} className="hover:bg-surface-base"><td className="px-5 py-4"><button onClick={() => onOpen(c.id)} className="text-left font-semibold text-text-primary hover:text-brand-700">{c.name}</button><p className="mt-1 font-mono text-[10px] text-text-muted">{c.code} · {t(`funding.${c.funding}`)}</p></td>{values(c.metrics).map((value, i) => <td key={i} className="whitespace-nowrap px-3 py-4 text-right tabular-nums text-text-secondary">{value}</td>)}<td className="px-3 py-4"><button className="inline-flex whitespace-nowrap font-medium text-brand-700 dark:text-brand-300" onClick={() => onOpen(c.id)}>{t("detail")}<ArrowUpRight className="ml-1 h-3 w-3" /></button></td></tr>)}</tbody><tfoot className="border-t border-ui-border bg-brand-50/50 font-semibold text-brand-800 dark:text-brand-200"><tr><th className="px-5 py-4">{t("total")}</th>{values(report.summary).map((value, i) => <td key={i} className="whitespace-nowrap px-3 py-4 text-right tabular-nums">{value}</td>)}<td /></tr></tfoot></table></div>
    <div className="space-y-3 px-4 pb-5 md:hidden">{report.campaigns.map((c) => <article key={`${c.id}-${c.funding}`} className="rounded-xl border border-ui-border p-4"><button onClick={() => onOpen(c.id)} className="text-left text-sm font-semibold text-text-primary">{c.name}<ArrowUpRight className="ml-1 inline h-3 w-3" /></button><p className="mt-1 text-xs text-text-muted">{c.code}</p><dl className="mt-3 space-y-2">{values(c.metrics).map((value, i) => <div key={i} className="flex justify-between gap-2 text-xs"><dt className="text-text-muted">{t(labels[i])}</dt><dd className="text-right font-medium tabular-nums text-text-primary">{value}</dd></div>)}</dl></article>)}</div>
    {!report.campaigns.length && <p className="p-8 text-center text-sm text-text-muted">{t("noReportData")}</p>}
  </Panel>;
}

export default function PromotionReportsView({ revision, onOpen }: { revision: number; onOpen: (id: number) => void }) {
  const { t } = useTranslation("promotionAdmin");
  const { date } = usePromotionFormat();
  const [days, setDays] = useState(30);
  const [funding, setFunding] = useState("");
  const [scope, setScope] = useState("");
  const [vehicleType, setVehicleType] = useState("");
  const [retry, setRetry] = useState(0);
  const period = reportPeriod(days);
  const filters = { ...period, funding: funding || undefined, scope: scope || undefined, vehicleType: vehicleType || undefined };
  const query = usePromotionQuery(`report:${JSON.stringify(filters)}:${revision}:${retry}`, (signal) => getPromotionReport(filters, undefined, signal));
  const report = query.data;
  function reset() { setDays(30); setFunding(""); setScope(""); setVehicleType(""); }
  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-4"><div className="grid w-full grid-cols-2 gap-3 lg:w-auto lg:grid-cols-4">
      <label className="space-y-1 text-xs text-text-muted"><span>{t("period")}</span><select className={inputClass} value={days} onChange={(e) => setDays(Number(e.target.value))}>{[7, 30, 90, 365].map((d) => <option key={d} value={d}>{t("lastDays", { count: d })}</option>)}</select></label>
      <label className="space-y-1 text-xs text-text-muted"><span>{t("fundingLabel")}</span><select className={inputClass} value={funding} onChange={(e) => setFunding(e.target.value)}><option value="">{t("all")}</option>{["System", "Owner", "Shared"].map((key) => <option key={key} value={key}>{t(`funding.${key}`)}</option>)}</select></label>
      <label className="space-y-1 text-xs text-text-muted"><span>{t("scopeLabel")}</span><select className={inputClass} value={scope} onChange={(e) => setScope(e.target.value)}><option value="">{t("all")}</option>{["System", "OwnerSpecific", "GlobalOwnerCampaign", "GlobalSharedCampaign"].map((key) => <option key={key} value={key}>{t(`scope.${key}`)}</option>)}</select></label>
      <label className="space-y-1 text-xs text-text-muted"><span>{t("vehicleLabel")}</span><select className={inputClass} value={vehicleType} onChange={(e) => setVehicleType(e.target.value)}><option value="">{t("all")}</option>{["Motorbike", "Car"].map((key) => <option key={key} value={key}>{t(`vehicle.${key}`)}</option>)}</select></label>
    </div><div className="flex gap-2"><Button variant="secondary" onClick={reset}><RotateCcw className="h-4 w-4" />{t("reset")}</Button>{report && !query.loading && <ExportReport report={report} />}</div></div>
    <p className="text-xs leading-5 text-text-muted">{t("reportBasis")} · {date(period.from)} – {date(period.to)} · UTC+7</p>
    <QueryState {...query} retry={() => setRetry((x) => x + 1)} />
    {report && !query.loading && <><ReportMetrics metrics={report.summary} /><div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]"><UsageTrend report={report} /><FundingDonut metrics={report.summary} /><Comparison report={report} /><div className="min-w-0"><SponsorBudgetCard compact /><p className="mt-3 px-1 text-xs leading-6 text-text-muted">{t("budgetHelp")}</p></div></div><Ranking report={report} onOpen={onOpen} /><AttributionNote other={report.summary.other} /></>}
  </div>;
}
