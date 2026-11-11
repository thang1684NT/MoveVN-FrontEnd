import { Heart, Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import VehicleCard from "@/components/vehicles/VehicleCard";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { getApiErrorMessage } from "@/services/apiClient";
import Button from "@/components/common/Button";
import Pagination from "@/components/common/Pagination";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import {
  getFavoriteVehicles,
  removeFavoriteVehicle,
} from "@/features/vehicles/services/favoriteVehicleService";
import type { VehicleListItemResponse } from "@/features/vehicles/types";

const PAGE_SIZE = 12;

export default function CustomerFavoriteVehiclesPage() {
  const { t } = useTranslation("users");
  const navigate = useNavigate();
  const [items, setItems] = useState<VehicleListItemResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [reload, setReload] = useState(0);
  const requestVersion = useRef(0);
  const userId = useAuthStore(state => state.user?.userId);
  const invalidateRequests = useCallback(() => { requestVersion.current++; }, []);

  const load = useCallback(async () => {
    const version = ++requestVersion.current;
    setLoading(true);
    setError("");
    try {
      const result = await getFavoriteVehicles(page, PAGE_SIZE);
      if (version !== requestVersion.current) return;
      const pages = Math.max(1, Math.ceil(result.totalCount / PAGE_SIZE));
      setTotalCount(result.totalCount);
      setTotalPages(pages);
      // Removing the final item of a page (including on another device) may shrink the page count.
      if (page > pages) {
        setPage(pages);
        return;
      }
      setItems(result.items);
    } catch (error) {
      if (version !== requestVersion.current) return;
      setError(getApiErrorMessage(error, t("favorites.loadError")));
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, [page, t]);

  useEffect(() => {
    void load();
    return invalidateRequests;
  }, [load, reload, userId, invalidateRequests]);

  async function remove(vehicleId: number) {
    if (removingId !== null) return;
    setRemovingId(vehicleId);
    try {
      await removeFavoriteVehicle(vehicleId);
      if (useAuthStore.getState().user?.userId !== userId) return;
      invalidateRequests();
      setReload(value => value + 1);
    } catch (error) {
      if (useAuthStore.getState().user?.userId === userId)
        setError(getApiErrorMessage(error, t("favorites.removeError")));
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 pb-10">
      <DashboardHeader
        eyebrow={t("favorites.eyebrow")}
        title={t("favorites.title")}
        description={t("favorites.description")}
        actions={
          <button
            type="button"
            onClick={() => navigate("/vehicle")}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-brand-600 px-4 text-sm font-semibold text-white transition hover:bg-brand-700"
          >
            <Search className="h-4 w-4" />
            {t("favorites.findMore")}
          </button>
        }
      />

      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger-border bg-danger-surface p-4 text-sm text-danger-foreground"><p>{error}</p><Button variant="secondary" onClick={() => void load()}>{t("favorites.retry")}</Button></div>}
      {loading ? (
        <div className="flex min-h-72 items-center justify-center">
          <LoadingSpinner />
        </div>
      ) : items.length === 0 && !error ? (
        <div className="flex min-h-80 flex-col items-center justify-center rounded-xl border border-dashed border-ui-border-strong bg-surface-card p-8 text-center">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-500">
            <Heart className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-text-primary">{t("favorites.emptyTitle")}</h2>
          <p className="mt-2 max-w-md text-sm text-text-muted">
            {t("favorites.emptyDescription")}
          </p>
          <button
            type="button"
            onClick={() => navigate("/vehicle")}
            className="mt-5 inline-flex h-10 items-center rounded-md bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            {t("favorites.explore")}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="text-sm text-text-muted" aria-live="polite">{t("favorites.total", { count: totalCount })}</p>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((vehicle) => (
              <VehicleCard
                key={vehicle.id}
                vehicle={vehicle}
                onOpen={() => navigate(`/vehicle/${vehicle.id}`)}
                onBook={() => navigate(`/booking/new?vehicleId=${vehicle.id}`)}
                bookLabel={t("favorites.bookNow")}
                isFavorite
                favoriteLoading={removingId === vehicle.id}
                onToggleFavorite={() => void remove(vehicle.id)}
              />
            ))}
          </div>
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
