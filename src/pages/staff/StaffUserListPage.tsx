import OperationsFilterField from "@/components/operations/OperationsFilterField";
import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsHero from "@/components/operations/OperationsHero";
import { ChevronDown, ChevronLeft, ChevronRight, Eye, Plus, Power, Search, SlidersHorizontal, Trash2, UsersRound } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import Alert from "@/components/common/Alert";
import { getFormatLocale } from "@/i18n/formatLocale";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Modal from "@/components/common/Modal";
import UserStatusToggle from "@/components/common/UserStatusToggle";
import useClickOutside from "@/hooks/useClickOutside";
import { getStaffUsers, updateStaffUserStatus, createStaffCustomer, createStaffOwner } from "@/features/staff/services/staffUserService";
import type { AdminUserListItem, AdminUserListParams } from "@/features/admin/types";
import { usePresenceStore } from "@/features/presence/usePresence";
import CreateCustomerModal from "@/features/admin/components/CreateCustomerModal";
import CreateOwnerModal from "@/features/admin/components/CreateOwnerModal";

const PAGE_SIZE = 10;

const statusOptions = ["Active", "Pending", "Suspended", "Deleted"];

function FilterDropdown({ value, label, options, onChange }: { value: string; label: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  const { t } = useTranslation("staff");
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
        <span className="font-medium">{current?.label ?? t("users.list.all")}</span>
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

type StaffUserListPageProps = {
  title: string;
  subtitle: string;
  roleFilter: string;
  showRoleColumn?: boolean;
};

export default function StaffUserListPage({ title, subtitle, roleFilter, showRoleColumn = false }: StaffUserListPageProps) {
  const { t } = useTranslation("staff");
  const navigate = useNavigate();

  const sortOptions = [
    { value: "", label: t("users.list.sortNewest") },
    { value: "oldest", label: t("users.list.sortOldest") },
    { value: "name_asc", label: t("users.list.sortNameAsc") },
    { value: "name_desc", label: t("users.list.sortNameDesc") },
  ];

  const statusLabels: Record<string, { bg: string; text: string; label: string }> = {
    Active: { bg: "bg-emerald-100", text: "text-emerald-700", label: t("users.list.statusActive") },
    Pending: { bg: "bg-amber-100", text: "text-amber-700", label: t("users.list.statusPending") },
    Suspended: { bg: "bg-red-100", text: "text-red-700", label: t("users.list.statusSuspended") },
    Deleted: { bg: "bg-surface-subtle", text: "text-text-secondary", label: t("users.list.statusDeleted") },
  };

  const statusDescriptions: Record<string, string> = {
    Active: t("users.list.statusDescActive"),
    Pending: t("users.list.statusDescPending"),
    Suspended: t("users.list.statusDescSuspended"),
    Deleted: t("users.list.statusDescDeleted"),
  };

  function formatLastSeen(lastSeenAt: string | null) {
    if (!lastSeenAt) return t("users.list.lastSeenNever");
    const diffMs = Date.now() - new Date(lastSeenAt).getTime();
    const diffMinutes = Math.max(0, Math.floor(diffMs / 60_000));
    if (diffMinutes < 1) return t("users.list.lastSeenJustNow");
    if (diffMinutes < 60) return t("users.list.lastSeenMinutesAgo", { minutes: diffMinutes });
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return t("users.list.lastSeenHoursAgo", { hours: diffHours });
    const diffDays = Math.floor(diffHours / 24);
    return t("users.list.lastSeenDaysAgo", { days: diffDays });
  }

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
      const result = await getStaffUsers(params);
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
      setError("users.list.loadError");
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
    navigate(`/staff/users/${userId}`);
  }

  function handleCreated() {
    void loadUsers(page, keyword, sortBy, statusFilter, onlineFilter);
  }

  async function handleToggleStatus(user: AdminUserListItem) {
    const newStatus = user.status === "Active" ? "Suspended" : "Active";
    await updateStaffUserStatus(user.userId, { status: newStatus });
    setUsers((items) => items.map((item) => item.userId === user.userId ? { ...item, status: newStatus } : item));
  }

  async function handleConfirmAction() {
    if (!confirmModal) return;
    setActionLoading(true);
    try {
      const newStatus = confirmModal.action === "delete" ? "Deleted" : "Active";
      await updateStaffUserStatus(confirmModal.user.userId, { status: newStatus });
      setUsers((items) => items.map((item) => item.userId === confirmModal.user.userId ? { ...item, status: newStatus } : item));
      setConfirmModal(null);
    } catch {
      setError("users.list.actionError");
    } finally {
      setActionLoading(false);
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
          {roleFilter === "Owner" ? t("users.list.addOwner") : t("users.list.addCustomer")}
        </Button>
      </div>
      </OperationsHero>

      {error && <Alert variant="error">{t(error)}</Alert>}

      <>
      <OperationsFilterPanel title={t("users.list.filterTitle")}>
<div className="flex flex-wrap items-end gap-3  ">
          <OperationsFilterField label={t("users.list.keyword")}><div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              ref={searchRef}
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t("users.list.keywordPlaceholder")}
              className="h-9 w-full rounded-md border border-ui-border-strong bg-surface-card pl-9 pr-3 text-sm text-text-primary placeholder-text-muted outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
          </div></OperationsFilterField>

          <button
            type="button"
            onClick={handleSearch}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand-700 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-800"
          >
            <Search className="h-4 w-4" />
            {t("users.list.search")}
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
            {t("users.list.filter")}
          </button>
        </div>

        {showFilters && (
          <div className="flex flex-wrap items-center gap-3  bg-surface-base ">
            <FilterDropdown
              label={t("users.list.sortLabel")}
              value={sortBy}
              onChange={handleSort}
              options={sortOptions}
            />

            <FilterDropdown
              label={t("users.list.statusLabel")}
              value={statusFilter}
              onChange={handleStatusFilter}
              options={[{ value: "", label: t("users.list.all") }, ...statusOptions.map((s) => ({ value: s, label: statusLabels[s]?.label ?? s }))]}
            />

            <FilterDropdown
              label={t("users.list.onlineLabel")}
              value={onlineFilter}
              onChange={handleOnlineFilter}
              options={[
                { value: "", label: t("users.list.all") },
                { value: "online", label: t("users.list.online") },
                { value: "offline", label: t("users.list.offline") },
              ]}
            />

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-brand-700 hover:text-brand-800"
              >
                {t("users.list.clearFilters")}
              </button>
            )}
          </div>
        )}
      </OperationsFilterPanel>
<div className="ops-card overflow-hidden rounded-md border border-ui-border bg-surface-card">


        <div className="flex items-center justify-between border-b border-ui-border px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-medium text-text-secondary">
            <UsersRound className="h-4 w-4 text-brand-700" />
            {t("users.list.userCount", { count: totalCount })}
          </div>
          {isLoading && <LoadingSpinner variant="inline" className="h-4 w-4" />}
        </div>

        <div className="ops-table-scroll overflow-x-auto">
          <table className="min-w-[640px] ops-data-table ops-data-table--compact min-w-full divide-y divide-ui-border text-sm">
            <thead className="bg-surface-base text-left text-xs font-semibold uppercase text-text-muted">
              <tr>
                <th className="px-4 py-3">{t("users.list.colUser")}</th>
                {showRoleColumn && <th className="px-4 py-3">{t("users.list.colRole")}</th>}
                <th className="px-4 py-3">{t("users.list.colAccount")}</th>
                <th className="px-4 py-3">{t("users.list.colActivity")}</th>
                <th className="px-4 py-3">{t("users.list.colCreated")}</th>
                <th className="w-32 px-4 py-3 text-center">{t("users.list.colActions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ui-border">
              {visibleUsers.map((user) => (
                <tr key={user.userId} className="hover:bg-surface-base">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {user.avatarUrl ? (
                        <img src={user.avatarUrl} alt="" className="h-9 w-9 rounded-full object-cover" />
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">
                          {user.fullName.charAt(0).toUpperCase()}
                        </div>
                      )}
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
                            {role}
                          </span>
                        ))}
                      </div>
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div>
                        <span className={`inline-flex rounded px-2 py-1 text-xs font-medium ${statusLabels[user.status]?.bg ?? "bg-surface-subtle"} ${statusLabels[user.status]?.text ?? "text-text-secondary"}`}>
                          {statusLabels[user.status]?.label ?? user.status}
                        </span>
                        <p className="mt-1 text-xs text-text-muted">{statusDescriptions[user.status] ?? t("users.list.unknownStatus")}</p>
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
                    <div className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${user.isOnline ? "bg-emerald-500" : "bg-slate-300"}`} />
                      <div>
                        <div className={`font-medium ${user.isOnline ? "text-emerald-700" : "text-text-secondary"}`}>
                          {user.isOnline ? t("users.list.online") : t("users.list.offline")}
                        </div>
                        <div className="text-xs text-text-muted">
                          {user.isOnline ? t("users.list.activeNow") : formatLastSeen(user.lastSeenAt)}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-text-secondary">
                    {new Date(user.createdAt).toLocaleDateString(getFormatLocale())}
                  </td>
                  <td className="w-32 px-4 py-3 text-center">
                    <div className="flex items-center justify-center gap-2 whitespace-nowrap">
                      <Button
                        aria-label={t("users.list.viewDetails")}
                        className="h-10 w-10 px-0 text-blue-600 hover:bg-blue-50 hover:text-blue-800"
                        onClick={() => handleViewUser(user.userId)}
                        size="sm"
                        title={t("users.list.viewDetails")}
                        variant="ghost"
                      >
                        <Eye className="h-5 w-5" />
                      </Button>
                      {user.status === "Deleted" ? (
                        <Button
                          aria-label={t("users.list.restoreAccount")}
                          className="h-10 w-10 px-0 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-800"
                          onClick={() => setConfirmModal({ user, action: "restore" })}
                          size="sm"
                          title={t("users.list.restoreAccount")}
                          variant="ghost"
                        >
                          <Power className="h-5 w-5" />
                        </Button>
                      ) : (
                        <Button
                          aria-label={t("users.list.deleteAccount")}
                          className="h-10 w-10 px-0 text-red-500 hover:bg-red-50 hover:text-red-700"
                          onClick={() => setConfirmModal({ user, action: "delete" })}
                          size="sm"
                          title={t("users.list.deleteAccount")}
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
                  <td colSpan={showRoleColumn ? 6 : 5} className="px-4 py-10 text-center text-sm text-text-muted">
                    {t("users.list.empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-ui-border px-4 py-3">
            <div className="text-sm text-text-muted">
              {t("users.list.pageInfo", { page, totalPages })}
            </div>
            <div className="flex items-center gap-1">
              <button aria-label={t("users.list.prevPage")}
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

              <button aria-label={t("users.list.nextPage")}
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
        title={confirmModal?.action === "delete" ? t("users.list.confirmDeleteTitle") : t("users.list.confirmRestoreTitle")}
        onClose={() => setConfirmModal(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">
            {confirmModal?.action === "delete"
              ? t("users.list.confirmDeleteBody", { name: confirmModal?.user.fullName })
              : t("users.list.confirmRestoreBody", { name: confirmModal?.user.fullName })}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmModal(null)}>
              {t("users.list.cancel")}
            </Button>
            <Button
              isLoading={actionLoading}
              onClick={handleConfirmAction}
            variant={confirmModal?.action === "delete" ? "danger" : "primary"}
            >
              {confirmModal?.action === "delete" ? t("users.list.delete") : t("users.list.restore")}
            </Button>
          </div>
        </div>
      </Modal>

      {roleFilter === "Customer" && (
        <CreateCustomerModal isOpen={createModalOpen} onClose={() => setCreateModalOpen(false)} onCreated={handleCreated} createCustomerFn={createStaffCustomer} />
      )}
      {roleFilter === "Owner" && (
        <CreateOwnerModal isOpen={createModalOpen} onClose={() => setCreateModalOpen(false)} onCreated={handleCreated} createOwnerFn={createStaffOwner} />
      )}
    </div>
  );
}
