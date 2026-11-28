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

const denseRoutes = [
  /^\/admin\/?$/,
  /^\/(?:admin|staff)\/moderation(?:\/|$)/,
  /^\/(?:admin|staff)\/violations(?:\/|$)/,
  /^\/(?:admin|staff)\/vehicle-documents(?:\/|$)/,
  /^\/(?:admin|staff)\/vehicle-listings(?:\/|$)/,
  /^\/(?:admin|staff)\/driver-license-verifications(?:\/|$)/,
  /^\/(?:admin|staff)\/national-id-verifications(?:\/|$)/,
  /^\/(?:admin|staff)\/disputes(?:\/|$)/,
  /^\/(?:admin|staff)\/support-tickets(?:\/|$)/,
  /^\/(?:admin|staff)\/broadcast(?:\/|$)/,
  /^\/admin\/(?:email-accounts|notification-logs)(?:\/|$)/,
  /^\/admin\/posts(?:\/|$)/,
  /^\/admin\/(?:vehicle-catalog|vehicle-brands|vehicle-models|car-variants|motorbike-variants|vehicle-features|driver-license-classes)(?:\/|$)/,
];

export default function OperationsWorkspace({ children }: { children: ReactNode }) {
  const scope = useOperationsScope();
  const { pathname } = useLocation();
  const dense = denseRoutes.some((pattern) => pattern.test(pathname));
  const standardReportTypography = /^\/(?:admin|staff)\/reports(?:\/(?:bookings|vehicles|vehicle-details|users|operations|exports))?\/?$/.test(pathname);
  return scope ? <div className={`ops-workspace min-w-0${standardReportTypography ? "" : " reports-compact"}${dense ? " ops-dense" : ""}`} data-operations-role={scope.role}>{children}</div> : children;
}
