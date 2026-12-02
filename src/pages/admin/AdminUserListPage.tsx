import OperationsFilterField from "@/components/operations/OperationsFilterField";
import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsHero from "@/components/operations/OperationsHero";
import { ChevronDown, ChevronLeft, ChevronRight, Eye, Plus, Power, Search, SlidersHorizontal, Trash2, UsersRound } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { useNavigate } from "react-router-dom";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Modal from "@/components/common/Modal";
import FormField from "@/components/common/FormField";
import PasswordField from "@/components/common/PasswordField";
import UserStatusToggle from "@/components/common/UserStatusToggle";
import UserAvatar from "@/components/common/UserAvatar";
import useClickOutside from "@/hooks/useClickOutside";
import { getAdminUsers, updateUserStatus, createStaff } from "@/features/admin/services/adminUserService";
import type { AdminUserListItem, AdminUserListParams } from "@/features/admin/types";
import { usePresenceStore } from "@/features/presence/usePresence";
import { getApiErrorMessage } from "@/services/apiClient";
import CreateCustomerModal from "@/features/admin/components/CreateCustomerModal";
import CreateOwnerModal from "@/features/admin/components/CreateOwnerModal";

const PAGE_SIZE = 10;

const sortOptions = [
  { value: "", label: "users.sort.newest" },
  { value: "oldest", label: "users.sort.oldest" },
  { value: "name_asc", label: "users.sort.nameAsc" },
  { value: "name_desc", label: "users.sort.nameDesc" },
];

const statusOptions = ["Active", "Pending", "Suspended", "Deleted"];

const statusLabels: Record<string, { bg: string; text: string }> = {
  Active: { bg: "bg-emerald-100", text: "text-emerald-700" },
  Pending: { bg: "bg-amber-100", text: "text-amber-700" },
  Suspended: { bg: "bg-red-100", text: "text-red-700" },
  Deleted: { bg: "bg-surface-subtle", text: "text-text-secondary" },
};

