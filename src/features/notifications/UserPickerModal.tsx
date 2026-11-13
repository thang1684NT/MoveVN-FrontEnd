import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Modal from "@/components/common/Modal";
import UserAvatar from "@/components/common/UserAvatar";
import type { AdminUserListItem } from "@/features/admin/types";
import { getAdminUsers } from "@/features/admin/services/adminUserService";
import { getStaffUsers } from "@/features/staff/services/staffUserService";
import { getApiErrorMessage } from "@/services/apiClient";

const PAGE_SIZE = 10;

const STATUS_TONES: Record<string, string> = {
  Active: "bg-emerald-100 text-emerald-700",
  Pending: "bg-amber-100 text-amber-700",
  Suspended: "bg-red-100 text-red-700",
  Deleted: "bg-surface-subtle text-text-secondary",
};

const UserRow = memo(function UserRow({
  user,
  checked,
  onToggle,
}: {
  user: AdminUserListItem;
  checked: boolean;
  onToggle: (user: AdminUserListItem) => void;
}) {
  const { t } = useTranslation("admin");
  return (
    <li>
      <button
        type="button"
        onClick={() => onToggle(user)}
        aria-pressed={checked}
        className={`flex w-full items-center gap-3 px-3 py-2 text-left transition-colors ${
          checked ? "bg-brand-50 dark:bg-surface-elevated" : "hover:bg-surface-base"
        }`}
      >
        <input type="checkbox" checked={checked} readOnly tabIndex={-1} className="pointer-events-none h-4 w-4 accent-brand-600" />
        <UserAvatar fullName={user.fullName} avatarUrl={user.avatarUrl} className="h-8 w-8 text-xs" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-text-primary">{user.fullName}</p>
          <p className="truncate text-[11px] text-text-muted">
            {user.email}
            {user.phone ? ` · ${user.phone}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
          {user.roles.map((userRole) => (
            <span key={userRole} className="rounded bg-brand-50 px-1.5 py-0.5 text-[11px] font-medium text-brand-700 dark:bg-surface-card dark:text-brand-300">
              {t(`users.roles.${userRole}`, { defaultValue: userRole })}
            </span>
          ))}
          <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${STATUS_TONES[user.status] ?? STATUS_TONES.Deleted}`}>
            {t(`users.statuses.${user.status}`, { defaultValue: user.status })}
          </span>
        </div>
      </button>
    </li>
  );
});

type UserPickerModalProps = {
  isOpen: boolean;
  isStaff: boolean;
  selected: AdminUserListItem[];
  onClose: () => void;
  onConfirm: (users: AdminUserListItem[]) => void;
};

