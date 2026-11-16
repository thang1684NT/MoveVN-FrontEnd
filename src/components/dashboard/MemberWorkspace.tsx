import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getRoleFromPath } from "@/features/auth/utils/roleRedirect";
import { MemberContext, memberDomain } from "./memberContext";
import "../../styles/member.css";

export default function MemberWorkspace({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const activeRole = useAuthStore(state => state.activeRole);
  const user = useAuthStore(state => state.user);
  const role = getRoleFromPath(pathname) ?? activeRole ?? user?.roles[0];
  const scope = role === "Customer" || role === "Owner" ? { role, ...memberDomain(pathname) } : null;
  return <MemberContext.Provider value={scope}>{scope ? <div className="member-workspace member-dense min-w-0" data-member-role={scope.role}>{children}</div> : children}</MemberContext.Provider>;
}
