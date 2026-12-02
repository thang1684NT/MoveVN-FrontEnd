import OperationsHero from "@/components/operations/OperationsHero";
import { ArrowLeft, BadgeCheck, Briefcase, Calendar, CheckCircle, CreditCard, Eye, History, IdCard, Laptop, Mail, Monitor, Phone, Shield, Smartphone, Star, User, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { useNavigate, useParams } from "react-router-dom";
import Alert from "@/components/common/Alert";
import { getFormatLocale } from "@/i18n/formatLocale";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Modal from "@/components/common/Modal";
import FormField from "@/components/common/FormField";
import UserStatusToggle from "@/components/common/UserStatusToggle";
import { getStaffUserById, getStaffUserSessions, getStaffUserAuditLogs, revokeStaffUserSession, updateStaffUser, updateStaffUserRole, updateStaffUserStatus } from "@/features/staff/services/staffUserService";
import type { AdminLoginSession, AdminUserDetail, UserManagementAuditLogItem } from "@/features/admin/types";
import { formatAuditAction } from "@/features/admin/auditLogLabels";
import type { UserRole } from "@/features/auth/types";

const roleIcons: Record<string, typeof Shield> = {
  Admin: Shield,
  Staff: Briefcase,
  Owner: CreditCard,
  Customer: User,
};

const roleColors: Record<string, { bg: string; text: string; border: string; activeBg: string }> = {
  Admin: { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200", activeBg: "bg-purple-100" },
  Staff: { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200", activeBg: "bg-blue-100" },
  Owner: { bg: "bg-orange-50", text: "text-orange-700", border: "border-orange-200", activeBg: "bg-orange-100" },
  Customer: { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", activeBg: "bg-emerald-100" },
};

const editableRoles = ["Owner", "Customer"];

export default function StaffUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation("staff");

  const roleLabels: Record<string, string> = {
    Admin: t("users.detail.roleAdmin"),
    Staff: t("users.detail.roleStaff"),
    Owner: t("users.detail.roleOwner"),
    Customer: t("users.detail.roleCustomer"),
  };

  const statusConfig: Record<string, { dot: string; bg: string; text: string; label: string }> = {
    Active: { dot: "bg-emerald-500", bg: "bg-emerald-50", text: "text-emerald-700", label: t("users.list.statusActive") },
    Pending: { dot: "bg-amber-500", bg: "bg-amber-50", text: "text-amber-700", label: t("users.list.statusPending") },
    Suspended: { dot: "bg-red-500", bg: "bg-red-50", text: "text-red-700", label: t("users.list.statusSuspended") },
    Deleted: { dot: "bg-slate-400", bg: "bg-surface-subtle", text: "text-text-secondary", label: t("users.list.statusDeleted") },
  };

  const [user, setUser] = useState<AdminUserDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editError, setEditError] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusModal, setStatusModal] = useState<{ action: "suspend" | "activate" | "delete" | "restore" } | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [sessions, setSessions] = useState<AdminLoginSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsError, setSessionsError] = useState("");
  const [roleUpdating, setRoleUpdating] = useState("");
  const [revokingSessionId, setRevokingSessionId] = useState("");
  const [sessionsModalOpen, setSessionsModalOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState<UserManagementAuditLogItem[]>([]);
  const [auditLogsModalOpen, setAuditLogsModalOpen] = useState(false);
  const [auditLogsLoading, setAuditLogsLoading] = useState(false);

  const loadUser = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getStaffUserById(Number(id));
      if (!data) {
        setError("users.detail.notFound");
      } else {
        setUser(data);
      }
    } catch {
      setError("users.detail.loadError");
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadUser();
  }, [loadUser]);

  const loadSessions = useCallback(async () => {
    if (!id) return;
    setSessionsLoading(true);
    setSessionsError("");
    try {
      setSessions(await getStaffUserSessions(Number(id)));
    } catch {
      setSessionsError("users.detail.sessionsLoadError");
    } finally {
      setSessionsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const loadAuditLogs = useCallback(async () => {
    if (!id) return;
    setAuditLogsLoading(true);
    try {
      setAuditLogs(await getStaffUserAuditLogs(Number(id)));
    } catch {
      // silently fail
    } finally {
      setAuditLogsLoading(false);
    }
  }, [id]);

  function openEditModal() {
    if (!user) return;
    setEditName(user.fullName);
    setEditPhone(user.phone ?? "");
    setEditError("");
    setEditModalOpen(true);
  }

  async function handleSaveEdit() {
    if (!user || !editName.trim()) {
      setEditError("users.detail.nameRequired");
      return;
    }
    setSaving(true);
    setEditError("");
    try {
      await updateStaffUser(user.userId, {
        fullName: editName.trim(),
        phone: editPhone.trim() || null,
      });
      setEditModalOpen(false);
      void loadUser();
    } catch {
      setEditError("users.detail.saveError");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleRole(role: string, assigned: boolean) {
    if (!user) return;
    setRoleUpdating(role);
    setError(null);
    try {
      await updateStaffUserRole(user.userId, { role, assigned });
      setUser((current) => {
        if (!current) return current;
        const nextRoles = assigned
          ? [...new Set([...current.roles, role as UserRole])]
          : current.roles.filter((item) => item !== role);
        return { ...current, roles: nextRoles };
      });
    } catch {
      setError("users.detail.roleUpdateError");
    } finally {
      setRoleUpdating("");
    }
  }

  async function handleRevokeSession(sessionId: string) {
    if (!user || !window.confirm(t("users.detail.sessionRevokeConfirm"))) return;
    setRevokingSessionId(sessionId);
    setSessionsError("");
    try {
      await revokeStaffUserSession(user.userId, sessionId);
      setSessions((items) => items.map((item) => item.sessionId === sessionId ? { ...item, isActive: false } : item));
    } catch {
      setSessionsError("users.detail.sessionRevokeError");
    } finally {
      setRevokingSessionId("");
    }
  }

  async function handleStatusAction() {
    if (!user || !statusModal) return;
    setStatusLoading(true);
    try {
      let newStatus: string;
      switch (statusModal.action) {
        case "suspend": newStatus = "Suspended"; break;
        case "activate": newStatus = "Active"; break;
        case "delete": newStatus = "Deleted"; break;
        case "restore": newStatus = "Active"; break;
        default: return;
      }
      await updateStaffUserStatus(user.userId, { status: newStatus });
      setStatusModal(null);
      void loadUser();
    } catch {
      setError("users.detail.actionError");
    } finally {
      setStatusLoading(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner className="h-6 w-6" />
      </div>
    );
  }

  if (error && !user) {
    return (
      <div className="space-y-4">
        <Alert variant="error">{t(error)}</Alert>
        <Button variant="secondary" onClick={() => navigate("/staff/users")}>
          {t("users.detail.back")}
        </Button>
      </div>
    );
  }

  if (!user) return null;

  const status = statusConfig[user.status] ?? { dot: "bg-slate-400", bg: "bg-surface-subtle", text: "text-text-secondary", label: user.status };
  const hasProfile = user.customerProfile || user.ownerProfile || user.staffProfile;

  return (
    <div className="space-y-6">
      {/* Header */}
      <OperationsHero>
<div className="flex flex-wrap items-center gap-4">
        <button aria-label={t("users.detail.back")}
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-ui-border bg-surface-card text-text-muted transition-colors hover:bg-surface-base hover:text-text-secondary"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-semibold text-text-primary">{t("users.detail.title")}</h1>
          <p className="mt-0.5 text-sm text-text-muted">{t("users.detail.subtitle")}</p>
        </div>
      </div>
      </OperationsHero>

      {error && <Alert variant="error">{t(error)}</Alert>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left column - Profile card + Audit Log */}
        <div className="min-w-0 space-y-6 lg:col-span-1">
          <div className="ops-card rounded-xl border border-ui-border bg-surface-card shadow-sm">
            {/* Avatar & Name */}
            <div className="px-6 pt-6 pb-4 text-center">
              <div className="relative inline-block">
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt="" className="h-20 w-20 rounded-full object-cover ring-4 ring-white shadow" />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-full text-2xl font-bold ring-4 ring-white shadow ui-primary">
                    {user.fullName.charAt(0).toUpperCase()}
                  </div>
                )}
                <span className={`absolute bottom-0 right-0 h-5 w-5 rounded-full border-2 border-white ${status.dot}`} />
              </div>
              <h2 className="mt-3 break-words text-lg font-semibold text-text-primary">{user.fullName}</h2>
              <p className="break-all text-sm text-text-muted">{user.email}</p>
              <div className="mt-3 flex items-center justify-center gap-2">
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${status.bg} ${status.text}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                  {status.label}
                </span>
                {user.isOnline && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    {t("users.list.online")}
                  </span>
                )}
              </div>
            </div>

            {/* Info list */}
            <div className="border-t border-ui-border px-6 py-4 space-y-3">
              <div className="flex items-center gap-3 text-sm">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-subtle">
                  <Mail className="h-4 w-4 text-text-muted" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-text-muted">{t("users.detail.email")}</p>
                  <p className="truncate text-text-secondary">{user.email}</p>
                </div>
                {user.isEmailVerified ? (
                  <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 text-slate-300 shrink-0" />
                )}
              </div>

              {user.phone && (
                <div className="flex items-center gap-3 text-sm">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-subtle">
                    <Phone className="h-4 w-4 text-text-muted" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-text-muted">{t("users.detail.phone")}</p>
                    <p className="text-text-secondary">{user.phone}</p>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 text-sm">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-subtle">
                  <Calendar className="h-4 w-4 text-text-muted" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-text-muted">{t("users.detail.createdAt")}</p>
                  <p className="text-text-secondary">{new Date(user.createdAt).toLocaleDateString(getFormatLocale())}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 text-sm">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-subtle">
                  <User className="h-4 w-4 text-text-muted" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-text-muted">{t("users.detail.id")}</p>
                  <p className="text-text-secondary font-mono text-xs">{user.userId}</p>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="border-t border-ui-border px-6 py-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-text-muted">{t("users.detail.status")}</span>
                <UserStatusToggle
                  isActive={user.status === "Active"}
                  userName={user.fullName}
                  onToggle={() => setStatusModal({ action: user.status === "Active" ? "suspend" : "activate" })}
                />
              </div>
              <div className="mt-3 flex gap-2">
                <Button variant="secondary" size="sm" className="flex-1" onClick={openEditModal}>
                  {t("users.detail.edit")}
                </Button>
                {user.status === "Active" && (
                  <Button variant="secondary" size="sm" className="flex-1 text-amber-700 border-amber-300 hover:bg-amber-50" onClick={() => setStatusModal({ action: "suspend" })}>
                    {t("users.detail.lock")}
                  </Button>
                )}
                {user.status === "Suspended" && (
                  <Button variant="secondary" size="sm" className="flex-1 text-emerald-700 border-emerald-300 hover:bg-emerald-50" onClick={() => setStatusModal({ action: "activate" })}>
                    {t("users.detail.unlock")}
                  </Button>
                )}
                {user.status === "Deleted" && (
                  <Button variant="secondary" size="sm" className="flex-1 text-emerald-700 border-emerald-300 hover:bg-emerald-50" onClick={() => setStatusModal({ action: "restore" })}>
                    {t("users.detail.restore")}
                  </Button>
                )}
                {user.status !== "Deleted" && (
                  <Button variant="secondary" size="sm" className="text-red-600 border-red-300 hover:bg-red-50" onClick={() => setStatusModal({ action: "delete" })}>
                    {t("users.detail.delete")}
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Audit Log - Left column */}
          <div className="ops-card rounded-xl border border-ui-border bg-surface-card shadow-sm">
            <button type="button" onClick={() => { void loadAuditLogs().then(() => setAuditLogsModalOpen(true)); }} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-surface-base transition-colors">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100">
                  <History className="h-4 w-4 text-amber-600" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-text-primary">{t("users.detail.auditLog")}</h3>
                  <p className="text-xs text-text-muted">{t("users.detail.auditLogHint")}</p>
                </div>
              </div>
              <Eye className="h-4 w-4 text-text-muted" />
            </button>
          </div>
        </div>

        {/* Right column */}
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {/* Roles */}
          <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-100">
                <Shield className="h-5 w-5 text-brand-600" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-text-primary">{t("users.detail.rolesTitle")}</h3>
                <p className="text-sm text-text-muted">{t("users.detail.rolesHint")}</p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {user.roles.includes("Admin") && (
                <div className={`relative flex flex-col items-center gap-2 rounded-xl border-2 p-4 text-center ${roleColors.Admin.activeBg} ${roleColors.Admin.text} ${roleColors.Admin.border}`}>
                  <div className={`flex h-10 w-10 items-center justify-center rounded-full ${roleColors.Admin.bg}`}>
                    <Shield className="h-5 w-5" />
                  </div>
                  <span className="text-sm font-medium">{roleLabels.Admin}</span>
                  <CheckCircle className="absolute right-2 top-2 h-4 w-4 text-current" />
                  <span className="text-caption font-medium opacity-80">{t("users.detail.systemManaged")}</span>
                </div>
              )}
              {user.roles.includes("Staff") && (
                <div className={`relative flex flex-col items-center gap-2 rounded-xl border-2 p-4 text-center ${roleColors.Staff.activeBg} ${roleColors.Staff.text} ${roleColors.Staff.border}`}>
                  <div className={`flex h-10 w-10 items-center justify-center rounded-full ${roleColors.Staff.bg}`}>
                    <Briefcase className="h-5 w-5" />
                  </div>
                  <span className="text-sm font-medium">{roleLabels.Staff}</span>
                  <CheckCircle className="absolute right-2 top-2 h-4 w-4 text-current" />
                  <span className="text-caption font-medium opacity-80">{t("users.detail.roleStaff")}</span>
                </div>
              )}
              {editableRoles.map((role) => {
                const assigned = user.roles.includes(role as UserRole);
                const colors = roleColors[role];
                const Icon = roleIcons[role];
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => handleToggleRole(role, !assigned)}
                    disabled={Boolean(roleUpdating)}
                    className={`group relative flex flex-col items-center gap-2 rounded-xl border-2 p-4 text-center transition-all ${
                      assigned
                        ? `${colors.activeBg} ${colors.text} ${colors.border}`
                        : "border-ui-border text-text-muted hover:border-ui-border-strong hover:bg-surface-base"
                    }`}
                  >
                    <div className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                      assigned ? colors.bg : "bg-surface-subtle group-hover:bg-surface-subtle"
                    }`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-sm font-medium">{roleLabels[role]}</span>
                    {assigned && (
                      <div className="absolute top-2 right-2">
                        <CheckCircle className="h-4 w-4 text-current" />
                      </div>
                    )}
                    {roleUpdating === role && <span className="absolute inset-x-0 bottom-1 text-caption font-medium">{t("users.detail.saving")}</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Login sessions */}
          <div className="ops-card rounded-xl border border-ui-border bg-surface-card shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-ui-border px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
                  <Monitor className="h-5 w-5 text-blue-700" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-text-primary">{t("users.detail.sessionsTitle")}</h3>
                  <p className="text-sm text-text-muted">{t("users.detail.sessionsHint")}</p>
                </div>
              </div>
              <Button disabled={sessionsLoading} onClick={loadSessions} size="sm" variant="ghost">{t("users.detail.refresh")}</Button>
            </div>

            {sessionsError && <div className="px-6 pt-4"><Alert variant="error">{t(sessionsError)}</Alert></div>}
            {sessionsLoading ? (
              <div className="flex justify-center py-10"><LoadingSpinner variant="inline" className="h-5 w-5" /></div>
            ) : sessions.length === 0 ? (
              <p className="px-6 py-8 text-center text-sm text-text-muted">{t("users.detail.sessionsEmpty")}</p>
            ) : (
              <>
                <div className="divide-y divide-ui-border">
                  {sessions.slice(0, 5).map((session) => (
                    <SessionItem key={session.sessionId} session={session} revokingSessionId={revokingSessionId} onRevoke={handleRevokeSession} />
                  ))}
                </div>
                {sessions.length > 5 && (
                  <div className="border-t border-ui-border px-6 py-3 text-center">
                    <button type="button" onClick={() => setSessionsModalOpen(true)} className="text-sm font-medium text-brand-600 hover:text-brand-700 hover:underline">
                      {t("users.detail.showMoreSessions", { count: sessions.length })}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Profiles & Verification */}
          {hasProfile && (
            <div className="ops-card rounded-xl border border-ui-border bg-surface-card shadow-sm">
              <div className="flex items-center gap-3 border-b border-ui-border px-6 py-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-100">
                  <BadgeCheck className="h-5 w-5 text-brand-600" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-text-primary">{t("users.detail.profilesTitle")}</h3>
                  <p className="text-sm text-text-muted">{t("users.detail.profilesHint")}</p>
                </div>
              </div>

              <div className="divide-y divide-ui-border">
                {user.customerProfile && (
                  <div className="px-6 py-5">
                    <div className="flex items-center gap-2 mb-4">
                      <User className="h-4 w-4 text-emerald-600" />
                      <h4 className="text-sm font-semibold text-text-primary">{t("users.detail.customer")}</h4>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <VerificationItem
                        icon={<IdCard className="h-4 w-4" />}
                        label={t("users.detail.cccd")}
                        verified={user.customerProfile.nationalIdVerified}
                        extra={user.customerProfile.nationalIdMasked}
                      />
                      <VerificationItem
                        icon={<CreditCard className="h-4 w-4" />}
                        label={t("users.detail.driverLicense")}
                        verified={user.customerProfile.driverLicenseVerified}
                      />
                      {user.customerProfile.dateOfBirth && (
                        <InfoItem label={t("users.detail.dateOfBirth")} value={user.customerProfile.dateOfBirth} />
                      )}
                      {user.customerProfile.address && (
                        <InfoItem label={t("users.detail.address")} value={user.customerProfile.address} />
                      )}
                      {user.customerProfile.preferredVehicleType && (
                        <InfoItem label={t("users.detail.preferredVehicle")} value={user.customerProfile.preferredVehicleType} />
                      )}
                    </div>
                  </div>
                )}

                {user.ownerProfile && (
                  <div className="px-6 py-5">
                    <div className="flex items-center gap-2 mb-4">
                      <CreditCard className="h-4 w-4 text-orange-600" />
                      <h4 className="text-sm font-semibold text-text-primary">{t("users.detail.owner")}</h4>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <VerificationItem
                        icon={<BadgeCheck className="h-4 w-4" />}
                        label={t("users.detail.verification")}
                        verified={user.ownerProfile.isVerified}
                        extra={user.ownerProfile.verifiedAt ? new Date(user.ownerProfile.verifiedAt).toLocaleDateString(getFormatLocale()) : undefined}
                      />
                      <InfoItem label={t("users.detail.tier")} value={user.ownerProfile.tier} />
                      <InfoItem label={t("users.detail.totalTrips")} value={String(user.ownerProfile.totalTrips)} />
                      {user.ownerProfile.averageRating != null && (
                        <div className="flex items-center gap-2">
                          <Star className="h-4 w-4 text-amber-400" />
                          <div>
                            <p className="text-xs text-text-muted">{t("users.detail.rating")}</p>
                            <p className="text-sm font-medium text-text-secondary">{user.ownerProfile.averageRating.toFixed(1)} / 5.0</p>
                          </div>
                        </div>
                      )}
                      {user.ownerProfile.bankName && (
                        <InfoItem label={t("users.detail.bankName")} value={user.ownerProfile.bankName} />
                      )}
                      {user.ownerProfile.bankAccountHolderName && (
                        <InfoItem label={t("users.detail.accountHolder")} value={user.ownerProfile.bankAccountHolderName} />
                      )}
                    </div>
                  </div>
                )}

                {user.staffProfile && (
                  <div className="px-6 py-5">
                    <div className="flex items-center gap-2 mb-4">
                      <Briefcase className="h-4 w-4 text-blue-600" />
                      <h4 className="text-sm font-semibold text-text-primary">{t("users.detail.staff")}</h4>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <InfoItem label={t("users.detail.employeeCode")} value={user.staffProfile.employeeCode} />
                      {user.staffProfile.department && (
                        <InfoItem label={t("users.detail.department")} value={user.staffProfile.department} />
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Edit Modal */}
      <Modal isOpen={editModalOpen} title={t("users.detail.editTitle")} onClose={() => setEditModalOpen(false)}>
        <div className="space-y-4">
          <FormField
            label={t("users.detail.fullName")}
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            placeholder={t("users.detail.fullNamePlaceholder")}
          />
          <FormField
            label={t("users.detail.phoneLabel")}
            value={editPhone}
            onChange={(e) => setEditPhone(e.target.value)}
            placeholder={t("users.detail.phonePlaceholder")}
          />
          {editError && <p className="text-xs font-medium text-rose-600">{t(editError)}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditModalOpen(false)}>{t("users.detail.cancel")}</Button>
            <Button isLoading={saving} onClick={handleSaveEdit}>{t("users.detail.save")}</Button>
          </div>
        </div>
      </Modal>

      {/* Status Modal */}
      <Modal
        isOpen={!!statusModal}
        title={
          statusModal?.action === "delete" ? t("users.detail.confirmSoftDeleteTitle") :
          statusModal?.action === "restore" ? t("users.detail.confirmRestoreTitle") :
          statusModal?.action === "suspend" ? t("users.detail.confirmLockTitle") :
          t("users.detail.confirmUnlockTitle")
        }
        onClose={() => setStatusModal(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">
            {statusModal?.action === "delete" && t("users.detail.softDeleteBody")}
            {statusModal?.action === "restore" && t("users.detail.restoreBody")}
            {statusModal?.action === "suspend" && t("users.detail.lockBody")}
            {statusModal?.action === "activate" && t("users.detail.unlockBody")}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setStatusModal(null)}>{t("users.detail.cancel")}</Button>
            <Button
              isLoading={statusLoading}
              onClick={handleStatusAction}
              variant={statusModal?.action === "delete" || statusModal?.action === "suspend" ? "danger" : "primary"}
            >
              {statusModal?.action === "delete" && t("users.detail.delete")}
              {statusModal?.action === "restore" && t("users.detail.restore")}
              {statusModal?.action === "suspend" && t("users.detail.lockAccount")}
              {statusModal?.action === "activate" && t("users.detail.unlock")}
            </Button>
          </div>
        </div>
      </Modal>

      {/* All Sessions Modal */}
      <Modal isOpen={sessionsModalOpen} title={t("users.detail.allSessions")} onClose={() => setSessionsModalOpen(false)} className="max-w-2xl">
        <div className="divide-y divide-ui-border">
          {sessions.map((session) => (
            <SessionItem key={session.sessionId} session={session} revokingSessionId={revokingSessionId} onRevoke={handleRevokeSession} />
          ))}
        </div>
      </Modal>

      {/* Audit Log Modal */}
      <Modal isOpen={auditLogsModalOpen} title={t("users.detail.auditLog")} onClose={() => setAuditLogsModalOpen(false)} className="max-w-2xl">
        <div className="space-y-4">
          {auditLogsLoading ? (
            <div className="flex justify-center py-10"><LoadingSpinner variant="inline" className="h-5 w-5" /></div>
          ) : auditLogs.length === 0 ? (
            <p className="py-8 text-center text-sm text-text-muted">{t("users.detail.auditEmpty")}</p>
          ) : (
            <div className="relative space-y-0">
              {auditLogs.map((log, idx) => (
                <div key={log.id ?? idx} className="relative flex gap-4 pb-6 pl-8">
                  {idx < auditLogs.length - 1 && (
                    <div className="absolute left-[11px] top-5 bottom-0 w-0.5 bg-surface-subtle" />
                  )}
                  <div className="absolute left-[5px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-brand-400 bg-surface-card" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-text-primary">{log.action === "AssignRole" ? t("users.detail.auditAssignRole", { value: log.newValue ?? "" }) :
                        log.action === "RemoveRole" ? t("users.detail.auditRemoveRole", { value: log.newValue ?? "" }) :
                        log.action === "update_user_info" ? t("users.detail.auditUpdateInfo") :
                        log.action === "CreateUser" ? t("users.detail.auditCreateAccount", { value: log.newValue ?? "" }) :
                        log.action === "create_user" ? t("users.detail.auditCreateUser") : t(`admin:detail.auditActions.${log.action}`, { defaultValue: formatAuditAction(log.action) })}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-text-muted">
                      {t("users.detail.auditBy")} <span className="font-medium text-text-secondary">{log.actorName}</span>
                      {log.actorRole === "Staff" ? t("users.detail.auditRoleStaff") : log.actorRole === "Admin" ? t("users.detail.auditRoleAdmin") : ""}
                    </p>
                    {log.oldValue && log.newValue && (
                      <p className="mt-1 text-xs text-text-muted break-words">
                        <span className="line-through text-red-400">{log.oldValue}</span>
                        {" → "}
                        <span className="text-emerald-600">{log.newValue}</span>
                      </p>
                    )}
                    <p className="mt-1 text-xs text-text-muted">
                      {new Intl.DateTimeFormat(getFormatLocale(), { dateStyle: "medium", timeStyle: "short" }).format(new Date(log.timestamp))}
                      {log.ipAddress && ` · IP: ${log.ipAddress}`}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

function VerificationItem({ icon, label, verified, extra }: { icon: React.ReactNode; label: string; verified: boolean; extra?: string }) {
  const { t } = useTranslation("staff");
  return (
    <div className="flex items-center gap-3">
      <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${verified ? "bg-emerald-100 text-emerald-600" : "bg-surface-subtle text-text-muted"}`}>
        {icon}
      </div>
      <div>
        <p className="text-xs text-text-muted">{label}</p>
        <div className="flex items-center gap-1.5">
          <span className={`text-sm font-medium ${verified ? "text-emerald-700" : "text-text-muted"}`}>
            {verified ? t("users.detail.verifiedBadge") : t("users.detail.unverifiedBadge")}
          </span>
          {extra && <span className="text-xs text-text-muted">({extra})</span>}
        </div>
      </div>
    </div>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-text-muted">{label}</p>
      <p className="text-sm font-medium text-text-secondary">{value}</p>
    </div>
  );
}

function describeSessionDevice(userAgent: string | null | undefined, t: TFunction) {
  if (!userAgent) return { label: t("users.detail.sessionUnknownDevice"), mobile: false };
  const mobile = /Android|iPhone|iPad|Mobile/i.test(userAgent);
  const browser = /Edg\//.test(userAgent) ? "Microsoft Edge"
    : /Chrome\//.test(userAgent) ? "Google Chrome"
      : /Firefox\//.test(userAgent) ? "Mozilla Firefox"
        : /Safari\//.test(userAgent) ? "Safari" : t("users.detail.sessionBrowserFallback");
  const os = /Windows/i.test(userAgent) ? "Windows"
    : /Android/i.test(userAgent) ? "Android"
      : /iPhone|iPad|Mac OS/i.test(userAgent) ? "Apple"
        : /Linux/i.test(userAgent) ? "Linux" : t("users.detail.sessionOsFallback");
  return { label: t("users.detail.sessionDeviceOn", { browser, os }), mobile };
}

function formatSessionDate(value: string) {
  return new Intl.DateTimeFormat(getFormatLocale(), { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function SessionItem({ session, revokingSessionId, onRevoke }: { session: AdminLoginSession; revokingSessionId: string; onRevoke: (id: string) => void }) {
  const { t } = useTranslation("staff");
  const device = describeSessionDevice(session.deviceType, t);
  const DeviceIcon = device.mobile ? Smartphone : Laptop;
  return (
    <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <div className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-surface-subtle">
          <DeviceIcon className="h-4 w-4 text-text-secondary" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-text-primary">{device.label}</p>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${session.isActive ? "bg-emerald-50 text-emerald-700" : "bg-surface-subtle text-text-muted"}`}>
              {session.isActive ? t("users.detail.sessionActive") : t("users.detail.sessionExpired")}
            </span>
          </div>
          <p className="mt-1 text-sm text-text-muted">IP: {session.ipAddress || t("users.detail.sessionUnknownIp")}</p>
          <p className="mt-0.5 text-xs text-text-muted">{t("users.detail.sessionSignedInAt", { time: formatSessionDate(session.signedInAt) })}</p>
        </div>
      </div>
      {session.isActive && (
        <Button isLoading={revokingSessionId === session.sessionId} onClick={() => onRevoke(session.sessionId)} size="sm" variant="secondary">
          {t("users.detail.sessionSignOut")}
        </Button>
      )}
    </div>
  );
}