export default function UserPickerModal({ isOpen, isStaff, selected, onClose, onConfirm }: UserPickerModalProps) {
  const { t } = useTranslation("admin");
  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<AdminUserListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Record<number, AdminUserListItem>>({});

  const pickedUsers = useMemo(() => Object.values(picked), [picked]);

  const roleOptions = useMemo(
    () => [
      { value: "", label: t("broadcast.userPicker.allRoles") },
      { value: "Customer", label: t("users.roles.Customer", { defaultValue: "Customer" }) },
      { value: "Owner", label: t("users.roles.Owner", { defaultValue: "Owner" }) },
      ...(isStaff
        ? []
        : [
            { value: "Staff", label: t("users.roles.Staff", { defaultValue: "Staff" }) },
            { value: "Admin", label: t("users.roles.Admin", { defaultValue: "Admin" }) },
          ]),
    ],
    [isStaff, t],
  );

  const statusOptions = useMemo(
    () => [
      { value: "", label: t("broadcast.userPicker.allStatuses") },
      ...["Active", "Pending", "Suspended", "Deleted"].map((value) => ({
        value,
        label: t(`users.statuses.${value}`, { defaultValue: value }),
      })),
    ],
    [t],
  );

  const pageNumbers = useMemo(() => {
    const pages: (number | "…")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }
    pages.push(1);
    if (page > 3) pages.push("…");
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
    if (page < totalPages - 2) pages.push("…");
    pages.push(totalPages);
    return pages;
  }, [page, totalPages]);

  useEffect(() => {
    if (!isOpen) return;
    setPicked(Object.fromEntries(selected.map((user) => [user.userId, user])));
    setKeywordDraft("");
    setKeyword("");
    setRole("");
    setStatus("");
    setPage(1);
  }, [isOpen, selected]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    const request = isStaff ? getStaffUsers : getAdminUsers;
    request({
      keyword: keyword || undefined,
      role: role || undefined,
      status: status || undefined,
      page,
      pageSize: PAGE_SIZE,
    })
      .then((result) => {
        if (cancelled) return;
        setItems(result.items);
        setTotalCount(result.totalCount);
        setTotalPages(result.totalPages);
        if (result.totalPages > 0 && page > result.totalPages) setPage(result.totalPages);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getApiErrorMessage(err, t("broadcast.userPicker.loadFailed")));
        setItems([]);
        setTotalCount(0);
        setTotalPages(0);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isStaff, keyword, role, status, page, t]);

  const toggle = useCallback((user: AdminUserListItem) => {
    setPicked((prev) => {
      const next = { ...prev };
      if (next[user.userId]) delete next[user.userId];
      else next[user.userId] = user;
      return next;
    });
  }, []);

  function applyKeyword() {
    setPage(1);
    setKeyword(keywordDraft.trim());
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t("broadcast.userPicker.title")}
      className="max-w-3xl"
      backdropBlur={false}
    >
      <div className="space-y-3">
        <form
          className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,140px)_minmax(0,140px)_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            applyKeyword();
          }}
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              value={keywordDraft}
              onChange={(event) => setKeywordDraft(event.target.value)}
              placeholder={t("broadcast.userPicker.searchPlaceholder")}
              className="h-9 w-full rounded-lg border border-ui-border bg-surface-card pl-9 pr-3 text-[13px] text-text-primary outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
            />
          </div>
          <FormDropdown
            value={role}
            onChange={(value) => {
              setRole(value);
              setPage(1);
            }}
            className="!mt-0"
            triggerClassName="h-9 !min-h-9 text-[13px]"
            options={roleOptions}
            aria-label={t("broadcast.userPicker.allRoles")}
          />
          <FormDropdown
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            className="!mt-0"
            triggerClassName="h-9 !min-h-9 text-[13px]"
            options={statusOptions}
            aria-label={t("broadcast.userPicker.allStatuses")}
          />
          <Button type="submit" size="sm" className="h-9 !min-h-9 text-xs">
            <Search className="h-3.5 w-3.5" />
            {t("broadcast.userPicker.search")}
          </Button>
        </form>

        {error ? (
          <p role="alert" className="rounded-md border border-danger-border bg-danger-surface px-3 py-2 text-xs text-danger-foreground">
            {error}
          </p>
        ) : null}

        <div className="overflow-hidden rounded-lg border border-ui-border">
          <div className="flex items-center justify-between border-b border-ui-border bg-surface-base px-3 py-2 text-[11px] font-medium text-text-muted">
            <span>{t("broadcast.userPicker.count", { count: totalCount })}</span>
            <span>{t("broadcast.userPicker.selected", { count: pickedUsers.length })}</span>
          </div>
          <div className={`max-h-80 overflow-y-auto ${isLoading ? "opacity-60" : ""}`} aria-busy={isLoading}>
            {isLoading && items.length === 0 ? (
              <div className="flex min-h-32 items-center justify-center"><LoadingSpinner /></div>
            ) : items.length === 0 ? (
              <p className="py-10 text-center text-[13px] text-text-muted">{t("broadcast.userPicker.empty")}</p>
            ) : (
              <ul className="divide-y divide-ui-border">
                {items.map((user) => (
                  <UserRow key={user.userId} user={user} checked={!!picked[user.userId]} onToggle={toggle} />
                ))}
              </ul>
            )}
          </div>
          {totalPages > 1 ? (
            <div className="flex items-center justify-center gap-1 border-t border-ui-border px-3 py-2">
              <button
                type="button"
                aria-label={t("broadcast.userPicker.previous")}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={page <= 1 || isLoading}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-base disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              {pageNumbers.map((p, index) =>
                p === "…" ? (
                  <span key={`ellipsis-${index}`} className="inline-flex h-7 w-7 items-center justify-center text-[11px] text-text-muted">
                    …
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    aria-current={p === page ? "page" : undefined}
                    onClick={() => setPage(p)}
                    disabled={isLoading}
                    className={`inline-flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-[11px] font-semibold tabular-nums transition-colors disabled:cursor-not-allowed ${
                      p === page
                        ? "bg-brand-600 text-white shadow-sm"
                        : "text-text-secondary hover:bg-surface-base"
                    }`}
                  >
                    {p}
                  </button>
                ),
              )}
              <button
                type="button"
                aria-label={t("broadcast.userPicker.next")}
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={page >= totalPages || isLoading}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-base disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ui-border pt-3">
          <button
            type="button"
            onClick={() => setPicked({})}
            disabled={pickedUsers.length === 0}
            className="text-xs font-medium text-brand-700 hover:underline disabled:cursor-not-allowed disabled:opacity-40 dark:text-brand-300"
          >
            {t("broadcast.userPicker.clear")}
          </button>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              {t("ui.cancel")}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onConfirm(pickedUsers);
                onClose();
              }}
            >
              {t("broadcast.userPicker.confirm", { count: pickedUsers.length })}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}