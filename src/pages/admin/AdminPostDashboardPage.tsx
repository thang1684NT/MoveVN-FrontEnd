import { ArrowRight, ArrowUpRight, Bike, CarFront, ChartColumn, CheckCircle2, Clock3, Layers3, List, PieChart, Plus, UsersRound } from "lucide-react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { getPostStats } from "@/features/admin/services/adminPostManagementService";
import { ColumnChart, DonutChart } from "@/features/operations/OperationsCharts";
import { DashboardError, DashboardLoading, DashboardMasthead, DashboardMetric, DashboardPanel, LiveDashboardControls } from "@/features/operations/OperationsDashboardUi";
import { dashboardButton, formatCount, formatWorkTime } from "@/features/operations/dashboardFormat";
import { useLiveOperations } from "@/features/operations/useLiveOperations";
import { getFormatLocale } from "@/i18n/formatLocale";
import { cn } from "@/utils/cn";

const periods = [7, 30, 90];
const typeColors: Record<string, string> = { Car: "var(--ops-chart-brand)", Motorbike: "var(--ops-chart-sky)" };
const listingColors: Record<string, string> = {
  Pending: "bg-amber-500/10 text-amber-800 dark:text-amber-300",
  Approved: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
  Rejected: "bg-rose-500/10 text-rose-800 dark:text-rose-300",
};

