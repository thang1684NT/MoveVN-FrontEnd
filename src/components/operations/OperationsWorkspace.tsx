import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getRoleFromPath } from "@/features/auth/utils/roleRedirect";
import { OperationsContext, operationsDomain, useOperationsScope } from "./operationsContext";

export function OperationsProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const activeRole = useAuthStore(state => state.activeRole);
  const role = getRoleFromPath(pathname) ?? activeRole;
  const scope = role === "Admin" || role === "Staff" ? { role, ...operationsDomain(pathname) } : null;
  return <OperationsContext.Provider value={scope}>{children}</OperationsContext.Provider>;
}

export default function OperationsWorkspace({ children }: { children: ReactNode }) {
  const scope = useOperationsScope();
  return scope ? <div className="ops-workspace min-w-0" data-operations-role={scope.role}>{children}</div> : children;
}
