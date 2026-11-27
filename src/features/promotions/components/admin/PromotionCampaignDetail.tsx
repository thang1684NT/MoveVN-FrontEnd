import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Download, Pencil, Ticket } from "lucide-react";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import type { Promotion } from "../../types";
import type { PromotionReportUsage, UsageCategory } from "../../types/reports";
import { getPromotion } from "../../services/promotionService";
import { getPromotionReport, getPromotionReportOwners, getPromotionReportUsages } from "../../services/promotionReportService";
import { downloadPromotionCsv, isGlobalPromotion, promotionScope } from "../../promotionReportUtils";
import { AttributionNote, Badge, FundingDonut, inputClass, Panel, Pagination, QueryState, ReportMetrics, StatusBadges, UsageTrend, usePromotionFormat, usePromotionQuery } from "./PromotionReportShared";
import { ExportReport } from "./PromotionReportsView";

function UsageHistory({ id, revision }: { id: number; revision: number }) {
  const { t } = useTranslation("promotionAdmin");
  const { date, money } = usePromotionFormat();
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<UsageCategory | "">("");
  const [selected, setSelected] = useState<PromotionReportUsage | null>(null);
  const [retry, setRetry] = useState(0);
  const query = usePromotionQuery(`usages:${id}:${revision}:${page}:${category}:${retry}`, (signal) => getPromotionReportUsages(id, page, category, signal));
  const data = query.data;
  const labels = ["booking", "customer", "owner", "appliedAt", "bookingStatus", "usageStatus", "discount", "funding.System", "funding.Owner"];
  const fields = (u: PromotionReportUsage) => [u.bookingCode || `#${u.bookingId}`, u.userName || `#${u.userId}`, u.ownerName || (u.ownerId ? `#${u.ownerId}` : "—"), date(u.createdAt), t(`bookingStatuses.${u.bookingStatus}`, { defaultValue: u.bookingStatus }), t(`category.${u.category}`), money(u.discountAmount), money(u.systemPaidAmount), money(u.ownerPaidAmount)];
  const tone = (c: UsageCategory) => c === "Completed" ? "active" : c === "Held" ? "pending" : c === "Other" ? "rejected" : "ended";
  function exportPage() {
    if (!data) return;
    downloadPromotionCsv(`promotion-${id}-usages-page-${data.page}.csv`, [
      [t("exportPageNote", { page: data.page, total: data.total })],
      [t("attributionNote")], labels.map((key) => t(key)),
      ...data.items.map((u) => [u.bookingCode || u.bookingId, u.userName || u.userId, u.ownerName || u.ownerId, u.createdAt, u.bookingStatus, t(`category.${u.category}`), u.discountAmount, u.systemPaidAmount, u.ownerPaidAmount]),
    ]);
  }
  return <><Panel title={t("history")} description={t("historyHelp")} action={<div className="flex flex-wrap gap-2"><select aria-label={t("usageStatus")} className={`${inputClass} !w-auto`} value={category} onChange={(e) => { setCategory(e.target.value as typeof category); setPage(1); }}><option value="">{t("all")}</option>{["Completed", "Held", "Released", "Other"].map((key) => <option key={key} value={key}>{t(`category.${key}`)}</option>)}</select><Button variant="secondary" disabled={!data || query.loading || !data.items.length} onClick={exportPage}><Download className="h-4 w-4" />{t("exportPage")}</Button></div>}>
    <QueryState {...query} retry={() => setRetry((x) => x + 1)} />
    {data && !query.loading && <><div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[1100px] text-left text-xs"><caption className="sr-only">{t("history")}</caption><thead className="bg-surface-base text-text-muted"><tr>{labels.map((key) => <th key={key} className="whitespace-nowrap px-4 py-3 font-medium">{t(key)}</th>)}</tr></thead><tbody className="divide-y divide-ui-border">{data.items.map((u) => <tr key={u.id} className="hover:bg-surface-base">{fields(u).map((value, i) => <td key={i} className="whitespace-nowrap px-4 py-4 text-text-secondary">{i === 0 ? <button className="font-semibold text-brand-700 underline-offset-2 hover:underline dark:text-brand-300" onClick={() => setSelected(u)}>{value}</button> : i === 5 ? <Badge tone={tone(u.category)}>{value}</Badge> : value}</td>)}</tr>)}</tbody></table></div><div className="space-y-3 px-4 pb-4 md:hidden">{data.items.map((u) => <article key={u.id} className="rounded-xl border border-ui-border p-4"><div className="flex justify-between gap-2"><button className="font-semibold text-brand-700 dark:text-brand-300" onClick={() => setSelected(u)}>{u.bookingCode || `#${u.bookingId}`}</button><Badge tone={tone(u.category)}>{t(`category.${u.category}`)}</Badge></div><dl className="mt-3 space-y-2">{fields(u).map((value, i) => i !== 0 && i !== 5 && <div key={i} className="flex justify-between gap-3 text-xs"><dt className="text-text-muted">{t(labels[i])}</dt><dd className="text-right tabular-nums text-text-primary">{value}</dd></div>)}</dl></article>)}</div>{!data.items.length && <p className="p-8 text-center text-sm text-text-muted">{t("noHistory")}</p>}<Pagination {...data} onChange={setPage} /></>}
  </Panel><Modal isOpen={!!selected} onClose={() => setSelected(null)} title={t("usageDetail")}>
    {selected && <div className="space-y-4"><Badge tone={tone(selected.category)}>{t(`category.${selected.category}`)}</Badge><dl className="divide-y divide-ui-border">{fields(selected).map((value, i) => <div key={i} className="flex justify-between gap-4 py-3 text-sm"><dt className="text-text-muted">{t(labels[i])}</dt><dd className="text-right font-medium tabular-nums text-text-primary">{value}</dd></div>)}{selected.releasedAt && <div className="flex justify-between gap-4 py-3 text-sm"><dt>{t("releasedAt")}</dt><dd>{date(selected.releasedAt)}</dd></div>}{selected.releaseReason && <div className="py-3 text-sm"><dt className="text-text-muted">{t("releaseReason")}</dt><dd className="mt-1 text-text-primary">{selected.releaseReason}</dd></div>}</dl><p className="text-xs leading-6 text-text-muted">{t(`categoryHelp.${selected.category}`)}</p><AttributionNote /></div>}
  </Modal></>;
}

function CampaignOwners({ item, revision }: { item: Promotion; revision: number }) {
  const { t } = useTranslation("promotionAdmin");
  const { date, money, number } = usePromotionFormat();
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const query = usePromotionQuery(`owners:${item.id}:${revision}:${page}:${retry}`, (signal) => getPromotionReportOwners(item.id, page, signal));
  const data = query.data;
  return <Panel title={t("owners")} description={t("ownersHelp")}>
    <p className="px-5 pb-4 text-xs leading-6 text-text-muted">{t("ownersHistoryNote")}</p>
    <QueryState {...query} retry={() => setRetry((x) => x + 1)} />
    {data && !query.loading && <><div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[750px] text-left text-xs"><caption className="sr-only">{t("owners")}</caption><thead className="bg-surface-base text-text-muted"><tr>{["owner", "participationStatus", "joinedAt", "completedShort", "held", "discount", "funding.Owner"].map((key) => <th className="px-5 py-3 font-medium" key={key}>{t(key)}</th>)}</tr></thead><tbody className="divide-y divide-ui-border">{data.items.map((o) => <tr key={o.ownerId}><td className="px-5 py-4 font-medium text-text-primary">{o.ownerName}</td><td className="px-5 py-4"><Badge tone={o.status === "Accepted" ? "active" : o.status === "Pending" ? "pending" : "ended"}>{t(`participation.${o.status}`)}</Badge></td><td className="px-5 py-4 text-text-secondary">{date(o.acceptedAt)}</td><td className="px-5 py-4 tabular-nums">{number(o.metrics.completed)}</td><td className="px-5 py-4 tabular-nums">{number(o.metrics.held)}</td><td className="px-5 py-4 tabular-nums">{money(o.metrics.discount)}</td><td className="px-5 py-4 tabular-nums">{money(o.metrics.ownerShare)}</td></tr>)}</tbody></table></div><div className="space-y-3 px-4 pb-4 md:hidden">{data.items.map((o) => <article key={o.ownerId} className="rounded-xl border border-ui-border p-4"><div className="flex justify-between gap-2"><strong className="text-sm text-text-primary">{o.ownerName}</strong><Badge tone={o.status === "Accepted" ? "active" : "ended"}>{t(`participation.${o.status}`)}</Badge></div><p className="mt-3 text-xs text-text-muted">{t("joinedAt")}: {date(o.acceptedAt)} · {t("completedCount", { count: o.metrics.completed })}</p><p className="mt-2 text-xs text-text-secondary">{t("discount")}: {money(o.metrics.discount)} · {t("funding.Owner")}: {money(o.metrics.ownerShare)}</p></article>)}</div>{!data.items.length && <p className="p-8 text-center text-sm text-text-muted">{t("noOwners")}</p>}<Pagination {...data} onChange={setPage} /></>}
  </Panel>;
}

function CampaignTerms({ item: p }: { item: Promotion }) {
  const { t } = useTranslation("promotionAdmin");
  const { date, number, money } = usePromotionFormat();
  const rows = [
    ["code", p.code], ["scopeLabel", p.ownerId ? `${t("scope.OwnerSpecific")} · ${p.ownerName || `#${p.ownerId}`}` : t(`scope.${promotionScope(p)}`)],
    ["fundingLabel", t(`funding.${p.whoBears}`)], ["discountTypeLabel", t(`discountType.${p.discountType}`)],
    ["discountValue", p.discountType === "Fixed" ? money(p.discountValue) : `${p.discountValue}%`],
    ["cap", p.maxDiscountAmount != null ? money(p.maxDiscountAmount) : t("unlimited")],
    ["minimum", p.minOrderAmount != null ? money(p.minOrderAmount) : t("noMinimum")],
    ["vehicleLabel", t(`vehicle.${p.vehicleType}`)], ["start", date(p.startAt)], ["end", p.endAt ? date(p.endAt) : t("noEnd")],
    ["quota", number(p.maxUsageCount)], ["creator", `${t(`creatorRole.${p.createdByRole}`)}${p.createdByUserId ? ` #${p.createdByUserId}` : ""}`],
  ];
  if (p.whoBears === "Shared") rows.splice(3, 0, ["share", `${t("funding.Owner")} ${p.ownerBearsPercent ?? "—"}% · ${t("funding.System")} ${p.ownerBearsPercent != null ? 100 - p.ownerBearsPercent : "—"}%`]);
  return <Panel title={t("terms")} description={p.description}><dl className="grid gap-x-8 px-5 pb-5 lg:grid-cols-2">{rows.map(([label, value]) => <div key={label} className="flex justify-between gap-5 border-b border-ui-border py-4 text-sm"><dt className="text-text-muted">{t(label)}</dt><dd className="max-w-[65%] break-words text-right font-medium text-text-primary">{value}</dd></div>)}</dl><p className="px-5 pb-5 text-xs leading-6 text-text-muted">{t("policyLockHint")}</p></Panel>;
}

export default function PromotionCampaignDetail({ id, revision, userId, onBack, onEdit }: { id: number; revision: number; userId?: number; onBack: () => void; onEdit: (item: Promotion) => void }) {
  const { t } = useTranslation("promotionAdmin");
  const { date, number } = usePromotionFormat();
  const [tab, setTab] = useState("overview");
  const [retry, setRetry] = useState(0);
  const query = usePromotionQuery(`detail:${id}:${revision}:${retry}`, async (signal) => {
    const [item, report] = await Promise.all([getPromotion(id), getPromotionReport({}, id, signal)]);
    return { item, report };
  });
  const data = query.data;
  const item = data?.item;
  const report = data?.report;
  return <div className="space-y-5"><button onClick={onBack} className="inline-flex items-center gap-2 text-xs text-text-muted hover:text-brand-700"><ArrowLeft className="h-4 w-4" />{t("back")}</button><QueryState {...query} retry={() => setRetry((x) => x + 1)} />
    {item && report && !query.loading && <>
      <header className="flex flex-wrap items-start justify-between gap-5"><div className="flex min-w-0 gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300"><Ticket className="h-6 w-6" /></span><div className="min-w-0"><p className="font-mono text-xs text-text-muted">{item.code}</p><h1 className="mt-1 break-words text-2xl font-bold text-text-primary">{item.name}</h1><div className="mt-3"><StatusBadges item={item} userId={userId} /></div><p className="mt-3 text-xs text-text-muted">{t(`scope.${promotionScope(item)}`)} · {t(`funding.${item.whoBears}`)} · {date(item.startAt)} – {item.endAt ? date(item.endAt) : t("noEnd")}</p></div></div><div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => onEdit(item)}><Pencil className="h-4 w-4" />{t("edit")}</Button><ExportReport report={report} code={item.code} /></div></header>
      <p className="text-xs leading-6 text-text-muted">{t("wholeCampaign")} · {t("reportBasis")} · {date(report.from)} – {date(report.to)}</p>
      <nav className="flex gap-6 overflow-x-auto border-b border-ui-border" aria-label={t("detailNavigation")}>{["overview", "history", ...(isGlobalPromotion(item) ? ["owners"] : []), "terms"].map((key) => <button key={key} aria-pressed={tab === key} onClick={() => setTab(key)} className={`shrink-0 border-b-2 px-1 pb-3 text-sm font-medium ${tab === key ? "border-brand-600 text-brand-700 dark:text-brand-300" : "border-transparent text-text-muted"}`}>{t(key)}</button>)}</nav>
      {tab === "overview" && <><ReportMetrics metrics={report.summary} /><Panel title={t("quota")} description={t("quotaUsed", { used: number(item.usageCount), max: number(item.maxUsageCount) })}><div className="px-5 pb-5"><div className="mb-2 flex justify-between text-xs text-text-muted"><span>{number(item.usageCount)} / {number(item.maxUsageCount)}</span><strong>{item.maxUsageCount ? Math.round(item.usageCount / item.maxUsageCount * 100) : 0}%</strong></div><div className="h-2 rounded-full bg-surface-subtle" role="progressbar" aria-label={t("quota")} aria-valuemin={0} aria-valuemax={item.maxUsageCount} aria-valuenow={Math.min(item.usageCount, item.maxUsageCount)}><div className="h-full rounded-full bg-brand-500" style={{ width: `${item.maxUsageCount ? Math.min(100, item.usageCount / item.maxUsageCount * 100) : 0}%` }} /></div><p className="mt-2 text-xs text-text-muted">{t("quotaHelp")}</p></div></Panel><div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]"><UsageTrend report={report} /><FundingDonut metrics={report.summary} /></div><Panel title={t("bookingDistribution")} description={t("bookingDistributionHelp")}><div className="space-y-4 px-5 pb-5">{report.bookingStatuses.map((s) => <div key={s.status} className="grid grid-cols-[110px_minmax(0,1fr)_48px] items-center gap-3 text-xs"><span className="break-words text-text-secondary">{t(`bookingStatuses.${s.status}`, { defaultValue: s.status })}</span><div className="h-2 rounded bg-surface-subtle"><div className="h-full rounded bg-brand-500" style={{ width: `${report.summary.total ? s.count / report.summary.total * 100 : 0}%` }} /></div><span className="text-right tabular-nums text-text-muted">{number(s.count)}</span></div>)}{!report.summary.total && <p className="text-sm text-text-muted">{t("noHistory")}</p>}</div></Panel></>}
      {tab === "history" && <UsageHistory id={id} revision={revision} />}
      {tab === "owners" && isGlobalPromotion(item) && <CampaignOwners item={item} revision={revision} />}
      {tab === "terms" && <CampaignTerms item={item} />}
      <AttributionNote other={report.summary.other} />
    </>}
  </div>;
}
