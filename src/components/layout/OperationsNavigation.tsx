import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { NavLink, useLocation } from "react-router-dom";
import { operationsSections, type OperationsNavItem, type OperationsNavSection } from "./operationsNavigationConfig";
import "./operationsNavigation.css";

function matchesPath(pathname: string, search: string, item: OperationsNavItem): boolean {
  const path = item.to.split("?")[0];
  const pathMatch = pathname === path || (!item.end && pathname.startsWith(`${path}/`));
  if (!pathMatch) return false;
  if (!item.activeQuery) return true;
  const currentTab = new URLSearchParams(search).get("tab");
  return item.activeQuery === "overview" ? !currentTab || currentTab === "overview" : currentTab === item.activeQuery;
}

function NavigationItem({ item, collapsed, nested = false }: { item: OperationsNavItem; collapsed: boolean; nested?: boolean }) {
  const { t } = useTranslation("layout");
  const { pathname, search } = useLocation();
  const submenuId = useId();
  const active = matchesPath(pathname, search, item) || Boolean(item.activePath && (pathname === item.activePath || pathname.startsWith(`${item.activePath}/`))) || Boolean(item.children?.some(child => matchesPath(pathname, search, child)));
  const [disclosure, setDisclosure] = useState({ pathname, open: active });
  const open = disclosure.pathname === pathname ? disclosure.open : active;
  const Icon = item.icon;

  return (
    <div className={`ops-nav-item${nested ? " ops-nav-item--nested" : ""}`}>
      <div className={`ops-nav-row${active ? " ops-nav-row--active" : ""}`} data-active={active || undefined}>
        <NavLink
          to={item.to}
          end={item.end}
          title={collapsed ? item.label : undefined}
          aria-label={collapsed ? item.label : undefined}
          className="ops-nav-link"
        >
          <span className={`ops-nav-icon ops-nav-icon--${item.tone ?? "violet"}`} aria-hidden="true"><Icon className="h-4 w-4" /></span>
          {!collapsed && <span className="ops-nav-label">{item.label}</span>}
        </NavLink>
        {!collapsed && item.children && (
          <button
            type="button"
            className="ops-nav-toggle"
            aria-label={`${open ? t("dashboard.submenu.collapse") : t("dashboard.submenu.expand")} ${item.label}`}
            aria-expanded={open}
            aria-controls={submenuId}
            onClick={() => setDisclosure({ pathname, open: !open })}
          ><ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} /></button>
        )}
      </div>
      {!collapsed && item.children && (
        <div id={submenuId} hidden={!open} className="ops-nav-children">
          {item.children.map(child => <NavigationItem key={child.to} item={{ ...child, tone: child.tone ?? item.tone }} collapsed={false} nested />)}
        </div>
      )}
    </div>
  );
}

export function GroupedNavigation({ sections, title, eyebrow, collapsed }: { sections: OperationsNavSection[]; title: string; eyebrow: string; collapsed: boolean }) {
  return (
    <div className={`ops-navigation${collapsed ? " ops-navigation--collapsed" : ""}`}>
      {!collapsed && (
        <div className="ops-nav-workspace">
          <span className="ops-nav-workspace-dot" aria-hidden="true" />
          <div><p>{eyebrow}</p><strong>{title}</strong></div>
        </div>
      )}
      {sections.map(section => (
        <section key={section.label} aria-label={section.label} className="ops-nav-section">
          <h2 className={collapsed ? "sr-only" : "ops-nav-heading"}>{section.label}</h2>
          <div className="space-y-1">{section.items.map(item => <NavigationItem key={item.to} item={item} collapsed={collapsed} />)}</div>
        </section>
      ))}
    </div>
  );
}

export default function OperationsNavigation({ role, collapsed }: { role: "Admin" | "Staff"; collapsed: boolean }) {
  const { t } = useTranslation("layout");
  const { pathname, search } = useLocation();
  return <GroupedNavigation sections={operationsSections(role, pathname, search)} collapsed={collapsed} eyebrow={t("dashboard.workspace.operationsEyebrow")} title={role === "Admin" ? t("dashboard.workspace.adminTitle") : t("dashboard.workspace.staffTitle")} />;
}
