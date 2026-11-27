import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Banknote, CalendarCheck, CarFront, ChartNoAxesCombined, CircleAlert, Clock3, FileCheck2, Headphones, IdCard, PieChart, Scale, ShieldCheck, TriangleAlert } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { getFormatLocale } from "@/i18n/formatLocale";
import { cn } from "@/utils/cn";
import { DonutChart, TrendChart } from "./OperationsCharts";
import { DashboardError, DashboardLoading, DashboardMasthead, DashboardMetric, DashboardPanel, LiveDashboardControls } from "./OperationsDashboardUi";
import { dashboardButton, formatCount, formatWorkTime } from "./dashboardFormat";
import { getOperationsWorkspace, type OperationsActivity, type OperationsQueue, type OperationsTask, type QueueKind, type QueueScope } from "./operationsWorkspaceService";
import { useLiveOperations } from "./useLiveOperations";

const scopes = ["all", "mine", "unassigned"] as const;
const queueMeta = {
  support: { icon: Headphones, tone: "teal", path: "support-tickets" },
  vehicles: { icon: CarFront, tone: "brand", path: "vehicle-listings" },
  documents: { icon: FileCheck2, tone: "sky", path: "vehicle-documents" },
  licenses: { icon: FileCheck2, tone: "teal", path: "driver-license-verifications" },
  identity: { icon: IdCard, tone: "amber", path: "national-id-verifications" },
  bookings: { icon: CalendarCheck, tone: "sky", path: "bookings" },
  disputes: { icon: Scale, tone: "amber", path: "disputes" },
  violations: { icon: TriangleAlert, tone: "rose", path: "violations" },
  withdrawals: { icon: Banknote, tone: "teal", path: "withdrawals" },
};
const statusColors: Record<string, string> = {
  Pending: "var(--ops-chart-amber)", Approved: "var(--ops-chart-brand)", Confirmed: "var(--ops-chart-brand)",
  DepositPaid: "var(--ops-chart-sky)", InProgress: "#2563eb", Returning: "#7c3aed", Returned: "#0891b2",
  Completed: "var(--ops-chart-teal)", Cancelled: "var(--ops-chart-muted)", Rejected: "var(--ops-chart-rose)",
};

type QueueGroup = "review" | "support";
type QueueTab = QueueKind | "all" | "overdue";
type TaskRow = OperationsTask & { kind: QueueKind };

const queueGroupMeta: Record<QueueGroup, { icon: typeof CarFront; title: string; description: string; kinds: QueueKind[] }> = {
  review: { icon: CarFront, title: "queue.reviewTitle", description: "queue.reviewDescription", kinds: ["vehicles", "documents", "licenses", "identity"] },
  support: { icon: Headphones, title: "queue.supportTitle", description: "queue.supportDescription", kinds: ["support", "disputes", "violations", "bookings", "withdrawals"] },
};

function taskHref(root: string, kind: QueueKind, id: number, externalId?: string | null) {
  const base = `${root}/${queueMeta[kind].path}`;
  if (kind === "violations") return `${base}/${externalId}`;
  if (kind === "licenses" || kind === "identity") return `${base}?requestId=${id}`;
  if (kind === "withdrawals") return `${base}?withdrawalId=${id}`;
  return kind === "disputes" ? `${base}?disputeId=${id}` : `${base}/${id}`;
}

function priorityRank(row: TaskRow) {
  if (row.dueState === "overdue") return 0;
  if (row.priority === "Urgent") return 1;
  if (row.dueState === "dueSoon") return 2;
  if (row.priority === "High") return 3;
  return 4;
}

function rowsFor(queues: OperationsQueue[], group: QueueGroup, tab: QueueTab) {
  const visibleKinds = queueGroupMeta[group].kinds;
  const all = queues.filter((queue) => visibleKinds.includes(queue.kind))
    .flatMap((queue) => queue.items.map((task) => ({ ...task, kind: queue.kind })));
  if (tab === "overdue") return all.filter((task) => task.dueState === "overdue");
  const selected = tab === "all" ? all : all.filter((task) => task.kind === tab);
  return selected.sort((a, b) => priorityRank(a) - priorityRank(b) ||
    (a.dueAt ?? a.createdAt).localeCompare(b.dueAt ?? b.createdAt) || a.id - b.id || (a.externalId ?? "").localeCompare(b.externalId ?? "")).slice(0, tab === "all" ? 10 : 8);
}

