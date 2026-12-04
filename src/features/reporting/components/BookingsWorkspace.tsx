import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { LayoutDashboard, List, Wallet } from "lucide-react";
import type { ReportFilters, StatisticalReport } from "../types";
import BookingsOverviewTab from "./BookingsOverviewTab";
import BookingsListTab from "./BookingsListTab";
import BookingFinancialTab from "./BookingFinancialTab";

type WorkspaceTab = "overview" | "list" | "financials";

export default function BookingsWorkspace({ report, filters }: { report: StatisticalReport; filters: ReportFilters }) {
  const { t } = useTranslation("reporting");
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: WorkspaceTab = searchParams.get("tab") === "financials" ? "financials" : searchParams.get("tab") === "list" ? "list" : "overview";
  const [listStatus, setListStatus] = useState("");

  function selectTab(next: WorkspaceTab) {
    setSearchParams(previous => {
      const params = new URLSearchParams(previous);
      if (next !== "overview") params.set("tab", next);
      else params.delete("tab");
      return params;
    }, { replace: true });
  }

  function openList(status?: string) {
    setListStatus(status ?? "");
    selectTab("list");
  }

  const tabs: { id: WorkspaceTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: "overview", label: t("bookingsWorkspace.tabs.overview"), icon: LayoutDashboard },
    { id: "financials", label: t("financial.tab"), icon: Wallet },
    { id: "list", label: t("bookingsWorkspace.tabs.list"), icon: List },
  ];

  return <div className="space-y-4">
    <div role="group" aria-label={t("bookingsWorkspace.tabs.aria")} className="grid max-w-full grid-cols-3 gap-1 rounded-lg border border-ui-border bg-surface-card p-1 shadow-xs sm:inline-flex sm:flex-wrap">
      {tabs.map(({ id, label, icon: Icon }) => <button
        key={id}
        type="button"
        aria-pressed={tab === id}
        aria-controls={`bookings-workspace-${id}`}
        onClick={() => selectTab(id)}
        className={`inline-flex min-w-0 items-center justify-center gap-2 rounded-md px-2 py-2.5 text-sm font-semibold transition sm:justify-start sm:px-3 ${tab === id ? "bg-brand-700 text-white shadow-xs" : "text-text-secondary hover:bg-surface-subtle"}`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" /><span className="min-w-0">{label}</span>
      </button>)}
    </div>
    <div id={`bookings-workspace-${tab}`}>
      {tab === "overview"
        ? <BookingsOverviewTab report={report} onOpenList={openList} onOpenFinancials={() => selectTab("financials")} />
        : tab === "financials" ? <BookingFinancialTab filters={filters} /> : <BookingsListTab key={listStatus} period={filters} statusCounts={report.bookingStatuses} initialStatus={listStatus} />}
    </div>
  </div>;
}
