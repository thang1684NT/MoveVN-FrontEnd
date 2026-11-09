import OperationsFilterField from "@/components/operations/OperationsFilterField";
import OperationsHero from "@/components/operations/OperationsHero";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { Skeleton } from "@/components/common/Skeleton";
import { getAdminOwnersWithVehicles } from "@/features/admin/services/adminPostManagementService";
import type { AdminOwnerListItem, PagedResult } from "@/features/admin/types";
import { Search, Car, Bike, ChevronLeft, ChevronRight, ShieldCheck, Eye } from "lucide-react";

export default function AdminOwnerVehiclesPage() {
  const { t } = useTranslation("admin");
  const navigate = useNavigate();
  const location = useLocation();
  const [data, setData] = useState<PagedResult<AdminOwnerListItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getAdminOwnersWithVehicles({ keyword: keyword || undefined, page, pageSize })
      .then((res) => { if (!cancelled) setData(res); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [keyword, page]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <OperationsHero>
<div>
        <h1 className="text-2xl font-bold text-text-primary">{t("ownerVehicles.title")}</h1>
        <p className="text-sm text-text-muted">{t("ownerVehicles.description")}</p>
      </div>
      </OperationsHero>

      <form onSubmit={handleSearch} className="flex items-center gap-3">
        <OperationsFilterField label={t("users.keyword")}><div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={t("ownerVehicles.searchPlaceholder")}
            className="h-10 w-full rounded-lg border border-ui-border bg-surface-card pl-9 pr-4 text-sm text-text-primary placeholder-text-muted transition-colors focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
        </div></OperationsFilterField>
      </form>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
        </div>
      ) : (
        <>
          <div className="ops-table-scroll overflow-x-auto rounded-xl border border-ui-border bg-surface-card shadow-sm">
            <table className="min-w-[880px] ops-data-table w-full text-sm">
              <thead>
                <tr className="border-b border-ui-border text-left text-xs font-medium text-text-muted">
                  <th className="px-5 py-3">{t("users.roles.Owner")}</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">{t("createCustomer.phone")}</th>
                  <th className="px-5 py-3 text-center">{t("createOwner.verification")}</th>
                  <th className="px-5 py-3 text-center">{t("ownerVehicles.total")}</th>
                  <th className="px-5 py-3 text-center">{t("createOwner.car")}</th>
                  <th className="px-5 py-3 text-center">{t("createOwner.motorbike")}</th>
                  <th className="px-5 py-3 text-center">{t("users.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border">
                {(data?.items ?? []).map((owner) => (
                  <tr
                    key={owner.userId}
                    className="hover:bg-surface-base/50 transition-colors cursor-pointer"
                    onClick={() => navigate(`/admin/users/${owner.userId}`, { state: { from: location.pathname } })}
                    title={t("ownerVehicles.userDetails")}
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        {owner.avatarUrl ? (
                          <img src={owner.avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
                        ) : (
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
                            {owner.fullName.charAt(0)}
                          </div>
                        )}
                        <span className="font-medium text-text-primary hover:text-brand-700 hover:underline">{owner.fullName}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-text-secondary">{owner.email ?? "-"}</td>
                    <td className="px-5 py-3 text-text-secondary">{owner.phone ?? "-"}</td>
                    <td className="px-5 py-3 text-center">
                      {owner.isVerified ? (
                        <ShieldCheck className="mx-auto h-4 w-4 text-emerald-500" />
                      ) : (
                        <span className="text-xs text-text-muted">-</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-center font-semibold text-text-primary">{owner.totalVehicles}</td>
                    <td className="px-5 py-3 text-center">
                      <span className="inline-flex items-center gap-1 text-xs text-text-secondary">
                        <Car className="h-3.5 w-3.5" /> {owner.carCount}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-center">
                      <span className="inline-flex items-center gap-1 text-xs text-text-secondary">
                        <Bike className="h-3.5 w-3.5" /> {owner.motorbikeCount}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-center">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); navigate(`/admin/posts/owners/${owner.userId}`, { state: { from: location.pathname } }); }}
                        className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-brand-600 hover:bg-brand-50 transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5" /> {t("ownerVehicles.view")}
                      </button>
                    </td>
                  </tr>
                ))}
                {data?.items.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-5 py-10 text-center text-sm text-text-muted">{t("ownerVehicles.emptyOwners")}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-xs text-text-muted">
                {t("ownerVehicles.pagination", { from: (page - 1) * pageSize + 1, to: Math.min(page * pageSize, data.totalCount), total: data.totalCount })}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-ui-border bg-surface-card px-3 text-xs font-medium text-text-secondary hover:bg-surface-base disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> {t("ownerVehicles.previous")}
                </button>
                <span className="text-xs text-text-muted">{page} / {data.totalPages}</span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                  disabled={page >= data.totalPages}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-ui-border bg-surface-card px-3 text-xs font-medium text-text-secondary hover:bg-surface-base disabled:opacity-40"
                >
                  {t("ownerVehicles.next")} <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
