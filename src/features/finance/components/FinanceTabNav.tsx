import { useTranslation } from "react-i18next";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { BookOpenText, LayoutDashboard, ShieldCheck } from "lucide-react";

export type FinanceTabKey = "overview" | "ledger" | "escrow";

const financeTabs: { key: FinanceTabKey; path: string; icon: typeof LayoutDashboard }[] = [
  { key: "overview", path: "/finance", icon: LayoutDashboard },
  { key: "ledger", path: "/finance?tab=ledger", icon: BookOpenText },
  { key: "escrow", path: "/finance?tab=escrow", icon: ShieldCheck },
];

export default function FinanceTabNav({ basePath }: { basePath: string }) {
  const { t } = useTranslation("finance");
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const queryTab = searchParams.get("tab");

  const active: FinanceTabKey =
    location.pathname === `${basePath}/finance` && (queryTab === "ledger" || queryTab === "escrow")
      ? queryTab
      : "overview";

  return (
    <nav aria-label={t("tabs.aria")} className="ops-table-scroll overflow-x-auto pb-1">
      <div className="flex min-w-max gap-1 rounded-lg border border-ui-border bg-surface-card p-1 shadow-xs dark:border-ui-border dark:bg-surface-elevated">
        {financeTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = tab.key === active;
          return (
            <Link
              key={tab.key}
              to={`${basePath}${tab.path}`}
              aria-current={isActive ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                isActive
                  ? "bg-brand-600 text-white shadow-xs"
                  : "text-text-secondary hover:bg-surface-subtle dark:text-text-secondary dark:hover:bg-surface-base"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {t(`tabs.${tab.key}`)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