export default function AdminPostDashboardPage({ role = "Admin" }: { role?: "Admin" | "Staff" }) {
  const { t } = useTranslation("operationsDashboard");
  const root = role === "Admin" ? "/admin" : "/staff";
  const listings = `${root}/vehicle-listings`;
  const [days, setDays] = useState(30);
  const [vehicleType, setVehicleType] = useState("");
  const load = useCallback(async (signal: AbortSignal) => ({
    stats: await getPostStats(role, { days, vehicleType: vehicleType || undefined }, signal), days, vehicleType,
  }), [days, role, vehicleType]);
  const live = useLiveOperations("posts", load);
  const data = live.data?.stats;
  const recent = live.data?.vehicleType === vehicleType ? data?.recentPosts ?? [] : [];
  const typeLabel = (type: string) => t(`posts.type.${type}`, { defaultValue: type });
  const currency = new Intl.NumberFormat(getFormatLocale(), { style: "currency", currency: "VND" });

  return <div className="ops-dash mx-auto max-w-[1500px] space-y-5 pb-8">
    <DashboardMasthead icon={CarFront} title={t("posts.title")} description={t("posts.description")}>
      <LiveDashboardControls {...live} />
    </DashboardMasthead>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Link to={`${listings}?status=Pending`} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500">
          <Clock3 className="size-4" />{t("posts.reviewQueue")}
        </Link>
        <Link to={listings} className={dashboardButton}><List className="size-4" />{t("posts.listings")}</Link>
        {role === "Admin" && <Link to="/admin/posts/owners" className={dashboardButton}><UsersRound className="size-4" />{t("posts.ownersPage")}</Link>}
      </div>
      <div role="group" aria-label={t("posts.periodLabel")} className="flex flex-wrap items-center gap-1 rounded-xl border border-ui-border bg-surface-card p-1">
        {periods.map((value) => <button type="button" key={value} aria-pressed={days === value} onClick={() => setDays(value)}
          className={cn("min-h-8 rounded-lg px-2.5 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500", days === value ? "bg-brand-600 text-white" : "text-text-secondary hover:text-brand-600")}>
          {t("posts.days", { value })}
        </button>)}
      </div>
    </div>
    {!data && (live.busy ? <DashboardLoading /> : <DashboardError retry={live.refresh} />)}
    {data && <>
      <section aria-label={t("posts.metrics")} className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        <DashboardMetric icon={Layers3} label={t("posts.total")} value={data.totalVehicles} detail={t("posts.totalDetail")} />
        <DashboardMetric icon={Plus} tone="sky" label={t("posts.added")} value={live.data?.days === days ? data.addedInPeriod : "–"} detail={t("posts.days", { value: days })} />
        <DashboardMetric icon={Clock3} tone="amber" label={t("status.Pending")} value={data.pendingListings} detail={t("posts.pendingDetail")} />
        <DashboardMetric icon={CheckCircle2} tone="teal" label={t("status.Approved")} value={data.approvedListings} detail={t("posts.approvedDetail")} />
        <DashboardMetric icon={UsersRound} tone="sky" label={t("posts.ownerCount")} value={data.totalOwners} detail={t("posts.ownersDetail")} />
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <DashboardPanel icon={Layers3} title={t("posts.breakdown")} subtitle={t("posts.breakdownPeriod", { days })}>
          <div className="grid border-t border-ui-border px-4 sm:grid-cols-2 sm:px-5">
            {data.vehicleTypes.map((item) => {
              const isCar = item.vehicleType === "Car";
              const Icon = isCar ? CarFront : item.vehicleType === "Motorbike" ? Bike : Layers3;
              return <article key={item.vehicleType} data-tone={isCar ? "brand" : "sky"} className="min-w-0 border-ui-border py-4 [&:nth-child(n+2)]:border-t sm:px-4 sm:odd:pl-0 sm:even:border-l sm:[&:nth-child(2)]:border-t-0">
                <div className="flex items-center gap-2"><span className="ops-dash-icon !size-8"><Icon size={16} /></span><h3 className="font-bold text-text-primary">{typeLabel(item.vehicleType)}</h3></div>
                <strong className="mt-3 block text-3xl font-bold tabular-nums text-text-primary">{formatCount(item.total)}</strong>
                <p className="text-xs text-text-muted">{t("posts.inSystem")}</p>
                <dl className="mt-3 grid grid-cols-3 gap-1 border-t border-ui-border pt-3 text-[10px] leading-tight text-text-secondary">
                  <div><dt>{t("posts.added")}</dt><dd className="mt-0.5 text-sm font-bold tabular-nums text-brand-700 dark:text-brand-300">{live.data?.days === days ? formatCount(item.addedInPeriod) : "–"}</dd></div>
                  <div><dt>{t("status.Pending")}</dt><dd className="mt-0.5 text-sm font-bold tabular-nums text-text-primary">{formatCount(item.pending)}</dd></div>
                  <div><dt>{t("status.Approved")}</dt><dd className="mt-0.5 text-sm font-bold tabular-nums text-text-primary">{formatCount(item.approved)}</dd></div>
                </dl>
                {(isCar || item.vehicleType === "Motorbike") && <Link to={`${listings}?vehicleType=${item.vehicleType}`} className="mt-3 inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">
                  {t("posts.viewType", { type: typeLabel(item.vehicleType) })}<ArrowUpRight className="size-3.5" />
                </Link>}
              </article>;
            })}
          </div>
        </DashboardPanel>
        <DashboardPanel icon={PieChart} title={t("posts.typeShare")} subtitle={t("posts.inventoryScope")}>
          <DonutChart totalLabel={t("posts.total")} data={data.vehicleTypes.map(({ vehicleType: type, total }) => ({ key: type, value: total, label: typeLabel(type), color: typeColors[type] ?? "var(--ops-chart-muted)" }))} />
        </DashboardPanel>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <DashboardPanel icon={ChartColumn} title={t("posts.monthly")} subtitle={t("posts.monthlyPeriod")}>
          <ColumnChart data={data.monthlyPostStats.map(({ month }) => ({ label: month, values: data.vehicleTypes.map(({ vehicleType: type }) => ({
            key: type, label: typeLabel(type), color: typeColors[type] ?? "var(--ops-chart-muted)",
            value: data.monthlyPostTypes.find((item) => item.month === month && item.vehicleType === type)?.count ?? 0,
          })) }))} />
        </DashboardPanel>
        <DashboardPanel icon={PieChart} title={t("posts.statusShare")} subtitle={t("posts.inventoryScope")}>
          <DonutChart totalLabel={t("posts.total")} data={[
            { key: "Pending", label: t("status.Pending"), value: data.pendingListings, color: "var(--ops-chart-amber)" },
            { key: "Approved", label: t("status.Approved"), value: data.approvedListings, color: "var(--ops-chart-teal)" },
            { key: "Rejected", label: t("status.Rejected"), value: data.rejectedListings, color: "var(--ops-chart-rose)" },
            { key: "Hidden", label: t("status.Hidden"), value: data.hiddenListings, color: "var(--ops-chart-muted)" },
          ]} />
        </DashboardPanel>
      </div>

      <DashboardPanel icon={List} title={t("posts.recent")} subtitle={t("posts.recentDetail")}
        action={<select className="min-h-10 max-w-full rounded-xl border border-ui-border bg-surface-card px-3 text-sm font-semibold" aria-label={t("posts.typeFilter")} value={vehicleType} onChange={(event) => setVehicleType(event.target.value)}>
          <option value="">{t("posts.allTypes")}</option>
          {data.vehicleTypes.map(({ vehicleType: type }) => <option key={type} value={type}>{typeLabel(type)}</option>)}
        </select>}>
        {live.data?.vehicleType !== vehicleType && <p role="status" className="border-t border-ui-border px-5 py-8 text-center text-sm text-text-muted">{t(live.error ? "loadError" : "loading")}</p>}
        {live.data?.vehicleType === vehicleType && <div className="ops-table-scroll border-t border-ui-border">
          <table className="ops-data-table min-w-[640px] text-left">
            <thead><tr>
              {["vehicle", "typeFilter", "price", "status", "addedAt"].map((key) => <th key={key} scope="col" className="whitespace-nowrap px-4">{t(`posts.${key}`)}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-ui-border">
              {recent.map((post) => <tr key={post.id}>
                <td className="px-4"><Link to={`${listings}/${post.id}`} state={{ from: `${root}/posts` }} className="inline-flex items-center gap-1 font-bold text-text-primary hover:text-brand-600 hover:underline">
                  {[post.brandName, post.modelName].filter(Boolean).join(" ") || `#${post.id}`}<ArrowUpRight className="size-3.5" />
                </Link><span className="mt-0.5 block text-xs text-text-muted">#{post.id} · {post.licensePlate}</span></td>
                <td className="px-4 text-xs text-text-secondary">{typeLabel(post.vehicleType)}</td>
                <td className="whitespace-nowrap px-4 text-xs font-semibold text-text-primary">{currency.format(post.pricePerDay)}</td>
                <td className="whitespace-nowrap px-4"><span className={cn("rounded-lg px-2 py-1 text-xs font-semibold", listingColors[post.status] ?? "bg-surface-subtle text-text-secondary")}>{t(`status.${post.status}`, { defaultValue: post.status })}</span></td>
                <td className="whitespace-nowrap px-4 text-xs text-text-muted"><time dateTime={post.createdAt}>{formatWorkTime(post.createdAt, { dateStyle: "medium" })}</time></td>
              </tr>)}
              {recent.length === 0 && <tr><td colSpan={5} className="px-5 text-center text-sm text-text-muted">{t("posts.empty")}</td></tr>}
            </tbody>
          </table>
        </div>}
        <Link to={`${listings}${vehicleType === "Car" || vehicleType === "Motorbike" ? `?vehicleType=${vehicleType}` : ""}`} className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">
          {t("posts.listings")}<ArrowRight className="size-3.5" />
        </Link>
      </DashboardPanel>
    </>}
  </div>;
}
