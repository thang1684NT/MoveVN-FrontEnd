import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsFilterField from "@/components/operations/OperationsFilterField";
import { CheckCircle2, ChevronLeft, ChevronRight, Clock3, Eye, Inbox, ListFilter, RotateCcw, Search } from "lucide-react";
import type { ComponentType, FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import FormDropdown from "@/components/common/FormDropdown";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { showToast } from "@/components/common/toastStore";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { SupportNavigation } from "@/features/supportQuality/components/QualityCommon";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatusBadge from "@/components/dashboard/StatusBadge";
import SupportTicketNumber from "@/features/supportTickets/components/SupportTicketNumber";
import {
  formatSupportTicketDateTime,
  supportTicketCategoryOptions,
  supportTicketPriorityLabels,
  supportTicketPriorityOptions,
  supportTicketStatusLabels,
  supportTicketStatusOptions,
  ticketCategory,
} from "@/features/supportTickets/supportTicketConstants";
import { getStaffSupportTickets } from "@/features/supportTickets/supportTicketService";
import type { SupportTicketListItem, SupportTicketListRequest } from "@/features/supportTickets/types";

const PAGE_SIZE = 10;

const emptyStats = {
  all: 0,
  Closed: 0,
  InProgress: 0,
  Open: 0,
  Resolved: 0,
};

type StaffTicketStats = typeof emptyStats;
type StaffTicketStatsKey = keyof StaffTicketStats;

const statusSummaryCards: Array<{
  descriptionKey: string;
  icon: ComponentType<{ className?: string }>;
  key: StaffTicketStatsKey;
  labelKey: string;
  status: string;
  tone: "amber" | "blue" | "brand" | "emerald" | "slate";
}> = [
  { key: "all", status: "", labelKey: "tickets.list.cardAll", descriptionKey: "tickets.list.cardAllDesc", icon: ListFilter, tone: "slate" },
  { key: "Open", status: "Open", labelKey: "tickets.list.cardOpen", descriptionKey: "tickets.list.cardOpenDesc", icon: Inbox, tone: "amber" },
  { key: "InProgress", status: "InProgress", labelKey: "tickets.list.cardInProgress", descriptionKey: "tickets.list.cardInProgressDesc", icon: Clock3, tone: "blue" },
  { key: "Resolved", status: "Resolved", labelKey: "tickets.list.cardResolved", descriptionKey: "tickets.list.cardResolvedDesc", icon: CheckCircle2, tone: "emerald" },
  { key: "Closed", status: "Closed", labelKey: "tickets.list.cardClosed", descriptionKey: "tickets.list.cardClosedDesc", icon: CheckCircle2, tone: "slate" },
];

function getStatusTone(status: string) {
  if (["Resolved", "Closed"].includes(status)) return "emerald" as const;
  if (status === "InProgress") return "blue" as const;
  if (status === "Open") return "amber" as const;
  return "slate" as const;
}

function getPriorityTone(priority: string) {
  if (priority === "Urgent" || priority === "High") return "rose" as const;
  if (priority === "Normal") return "blue" as const;
  return "slate" as const;
}

const toneClasses = {
  amber: "bg-amber-50 text-amber-700 ring-amber-100",
  blue: "bg-blue-50 text-blue-700 ring-blue-100",
  brand: "bg-brand-50 text-brand-700 ring-brand-100",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  slate: "bg-surface-subtle text-text-secondary ring-slate-200",
};

export default function StaffSupportTicketListPage() {
  const { t } = useTranslation("staff");
  const [items, setItems] = useState<SupportTicketListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [stats, setStats] = useState<StaffTicketStats>(emptyStats);
  const [isLoading, setIsLoading] = useState(true);
  const [isStatsLoading, setIsStatsLoading] = useState(true);

  const load = useCallback(async (nextPage: number, status: string, priority: string, category: string, search: string) => {
    setIsLoading(true);
    try {
      const params: SupportTicketListRequest = { page: nextPage, pageSize: PAGE_SIZE };
      if (status === "ReopenPending") params.reopenPending = true;
      else if (status) params.status = status;
      if (priority) params.priority = priority;
      if (category) params.category = category;
      if (search) params.keyword = search;
      const result = await getStaffSupportTickets(params);
      setItems(result.items);
      setTotalCount(result.totalCount);
      setPage(result.page);
      setTotalPages(result.totalPages ?? Math.ceil(result.totalCount / PAGE_SIZE));
    } catch {
      setItems([]);
      setTotalCount(0);
      setTotalPages(0);
      showToast({ type: "error", title: i18n.t("staff:tickets.list.toastLoadTitle"), message: i18n.t("staff:tickets.list.toastLoadMessage") });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(1, statusFilter, priorityFilter, categoryFilter, keyword);
  }, [categoryFilter, keyword, load, priorityFilter, statusFilter]);

  const loadStats = useCallback(async (priority: string, category: string, search: string) => {
    setIsStatsLoading(true);
    try {
      const baseParams: SupportTicketListRequest = { page: 1, pageSize: 1 };
      if (priority) baseParams.priority = priority;
      if (category) baseParams.category = category;
      if (search) baseParams.keyword = search;

      const [all, open, inProgress, resolved, closed] = await Promise.all([
        getStaffSupportTickets(baseParams),
        getStaffSupportTickets({ ...baseParams, status: "Open" }),
        getStaffSupportTickets({ ...baseParams, status: "InProgress" }),
        getStaffSupportTickets({ ...baseParams, status: "Resolved" }),
        getStaffSupportTickets({ ...baseParams, status: "Closed" }),
      ]);

      setStats({
        all: all.totalCount,
        Closed: closed.totalCount,
        InProgress: inProgress.totalCount,
        Open: open.totalCount,
        Resolved: resolved.totalCount,
      });
    } catch {
      setStats(emptyStats);
    } finally {
      setIsStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats(priorityFilter, categoryFilter, keyword);
  }, [categoryFilter, keyword, loadStats, priorityFilter]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setKeyword(keywordDraft.trim());
  }

  function goToPage(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages) return;
    setPage(nextPage);
    void load(nextPage, statusFilter, priorityFilter, categoryFilter, keyword);
  }

  function resetFilters() {
    setStatusFilter("");
    setPriorityFilter("");
    setCategoryFilter("");
    setKeywordDraft("");
    setKeyword("");
    setPage(1);
  }

  const hasActiveFilters = Boolean(statusFilter || priorityFilter || categoryFilter || keyword);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <DashboardHeader
        eyebrow={t("tickets.eyebrow")}
        title={t("tickets.list.title")}
        description={t("tickets.list.description")}
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <div className="md:col-span-2 xl:col-span-5"><SupportNavigation /></div>
        {statusSummaryCards.map((card) => {
          const Icon = card.icon;
          const isActive = statusFilter === card.status;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                setStatusFilter(card.status);
                setPage(1);
              }}
              className={[
                "rounded-md border bg-surface-card p-4 text-left shadow-sm shadow-slate-950/5 transition hover:-translate-y-0.5",
                isActive ? "border-brand-300 ring-2 ring-brand-100" : "border-ui-border hover:border-ui-border-strong hover:shadow-md",
              ].join(" ")}
            >
              <div className="flex items-center justify-between gap-3">
                <span className={`inline-flex h-10 w-10 items-center justify-center rounded-md ring-1 ${toneClasses[card.tone]}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-2xl font-semibold tracking-tight text-text-primary">{isStatsLoading ? "..." : stats[card.key]}</span>
              </div>
              <p className="mt-3 text-sm font-semibold text-text-primary">{t(card.labelKey)}</p>
              <p className="mt-1 text-xs leading-5 text-text-muted">{t(card.descriptionKey)}</p>
            </button>
          );
        })}
      </div>

      <><OperationsFilterPanel title={t("tickets.list.filterTitle")}><form onSubmit={submitSearch} className="flex flex-wrap items-end gap-3">
          <OperationsFilterField label={t("tickets.list.filterStatus")} className="!flex-none w-40"><FormDropdown
            value={statusFilter}
            onChange={(value) => {
              setStatusFilter(value);
              setPage(1);
            }}
            options={[...supportTicketStatusOptions, { value: "ReopenPending", label: t("support:reopen.title") }]}
            className="!mt-0 w-full"
            triggerClassName="h-9 !min-h-9 text-caption font-medium"
          /></OperationsFilterField>
          <OperationsFilterField label={t("tickets.list.filterCategory")} className="!flex-none w-40"><FormDropdown
            value={categoryFilter}
            onChange={(value) => {
              setCategoryFilter(value);
              setPage(1);
            }}
            options={[{ value: "", label: t("tickets.list.allCategories") }, ...supportTicketCategoryOptions]}
            className="!mt-0 w-full"
            triggerClassName="h-9 !min-h-9 text-caption font-medium"
          /></OperationsFilterField>
          <OperationsFilterField label={t("tickets.list.filterPriority")} className="!flex-none w-40"><FormDropdown
            value={priorityFilter}
            onChange={(value) => {
              setPriorityFilter(value);
              setPage(1);
            }}
            options={[{ value: "", label: t("tickets.list.allPriorities") }, ...supportTicketPriorityOptions]}
            className="!mt-0 w-full"
            triggerClassName="h-9 !min-h-9 text-caption font-medium"
          /></OperationsFilterField>
          <OperationsFilterField label={t("tickets.list.filterKeyword")} className="!flex-none w-full sm:w-52"><div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              value={keywordDraft}
              onChange={(event) => setKeywordDraft(event.target.value)}
              placeholder={t("tickets.list.searchPlaceholder")}
              className="h-9 !min-h-9 w-full rounded-md border border-ui-border-strong bg-surface-card pl-9 pr-3 text-caption text-text-secondary outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </div></OperationsFilterField>
          <Button type="submit" variant="secondary" size="sm" className="!min-h-9 text-caption">
            <Search className="h-4 w-4" />
            {t("tickets.list.search")}
          </Button>
          <Button type="button" variant="ghost" size="sm" className="!min-h-9 text-caption" disabled={!hasActiveFilters} onClick={resetFilters}>
            <RotateCcw className="h-4 w-4" />
            {t("tickets.list.clearFilters")}
          </Button>
        </form></OperationsFilterPanel>
<SectionPanel
        title={t("tickets.list.listTitle")}
        description={t("tickets.list.listDescription")}
        action={<span className="text-sm font-semibold text-text-muted">{t("tickets.list.count", { count: totalCount })}</span>}
        contentClassName="space-y-4"
      >


        {isLoading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <LoadingSpinner />
          </div>
        ) : items.length === 0 ? (
          <EmptyState title={t("tickets.list.emptyTitle")} description={t("tickets.list.emptyDescription")} />
        ) : (
          <div className="overflow-hidden rounded-md border border-ui-border">
            <div className="ops-table-scroll" role="region" aria-label={t("tickets.list.tableAria")} tabIndex={0}><table className="min-w-[880px] ops-data-table w-full table-fixed text-left text-sm">
              <colgroup>
                <col className="w-[14%]" />
                <col className="w-[14%]" />
                <col className="w-[25%]" />
                <col className="w-[9%]" />
                <col className="w-[9%]" />
                <col className="w-[10%]" />
                <col className="w-[9%]" />
                <col className="w-[5%]" />
                <col className="w-[5%]" />
              </colgroup>
              <thead className="bg-gradient-to-r from-brand-50 via-white to-sky-50 text-caption font-bold uppercase tracking-[0.08em] text-text-secondary">
                <tr>
                  <th className="whitespace-nowrap px-3 py-4">{t("tickets.list.colCode")}</th>
                  <th className="whitespace-nowrap px-3 py-4">{t("tickets.list.colSender")}</th>
                  <th className="whitespace-nowrap px-3 py-4">{t("tickets.list.colSubject")}</th>
                  <th className="whitespace-nowrap px-3 py-4">{t("tickets.list.colCategory")}</th>
                  <th className="whitespace-nowrap px-3 py-4">{t("tickets.list.colPriority")}</th>
                  <th className="whitespace-nowrap px-3 py-4">{t("tickets.list.colStatus")}</th>
                  <th className="whitespace-nowrap px-3 py-4">{t("users.detail.staff")}</th>
                  <th className="whitespace-nowrap px-3 py-4 text-center">{t("tickets.list.colMessages")}</th>
                  <th className="whitespace-nowrap px-3 py-4 text-right">{t("tickets.list.colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border">
                {items.map((item) => (
                  <tr key={item.id} className="transition hover:bg-surface-base/70">
                    <td className="px-3 py-4 align-top font-mono text-xs font-bold text-text-primary">
                      <p className="truncate"><SupportTicketNumber value={item.ticketNumber} /></p>
                    </td>
                    <td className="px-3 py-4 align-top text-text-secondary">
                      <p className="line-clamp-2">{item.customerName}</p>
                    </td>
                    <td className="px-3 py-4 align-top">
                      <p className="line-clamp-2 font-semibold text-text-primary">{item.subject}</p>
                      <p className="mt-1 text-xs text-text-muted">{formatSupportTicketDateTime(item.lastMessageAt ?? item.createdAt)}</p>
                    </td>
                    <td className="px-3 py-4 align-top">
                      <StatusBadge>{ticketCategory(item.category)}</StatusBadge>
                    </td>
                    <td className="px-3 py-4 align-top">
                      <StatusBadge tone={getPriorityTone(item.priority)}>
                        {supportTicketPriorityLabels[item.priority] ?? item.priority}
                      </StatusBadge>
                    </td>
                    <td className="px-3 py-4 align-top">
                      <StatusBadge tone={getStatusTone(item.status)}>{supportTicketStatusLabels[item.status] ?? item.status}</StatusBadge>
                    </td>
                    <td className="px-3 py-4 align-top text-text-secondary">
                      <p className="line-clamp-2">{item.assignedStaffName ?? t("tickets.list.unassigned")}</p>
                    </td>
                    <td className="px-3 py-4 text-center align-top text-text-secondary">{item.messageCount}</td>
                    <td className="px-3 py-4 text-right align-top">
                      <Link to={`/support-tickets/${item.id}`}>
                        <Button variant="ghost" size="sm" className="px-2" title={t("tickets.list.handleTitle")}>
                          <Eye className="h-4 w-4" />
                          <span className="sr-only">{t("tickets.list.handleSr")}</span>
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>
        )}

        {totalPages > 1 ? (
          <div className="flex items-center justify-center gap-2">
            <button aria-label={t("tickets.list.prevPage")}
              type="button"
              onClick={() => goToPage(page - 1)}
              disabled={page <= 1}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-ui-border-strong text-text-secondary transition hover:bg-surface-base disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-24 text-center text-sm font-semibold text-text-secondary">
              {page}/{totalPages}
            </span>
            <button aria-label={t("tickets.list.nextPage")}
              type="button"
              onClick={() => goToPage(page + 1)}
              disabled={page >= totalPages}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-ui-border-strong text-text-secondary transition hover:bg-surface-base disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </SectionPanel></>
    </div>
  );
}