const shortDate = { day: "2-digit", month: "2-digit" } as const;
const shortTime = { ...shortDate, hour: "2-digit", minute: "2-digit" } as const;
const dayLabel = (date: string) => formatWorkTime(`${date}T12:00:00+07:00`, shortDate);
const formatMoney = (amount: number) => new Intl.NumberFormat(getFormatLocale(), { style: "currency", currency: "VND", notation: "compact" }).format(amount);
const tabStyle = "shrink-0 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500";

function WorkQueueGroup({ queues, root, overdueCount, scope, setScope, group, tab, setTab, busy, anchorRef }: {
  queues: OperationsQueue[]; root: string; overdueCount: number; scope: QueueScope; group: QueueGroup;
  setScope: (scope: QueueScope) => void; tab: QueueTab; setTab: (tab: QueueTab) => void; busy: boolean; anchorRef: (node: HTMLDivElement | null) => void;
}) {
  const { t } = useTranslation("operationsDashboard");
  const [frozen, setFrozen] = useState<{ scope: QueueScope; tab: QueueTab; rows: TaskRow[] } | null>(null);
  const queueBody = useRef<HTMLDivElement>(null);
  const meta = queueGroupMeta[group];
  const latest = rowsFor(queues, group, tab);
  const rows = frozen?.tab === tab && frozen.scope === scope ? frozen.rows : latest;
  const hasChanges = rows !== latest && JSON.stringify(rows) !== JSON.stringify(latest);
  const counts = Object.fromEntries(queues.map(({ kind, count }) => [kind, count])) as Record<QueueKind, number>;
  const tabs: QueueTab[] = ["all", ...(group === "support" && (overdueCount > 0 || tab === "overdue") ? ["overdue" as const] : []), ...meta.kinds];
  const total = tab === "all" ? meta.kinds.reduce((sum, kind) => sum + (counts[kind] ?? 0), 0)
    : tab === "overdue" ? overdueCount : counts[tab as QueueKind] ?? 0;
  const destination = tab === "overdue" ? `${root}/support-tickets/quality`
    : tab === "all" ? `${root}/${group === "review" ? "vehicle-listings" : "support-tickets"}`
      : `${root}/${queueMeta[tab as QueueKind].path}${tab === "vehicles" ? "?status=Pending" : ""}`;
  const freeze = () => setFrozen((previous) => previous?.scope === scope && previous.tab === tab ? previous : { scope, tab, rows: latest });

  return <div ref={anchorRef} tabIndex={-1} className={cn("ops-dash-queue min-w-0 scroll-mt-20 rounded-2xl focus:outline-none", group === "review" ? "ops-dash-queue-review" : "ops-dash-queue-support")}>
    <DashboardPanel icon={meta.icon} title={t(meta.title)} subtitle={t(meta.description)}
      action={<div className="flex flex-wrap items-center gap-2">
        {group === "support" && <select className="min-h-9 rounded-lg border border-ui-border bg-surface-card px-2.5 text-xs font-semibold" aria-label={t("queue.scopeLabel")} value={scope}
          onChange={(event) => { setFrozen(null); setScope(event.target.value as QueueScope); }}>
          {scopes.map((value) => <option key={value} value={value}>{t(`scope.${value}`)}</option>)}
        </select>}
        <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold tabular-nums text-brand-700 dark:bg-brand-950/50 dark:text-brand-200">{formatCount(meta.kinds.reduce((sum, kind) => sum + (counts[kind] ?? 0), 0))}</span>
      </div>}>
    <div className="ops-dash-queue-tabs" role="group" aria-label={t("queue.tabLabel")}>
      {tabs.map((value) => {
        const count = value === "all" ? meta.kinds.reduce((sum, kind) => sum + (counts[kind] ?? 0), 0)
          : value === "overdue" ? overdueCount : counts[value as QueueKind] ?? 0;
        return <button type="button" key={value} aria-pressed={tab === value} className={cn(tabStyle, tab === value ? "bg-brand-600 text-white" : "bg-surface-subtle text-text-secondary hover:text-brand-600")}
          onClick={() => { setFrozen(null); setTab(value); }}>
          {t(value === "all" ? "queue.all" : `kinds.${value}`)}<span className="ml-1.5 tabular-nums opacity-85">{formatCount(count)}</span>
        </button>;
      })}
    </div>
    {group === "support" && scope !== "all" && <p className="border-b border-ui-border bg-surface-base px-5 py-2 text-[11px] text-text-secondary">{t("queue.scopeNote")}</p>}
    <div ref={queueBody} onMouseLeave={() => { if (!queueBody.current?.contains(document.activeElement)) setFrozen(null); }}
      onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget) && !event.currentTarget.matches(":hover")) setFrozen(null); }} aria-busy={busy}>
    <div aria-live="polite" className="flex min-h-9 items-center justify-between px-4 py-1 text-[11px] sm:px-5">
      <span className="text-text-muted">{t("queue.showing", { visible: rows.length, total })}</span>
      {hasChanges && <button type="button" className="rounded-md bg-brand-600 px-2 py-1 font-semibold text-white" onClick={() => setFrozen({ scope, tab, rows: latest })}>{t("queue.applyUpdates")}</button>}
    </div>
    <div onMouseEnter={freeze} onFocusCapture={freeze}>
      {rows.length ? <ul className="divide-y divide-ui-border border-y border-ui-border">
      {rows.map((row) => {
          const { icon: Icon, tone } = queueMeta[row.kind];
          return <li key={`${row.kind}:${row.externalId ?? row.id}:${row.reference}`} data-tone={tone}>
            <Link to={taskHref(root, row.kind, row.id, row.externalId)} state={{ from: root }} className="group grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-2.5 hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] sm:px-5">
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="ops-dash-icon !size-8 !rounded-lg"><Icon size={15} aria-hidden="true" /></span>
                <span className="min-w-0"><strong className="block truncate text-sm text-text-primary">{row.reference || `#${row.id}`}</strong><span className="block truncate text-[11px] text-text-muted">{t(`kinds.${row.kind}`)}</span></span>
              </span>
              <span className="col-start-1 row-start-2 flex min-w-0 flex-wrap items-center gap-1.5 pl-10 text-[11px] text-text-secondary sm:col-start-2 sm:row-start-1 sm:pl-0">
                <span className="rounded-md bg-surface-subtle px-1.5 py-0.5 font-semibold">{t(`status.${row.status}`, { defaultValue: row.status })}</span>
                {(row.dueState || row.priority === "Urgent" || row.priority === "High") && <span className={cn("rounded-md px-1.5 py-0.5 font-semibold", row.dueState === "overdue" || row.priority === "Urgent" ? "bg-rose-500/10 text-rose-700 dark:text-rose-300" : "bg-amber-500/10 text-amber-800 dark:text-amber-300")}>{row.dueState ? t(`due.${row.dueState}`) : t(`priority.${row.priority}`)}</span>}
              </span>
              <span className="col-start-2 row-span-2 row-start-1 flex shrink-0 items-center gap-2 text-xs text-text-muted sm:col-start-3 sm:row-span-1">
                <time dateTime={row.dueAt ?? row.createdAt} title={t(row.dueAt ? row.kind === "bookings" ? "queue.scheduledAt" : "queue.dueAt" : "queue.createdAt")}>{formatWorkTime(row.dueAt ?? row.createdAt, shortTime)}</time>
                <ArrowUpRight className="size-4 group-hover:text-brand-500" aria-hidden="true" />
              </span>
            </Link>
          </li>;
        })}
      </ul> : <div className="grid min-h-36 place-content-center gap-2 px-5 py-6 text-center text-sm text-text-muted"><ShieldCheck className="mx-auto size-5 text-brand-500" />{t("queue.empty")}</div>}
    </div>
    </div>
    {destination && <Link to={destination} className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">{t("queue.viewAll")}<ArrowRight className="size-3.5" /></Link>}
  </DashboardPanel>
  </div>;
}