function FilterDropdown({ value, label, options, onChange }: { value: string; label: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  const { t } = useTranslation("admin");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));

  const current = options.find((o) => o.value === value);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-ui-border-strong bg-surface-card px-2.5 text-sm text-text-secondary transition-colors hover:bg-surface-base"
      >
        <span className="text-xs text-text-muted">{label}:</span>
        <span className="font-medium">{current?.label ?? t("users.all")}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="ops-card dropdown-scrollbar absolute left-0 top-full z-20 mt-1 max-h-72 w-44 overflow-auto rounded-md border border-ui-border bg-surface-card py-1 shadow-lg">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
              className={`flex w-full items-center px-3 py-1.5 text-left text-sm transition-colors ${
                opt.value === value
                  ? "bg-brand-100 text-brand-700 font-medium"
                  : "text-text-secondary hover:bg-brand-50 hover:text-brand-700"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function formatLastSeen(lastSeenAt: string | null, t: TFunction<"admin">) {
  if (!lastSeenAt) return t("users.noActivity");
  const diffMs = Date.now() - new Date(lastSeenAt).getTime();
  const diffMinutes = Math.max(0, Math.floor(diffMs / 60_000));
  if (diffMinutes < 1) return t("users.justNow");
  if (diffMinutes < 60) return t("users.minutesAgo", { count: diffMinutes });
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return t("users.hoursAgo", { count: diffHours });
  const diffDays = Math.floor(diffHours / 24);
  return t("users.daysAgo", { count: diffDays });
}

type AdminUserListPageProps = {
  title: string;
  subtitle: string;
  roleFilter: string;
  showRoleColumn?: boolean;
};

export default function AdminUserListPage({ title, subtitle, roleFilter, showRoleColumn = false }: AdminUserListPageProps) {
  const { t } = useTranslation("admin");
  const navigate = useNavigate();
  const [users, setUsers] = useState<AdminUserListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [keyword, setKeyword] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [onlineFilter, setOnlineFilter] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const presenceUsers = usePresenceStore((state) => state.users);
  const hydrateUsers = usePresenceStore((state) => state.hydrateUsers);
  const searchRef = useRef<HTMLInputElement>(null);
  const [confirmModal, setConfirmModal] = useState<{ user: AdminUserListItem; action: "delete" | "restore" } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ fullName: "", email: "", password: "", confirmPassword: "", employeeCode: "", department: "" });
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState("");

  const loadUsers = useCallback(async (p: number, kw: string, sort: string, status: string, online: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const params: AdminUserListParams = {
        page: p,
        pageSize: PAGE_SIZE,
        keyword: kw || undefined,
        sortBy: sort || undefined,
        role: roleFilter || undefined,
        status: status || undefined,
        isOnline: online === "online" ? true : online === "offline" ? false : undefined,
      };
      const result = await getAdminUsers(params);
      setUsers(result.items);
      setTotalCount(result.totalCount);
      setPage(result.page);
      setTotalPages(result.totalPages);
      hydrateUsers(result.items.map((u) => ({
        userId: u.userId,
        isOnline: u.isOnline,
        lastSeenAt: u.lastSeenAt,
      })));
    } catch {
      setError("users.loadError");
    } finally {
      setIsLoading(false);
    }
  }, [hydrateUsers, roleFilter]);

  useEffect(() => {
    void loadUsers(1, "", "", "", "");
  }, [loadUsers]);

  function handleSearch() {
    setPage(1);
    void loadUsers(1, keyword, sortBy, statusFilter, onlineFilter);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") handleSearch();
  }

  function handleSort(v: string) {
    setSortBy(v);
    setPage(1);
    void loadUsers(1, keyword, v, statusFilter, onlineFilter);
  }

  function handleStatusFilter(v: string) {
    setStatusFilter(v);
    setPage(1);
    void loadUsers(1, keyword, sortBy, v, onlineFilter);
  }

  function handleOnlineFilter(v: string) {
    setOnlineFilter(v);
    setPage(1);
    void loadUsers(1, keyword, sortBy, statusFilter, v);
  }

  function goToPage(p: number) {
    if (p < 1 || p > totalPages) return;
    setPage(p);
    void loadUsers(p, keyword, sortBy, statusFilter, onlineFilter);
  }

  function resetFilters() {
    setKeyword("");
    setSortBy("");
    setStatusFilter("");
    setOnlineFilter("");
    setPage(1);
    if (searchRef.current) searchRef.current.value = "";
    void loadUsers(1, "", "", "", "");
  }

  function handleViewUser(userId: number) {
    navigate(`/admin/users/${userId}`);
  }

  function handleCreated() {
    void loadUsers(page, keyword, sortBy, statusFilter, onlineFilter);
  }

  async function handleToggleStatus(user: AdminUserListItem) {
    const newStatus = user.status === "Active" ? "Suspended" : "Active";
    await updateUserStatus(user.userId, { status: newStatus });
    setUsers((items) => items.map((item) => item.userId === user.userId ? { ...item, status: newStatus } : item));
  }

  async function handleConfirmAction() {
    if (!confirmModal) return;
    setActionLoading(true);
    try {
      const newStatus = confirmModal.action === "delete" ? "Deleted" : "Active";
      await updateUserStatus(confirmModal.user.userId, { status: newStatus });
      setUsers((items) => items.map((item) => item.userId === confirmModal.user.userId ? { ...item, status: newStatus } : item));
      setConfirmModal(null);
    } catch {
      setError("users.actionError");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCreateStaff() {
    setCreateError("");
    if (!createForm.fullName.trim()) { setCreateError("users.nameRequired"); return; }
    if (!createForm.email.trim()) { setCreateError("users.emailRequired"); return; }
    if (!createForm.password) { setCreateError("users.passwordRequired"); return; }
    if (createForm.password !== createForm.confirmPassword) { setCreateError("users.passwordMismatch"); return; }
    if (!createForm.employeeCode.trim()) { setCreateError("users.employeeRequired"); return; }
    setCreateLoading(true);
    try {
      await createStaff({
        fullName: createForm.fullName.trim(),
        email: createForm.email.trim(),
        password: createForm.password,
        confirmPassword: createForm.confirmPassword,
        employeeCode: createForm.employeeCode.trim(),
        department: createForm.department.trim() || null,
      });
      setCreateModalOpen(false);
      setCreateForm({ fullName: "", email: "", password: "", confirmPassword: "", employeeCode: "", department: "" });
      void loadUsers(page, keyword, sortBy, statusFilter, onlineFilter);
    } catch (err: unknown) {
      setCreateError(getApiErrorMessage(err, "users.createError"));
    } finally {
      setCreateLoading(false);
    }
  }

  const hasActiveFilters = sortBy || statusFilter || onlineFilter;

  const visibleUsers = useMemo(
    () =>
      users.map((user) => {
        const livePresence = presenceUsers[user.userId];
        return livePresence
          ? { ...user, isOnline: livePresence.isOnline, lastSeenAt: livePresence.lastSeenAt }
          : user;
      }),
    [presenceUsers, users],
  );

  const pageNumbers = useMemo(() => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push("...");
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) {
        pages.push(i);
      }
      if (page < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [page, totalPages]);

  return (
    <div className="space-y-5">
      <OperationsHero>
<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">{title}</h1>
          <p className="mt-1 text-sm text-text-muted">{subtitle}</p>
        </div>
        <Button onClick={() => setCreateModalOpen(true)}>
          <Plus className="h-4 w-4" />
          {roleFilter === "Owner" ? t("users.addOwner") : roleFilter === "Customer" ? t("users.addCustomer") : t("users.addStaff")}
        </Button>
      </div>
      </OperationsHero>

      {error && <Alert variant="error">{t(error)}</Alert>}

      <>
      <OperationsFilterPanel title={t("users.filtersTitle")}>
<div className="flex flex-wrap items-end gap-3  ">
          <OperationsFilterField label={t("users.keyword")}><div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              ref={searchRef}
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t("users.searchPlaceholder")}
              className="h-9 w-full rounded-md border border-ui-border-strong bg-surface-card pl-9 pr-3 text-sm text-text-primary placeholder-text-muted outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
          </div></OperationsFilterField>

          <button
            type="button"
            onClick={handleSearch}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand-700 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-800"
          >
            <Search className="h-4 w-4" />
            {t("users.search")}
          </button>

          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors ${
              showFilters || hasActiveFilters
                ? "border-brand-300 bg-brand-50 text-brand-700"
                : "border-ui-border-strong text-text-secondary hover:bg-surface-base"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            {t("users.filters")}
          </button>
        </div>

        {showFilters && (
          <div className="flex flex-wrap items-center gap-3  bg-surface-base ">
            <FilterDropdown
              label={t("users.sortLabel")}
              value={sortBy}
              onChange={handleSort}
              options={sortOptions.map((option) => ({ ...option, label: t(option.label) }))}
            />

            <FilterDropdown
              label={t("users.status")}
              value={statusFilter}
              onChange={handleStatusFilter}
              options={[{ value: "", label: t("users.all") }, ...statusOptions.map((s) => ({ value: s, label: t(`users.statuses.${s}`, { defaultValue: s }) }))]}
            />

            <FilterDropdown
              label={t("users.onlineLabel")}
              value={onlineFilter}
              onChange={handleOnlineFilter}
              options={[
                { value: "", label: t("users.all") },
                { value: "online", label: t("users.online") },
                { value: "offline", label: t("users.offline") },
              ]}
            />

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-brand-700 hover:text-brand-800"
              >
                {t("users.clearFilters")}
              </button>
            )}
          </div>
        )}
      </OperationsFilterPanel>
<div className="ops-card overflow-hidden rounded-md border border-ui-border bg-surface-card">


        <div className="flex items-center justify-between border-b border-ui-border px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-medium text-text-secondary">
            <UsersRound className="h-4 w-4 text-brand-700" />
            {t("users.count", { count: totalCount })}
          </div>
          {isLoading && <LoadingSpinner variant="inline" className="h-4 w-4" />}
        </div>

        <div className="ops-table-scroll overflow-x-auto">
          <table className="min-w-[640px] ops-data-table ops-data-table--compact min-w-full divide-y divide-ui-border text-sm">
            <thead className="bg-surface-base text-left text-xs font-semibold uppercase text-text-muted">
              <tr>
                <th className="px-4 py-3">{t("users.user")}</th>
                {showRoleColumn && <th className="px-4 py-3">{t("users.role")}</th>}
                <th className="px-4 py-3">{t("users.account")}</th>
                <th className="px-4 py-3">{t("users.login")}</th>
                <th className="px-4 py-3">{t("users.activity")}</th>
                <th className="px-4 py-3">{t("users.createdAt")}</th>
                <th className="w-32 px-4 py-3 text-center">{t("users.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ui-border">
              {visibleUsers.map((user) => (
                <tr key={user.userId} className="hover:bg-surface-base">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <UserAvatar fullName={user.fullName} avatarUrl={user.avatarUrl} />
                      <div>
                        <div className="font-medium text-text-primary">{user.fullName}</div>
                        <div className="text-xs text-text-muted">{user.email}</div>
                        {user.phone && <div className="text-xs text-text-muted">{user.phone}</div>}
                      </div>
                    </div>
                  </td>
                  {showRoleColumn && (
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {user.roles.map((role) => (
                          <span key={role} className="rounded bg-brand-50 px-2 py-1 text-xs font-medium text-brand-700">
                            {t(`users.roles.${role}`, { defaultValue: role })}
                          </span>
                        ))}
                      </div>
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div>
                        <span className={`inline-flex rounded px-2 py-1 text-xs font-medium ${statusLabels[user.status]?.bg ?? "bg-surface-subtle"} ${statusLabels[user.status]?.text ?? "text-text-secondary"}`}>
                          {t(`users.statuses.${user.status}`, { defaultValue: user.status })}
                        </span>
                        <p className="mt-1 text-xs text-text-muted">{t(`users.statusDescriptions.${user.status}`, { defaultValue: t("users.unknown") })}</p>
                      </div>
                      {(user.status === "Active" || user.status === "Suspended") && (
                        <UserStatusToggle
                          isActive={user.status === "Active"}
                          userName={user.fullName}
                          onToggle={() => handleToggleStatus(user)}
                        />
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {user.authProvider === "Google" ? (
                      <span className="inline-flex items-center gap-1.5 rounded bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700">
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-surface-card text-caption font-bold shadow-sm">G</span>
                        Google
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded bg-surface-subtle px-2 py-1 text-xs font-medium text-text-secondary">
                        Email
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${user.isOnline ? "bg-emerald-500" : "bg-slate-300"}`} />
                      <div>
                        <div className={`font-medium ${user.isOnline ? "text-emerald-700" : "text-text-secondary"}`}>
                          {user.isOnline ? t("users.online") : t("users.offline")}
                        </div>
                        <div className="text-xs text-text-muted">
                          {user.isOnline ? t("users.activeNow") : formatLastSeen(user.lastSeenAt, t)}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-text-secondary">
                    {new Date(user.createdAt).toLocaleDateString("vi-VN")}
                  </td>
                  <td className="w-32 px-4 py-3 text-center">
                    <div className="flex items-center justify-center gap-2 whitespace-nowrap">
                      <Button
                        aria-label={t("users.view")}
                        className="h-10 w-10 px-0 text-blue-600 hover:bg-blue-50 hover:text-blue-800"
                        onClick={() => handleViewUser(user.userId)}
                        size="sm"
                        title={t("users.view")}
                        variant="ghost"
                      >
                        <Eye className="h-5 w-5" />
                      </Button>
                      {user.status === "Deleted" ? (
                        <Button
                          aria-label={t("users.restoreAccount")}
                          className="h-10 w-10 px-0 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-800"
                          onClick={() => setConfirmModal({ user, action: "restore" })}
                          size="sm"
                          title={t("users.restoreAccount")}
                          variant="ghost"
                        >
                          <Power className="h-5 w-5" />
                        </Button>
                      ) : (
                        <Button
                          aria-label={t("users.deleteAccount")}
                          className="h-10 w-10 px-0 text-red-500 hover:bg-red-50 hover:text-red-700"
                          onClick={() => setConfirmModal({ user, action: "delete" })}
                          size="sm"
                          title={t("users.deleteAccount")}
                          variant="ghost"
                        >
                          <Trash2 className="h-5 w-5" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}

              {!isLoading && visibleUsers.length === 0 && (
                <tr>
                  <td colSpan={showRoleColumn ? 7 : 6} className="px-4 py-10 text-center text-sm text-text-muted">
                    {t("users.empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-ui-border px-4 py-3">
            <div className="text-sm text-text-muted">
              {t("users.page", { page, total: totalPages })}
            </div>
            <div className="flex items-center gap-1">
              <button aria-label={t("users.previous")}
                type="button"
                disabled={page <= 1}
                onClick={() => goToPage(page - 1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              {pageNumbers.map((p, i) =>
                p === "..." ? (
                  <span key={`e-${i}`} className="flex h-8 w-8 items-center justify-center text-sm text-text-muted">
                    ...
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    onClick={() => goToPage(p as number)}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-md text-sm font-medium transition-colors ${
                      p === page
                        ? "bg-brand-700 text-white"
                        : "text-text-secondary hover:bg-surface-subtle"
                    }`}
                  >
                    {p}
                  </button>
                ),
              )}

              <button aria-label={t("users.next")}
                type="button"
                disabled={page >= totalPages}
                onClick={() => goToPage(page + 1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
      </>

      <Modal
        isOpen={!!confirmModal}
        title={confirmModal?.action === "delete" ? t("users.confirmDelete") : t("users.confirmRestore")}
        onClose={() => setConfirmModal(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">
            {confirmModal?.action === "delete"
              ? t("users.deletePrompt", { name: confirmModal?.user.fullName })
              : t("users.restorePrompt", { name: confirmModal?.user.fullName })}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmModal(null)}>
              {t("users.cancel")}
            </Button>
            <Button
              variant={confirmModal?.action === "delete" ? "primary" : "primary"}
              isLoading={actionLoading}
              onClick={handleConfirmAction}
              className={confirmModal?.action === "delete" ? "bg-red-600 hover:bg-red-700" : ""}
            >
              {confirmModal?.action === "delete" ? t("users.delete") : t("users.restore")}
            </Button>
          </div>
        </div>
      </Modal>

      {roleFilter === "Customer" && (
        <CreateCustomerModal isOpen={createModalOpen} onClose={() => setCreateModalOpen(false)} onCreated={handleCreated} />
      )}

      {roleFilter === "Owner" && (
        <CreateOwnerModal isOpen={createModalOpen} onClose={() => setCreateModalOpen(false)} onCreated={handleCreated} />
      )}

      {roleFilter === "Staff" && <Modal isOpen={createModalOpen} title={t("users.staffTitle")} onClose={() => setCreateModalOpen(false)}>
        <div className="space-y-4">
          <FormField
            label={t("users.fullName")}
            value={createForm.fullName}
            onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
            placeholder={t("users.namePlaceholder")}
          />
          <FormField
            label="Email"
            type="email"
            value={createForm.email}
            onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
            placeholder={t("users.emailPlaceholder")}
          />
          <PasswordField
            label={t("users.password")}
            value={createForm.password}
            onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
            placeholder={t("users.passwordPlaceholder")}
          />
          <PasswordField
            label={t("users.confirmPassword")}
            value={createForm.confirmPassword}
            onChange={(e) => setCreateForm({ ...createForm, confirmPassword: e.target.value })}
            placeholder={t("users.confirmPasswordPlaceholder")}
          />
          <FormField
            label={t("users.employeeCode")}
            value={createForm.employeeCode}
            onChange={(e) => setCreateForm({ ...createForm, employeeCode: e.target.value })}
            placeholder={t("users.employeePlaceholder")}
          />
          <FormField
            label={t("users.departmentOptional")}
            value={createForm.department}
            onChange={(e) => setCreateForm({ ...createForm, department: e.target.value })}
            placeholder={t("users.departmentPlaceholder")}
          />
          {createError && <p className="text-xs font-medium text-rose-600">{t(createError, { defaultValue: createError })}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateModalOpen(false)}>{t("users.cancel")}</Button>
            <Button isLoading={createLoading} onClick={handleCreateStaff}>
              <Plus className="h-4 w-4" />
              {t("users.createStaff")}
            </Button>
          </div>
        </div>
      </Modal>}
    </div>
  );
}
