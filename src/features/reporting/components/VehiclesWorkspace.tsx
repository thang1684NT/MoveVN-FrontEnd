import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { Car, Layers3 } from "lucide-react";
import type { ReportFilters } from "../types";
import VehicleReportTab from "./VehicleReportTab";
import VehicleGroupReportTab from "./VehicleGroupReportTab";

type Tab = "usage" | "groups";

export default function VehiclesWorkspace({ filters }: { filters: ReportFilters }) {
  const { t } = useTranslation("reporting");
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("tab") === "groups" ? "groups" : "usage";
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const tabs = [
    { id: "usage" as const, label: t("vehicleReport.tabs.usage"), icon: Car },
    { id: "groups" as const, label: t("vehicleReport.tabs.groups"), icon: Layers3 },
  ];

  function selectTab(next: Tab) {
    setParams(previous => {
      const nextParams = new URLSearchParams(previous);
      if (next === "groups") nextParams.set("tab", "groups");
      else nextParams.delete("tab");
      return nextParams;
    }, { replace: true });
  }

  return <div className="space-y-4">
    <div role="tablist" aria-label={t("vehicleReport.tabs.aria")}
      className="inline-flex max-w-full flex-wrap gap-1 rounded-lg border border-ui-border bg-surface-card p-1 shadow-xs">
      {tabs.map(({ id, label, icon: Icon }, index) => <button key={id} ref={element => { buttons.current[index] = element; }}
        type="button" role="tab" id={`vehicles-tab-${id}`} aria-selected={tab === id}
        aria-controls={`vehicles-panel-${id}`} tabIndex={tab === id ? 0 : -1}
        onClick={() => selectTab(id)} onKeyDown={event => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
            : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
          selectTab(tabs[next].id);
          buttons.current[next]?.focus();
        }}
        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 ${tab === id ? "bg-brand-700 text-white shadow-xs" : "text-text-secondary hover:bg-surface-subtle"}`}>
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />{label}
      </button>)}
    </div>
    <div id={`vehicles-panel-${tab}`} role="tabpanel" aria-labelledby={`vehicles-tab-${tab}`}>
      {tab === "usage" ? <VehicleReportTab filters={filters} /> : <VehicleGroupReportTab filters={filters} />}
    </div>
  </div>;
}