function ActivityFeed({ activity, root }: { activity: OperationsActivity[]; root: string }) {
  const { t } = useTranslation("operationsDashboard");
  return <DashboardPanel icon={Activity} title={t("activity.title")} subtitle={t("activity.description")}>
    {activity.length ? <ul className="max-h-[31rem] divide-y divide-ui-border overflow-y-auto border-t border-ui-border">
      {activity.map((event) => {
        const { icon: Icon, tone } = queueMeta[event.kind];
        return <li key={`${event.kind}:${event.externalId ?? event.id}:${event.action}:${event.at}:${event.status}`} data-tone={tone} className="ops-dash-event">
          <Link to={taskHref(root, event.kind, event.id, event.externalId)} state={{ from: root }} className="flex items-start gap-2.5 px-4 py-3 hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500">
            <span className="ops-dash-icon !size-8 !rounded-lg"><Icon size={15} aria-hidden="true" /></span>
            <span className="min-w-0 flex-1">
              <strong className="block text-xs leading-relaxed text-text-primary">{event.action === "created" ? t(`activity.new.${event.kind}`) : event.action === "updated" ? t(`activity.updated.${event.kind}`) : t("activity.status", { kind: t(`kinds.${event.kind}`), status: t(`status.${event.status}`, { defaultValue: event.status ?? "" }) })}</strong>
              <span className="mt-0.5 block truncate text-xs text-text-muted">{event.reference || (event.id ? `#${event.id}` : `#${event.externalId}`)}</span>
            </span>
            <time dateTime={event.at} className="shrink-0 text-[10px] tabular-nums text-text-muted">{formatWorkTime(event.at, shortTime)}</time>
          </Link>
        </li>;
      })}
    </ul> : <p className="px-5 py-12 text-center text-sm text-text-muted">{t("activity.empty")}</p>}
  </DashboardPanel>;
}

export default function OperationsDashboard({ role }: { role: "Admin" | "Staff" }) {
  const { t } = useTranslation("operationsDashboard");
  const root = role === "Admin" ? "/admin" : "/staff";
  const [scope, setScope] = useState<QueueScope>("all");
  const [reviewTab, setReviewTab] = useState<QueueTab>("all");
  const [supportTab, setSupportTab] = useState<QueueTab>("all");
  const reviewAnchor = useRef<HTMLDivElement>(null);
  const supportAnchor = useRef<HTMLDivElement>(null);
  const load = useCallback(async (signal: AbortSignal) => ({ data: await getOperationsWorkspace(scope, signal), scope }), [scope]);
  const live = useLiveOperations("workspace", load);
  const data = live.data?.data;
  const scopeReady = live.data?.scope === scope;
  const queues = (data?.queues ?? []).filter(({ kind }) => scopeReady || !["support", "disputes", "violations"].includes(kind));
  const counts = Object.fromEntries(queues.map(({ kind, count }) => [kind, count])) as Record<QueueKind, number>;
  const trendFor = (...queueKinds: QueueKind[]) => {
    const points = new Map<string, number>();
    queues.filter((queue) => queueKinds.includes(queue.kind)).forEach((queue) => {
      (queue.trend ?? []).forEach((point) => points.set(point.date, (points.get(point.date) ?? 0) + point.count));
    });
    return [...points].sort(([left], [right]) => left.localeCompare(right)).map(([, value]) => value);
  };

  function openQueue(value: QueueTab) {
    if (value === "vehicles" || value === "documents" || value === "licenses" || value === "identity") {
      setReviewTab(value);
      reviewAnchor.current?.scrollIntoView({ block: "nearest" });
      reviewAnchor.current?.focus({ preventScroll: true });
      return;
    }
    setSupportTab(value);
    supportAnchor.current?.scrollIntoView({ block: "nearest" });
    supportAnchor.current?.focus({ preventScroll: true });
  }

  return <div className="ops-dash mx-auto max-w-[1500px] space-y-5 pb-8">
    <DashboardMasthead icon={Activity} title={t("title")} description={t(role === "Admin" ? "adminDescription" : "staffDescription")}>
      <LiveDashboardControls {...live} />
    </DashboardMasthead>
    {!data && (live.busy ? <DashboardLoading /> : <DashboardError retry={live.refresh} />)}
    {data && <>
      <section aria-label={t("metrics.label")} className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <DashboardMetric icon={CircleAlert} tone="rose" label={t("kinds.overdue")} value={scopeReady ? data.overdueTickets : "–"} detail={t("metrics.overdue")} trend={scopeReady ? (data.overdueTrend ?? []).map((point) => point.count) : []} trendLabel={t("metrics.trend7")} trendDescription={t("metrics.overdueTrendBasis")} onClick={() => openQueue("overdue")} />
        <DashboardMetric icon={Headphones} tone="teal" label={t("metrics.supportTitle")} value={counts.support ?? "–"} detail={t("metrics.support")} trend={trendFor("support")} trendLabel={t("metrics.trend7")} onClick={() => openQueue("support")} />
        <DashboardMetric icon={CarFront} label={t("metrics.vehiclesTitle")} value={(counts.vehicles ?? 0) + (counts.documents ?? 0)} detail={t("metrics.vehicles")} trend={trendFor("vehicles", "documents")} trendLabel={t("metrics.trend7")} onClick={() => openQueue((counts.vehicles ?? 0) > 0 ? "vehicles" : "documents")} />
        <DashboardMetric icon={Scale} tone="amber" label={t("metrics.disputesTitle")} value={counts.disputes ?? "–"} detail={t("metrics.disputes")} trend={trendFor("disputes")} trendLabel={t("metrics.trend7")} onClick={() => openQueue("disputes")} />
        <DashboardMetric icon={CalendarCheck} tone="sky" label={t("metrics.bookingsTitle")} value={data.todayBookings} detail={t("metrics.bookings")} trend={data.bookingTrend.slice(-7).map((point) => point.count)} trendLabel={t("metrics.trend7")} onClick={() => openQueue("bookings")} />
        <DashboardMetric icon={IdCard} tone="amber" label={t("metrics.identityTitle")} value={(counts.licenses ?? 0) + (counts.identity ?? 0)} detail={t("metrics.identity")} trend={trendFor("licenses", "identity")} trendLabel={t("metrics.trend7")} onClick={() => openQueue((counts.licenses ?? 0) > 0 ? "licenses" : "identity")} />
        <DashboardMetric icon={TriangleAlert} tone="rose" label={t("metrics.violationsTitle")} value={counts.violations ?? "–"} detail={t("metrics.violations")} trend={trendFor("violations")} trendLabel={t("metrics.trend7")} onClick={() => openQueue("violations")} />
        <DashboardMetric icon={Banknote} tone="teal" label={t("metrics.withdrawalsTitle")} value={counts.withdrawals ?? 0} detail={t("metrics.withdrawals")} trend={trendFor("withdrawals")} trendLabel={t("metrics.trend7")} onClick={() => openQueue("withdrawals")} />
      </section>
      <div className="ops-dash-queue-groups grid items-start gap-5 xl:grid-cols-2">
        <WorkQueueGroup anchorRef={(node) => { reviewAnchor.current = node; }} queues={queues} tab={reviewTab} setTab={setReviewTab} group="review" overdueCount={0} root={root} scope="all" setScope={setScope} busy={live.busy} />
        <WorkQueueGroup anchorRef={(node) => { supportAnchor.current = node; }} queues={queues} tab={supportTab} setTab={setSupportTab} group="support" overdueCount={scopeReady ? data.overdueTickets : 0} root={root} scope={scope} setScope={setScope} busy={live.busy} />
      </div>
      <ActivityFeed root={root} activity={data.activity} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <DashboardPanel icon={ChartNoAxesCombined} title={t("charts.bookings")} subtitle={t("charts.last14")}
          action={<Link to={`${root}/reports`} className={dashboardButton}>{t("charts.reports")}<ArrowRight className="size-3.5" /></Link>}>
          <TrendChart data={data.bookingTrend.map(({ date, count }) => ({ label: dayLabel(date), value: count }))} />
        </DashboardPanel>
        <DashboardPanel icon={PieChart} title={t("charts.statuses")} subtitle={t("charts.statusesPeriod")}>
          <DonutChart totalLabel={t("charts.bookingTotal")} data={data.bookingStatuses.map(({ status, count }) => ({ key: status, label: t(`status.${status}`, { defaultValue: status }), value: count, color: statusColors[status] ?? "var(--ops-chart-muted)" }))} />
        </DashboardPanel>
        {role === "Admin" && data.revenueTrend && <DashboardPanel icon={Banknote} className="xl:col-span-2" title={t("charts.revenue")} subtitle={t("charts.revenuePeriod")}
          action={<Link to="/admin/dashboard/analytics" className={dashboardButton}>{t("charts.analytics")}<ArrowRight className="size-3.5" /></Link>}>
          <TrendChart data={data.revenueTrend.map(({ date, revenue }) => ({ label: dayLabel(date), value: revenue }))} formatValue={formatMoney} />
        </DashboardPanel>}
      </div>
    </>}
    <DashboardPanel title={t("shortcuts.title")} icon={ArrowDownRight}>
      <div className="flex flex-wrap gap-2 px-4 pb-4 sm:px-5">
        {[
          { path: "posts", icon: CarFront, label: "posts" },
          { path: "vehicle-documents", icon: FileCheck2, label: "documents" },
          { path: "driver-license-verifications", icon: FileCheck2, label: "licenses" },
          { path: "national-id-verifications", icon: IdCard, label: "identity" },
          { path: "support-tickets/quality", icon: Clock3, label: "quality" },
          { path: "withdrawals", icon: Banknote, label: "withdrawals" },
        ].map(({ path, icon: Icon, label }) => <Link key={path} to={`${root}/${path}`} className={dashboardButton}><Icon className="size-4 text-brand-500" />{t(`shortcuts.${label}`)}</Link>)}
      </div>
    </DashboardPanel>
  </div>;
}
