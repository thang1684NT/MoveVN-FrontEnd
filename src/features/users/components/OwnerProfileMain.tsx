import { useMemo, useState, type ReactNode } from "react";
import { LayoutGrid, List, Search, X, Car, Bike } from "lucide-react";
import EmptyState from "@/components/common/EmptyState";
import ProfileVehicleCard from "@/features/users/components/ProfileVehicleCard";
import ProfileReviewsPanel from "@/features/users/components/ProfileReviewsPanel";
import { Skeleton } from "@/components/common/Skeleton";
import type { PublicProfileVehicle, PublicUserProfile } from "@/features/users/services/publicUserProfileService";

const PAGE_SIZE = 6;

type Tab = "vehicles" | "reviews";
type VehicleGroup = "all" | "car" | "bike";
type VehicleSort = "recent" | "priceAsc" | "priceDesc";
type VehicleLayout = "grid" | "list";

const SORT_LABELS: Record<VehicleSort, string> = {
  recent: "Mới nhất",
  priceAsc: "Giá thấp đến cao",
  priceDesc: "Giá cao đến thấp",
};

function groupOf(vehicle: PublicProfileVehicle): Exclude<VehicleGroup, "all"> {
  return vehicle.vehicleType === "Car" ? "car" : "bike";
}

function sortVehicles(vehicles: PublicProfileVehicle[], sort: VehicleSort): PublicProfileVehicle[] {
  if (sort === "recent") return vehicles;
  return [...vehicles].sort((a, b) => (sort === "priceAsc" ? a.pricePerDay - b.pricePerDay : b.pricePerDay - a.pricePerDay));
}

function searchVehicles(vehicles: PublicProfileVehicle[], query: string): PublicProfileVehicle[] {
  if (!query.trim()) return vehicles;
  const q = query.toLowerCase().trim();
  return vehicles.filter(
    (v) =>
      v.brandName.toLowerCase().includes(q) ||
      v.modelName.toLowerCase().includes(q) ||
      (v.variantName?.toLowerCase().includes(q) ?? false) ||
      v.address.toLowerCase().includes(q),
  );
}

export default function OwnerProfileMain({ profile }: { profile: PublicUserProfile }) {
  const [tab, setTab] = useState<Tab>("vehicles");
  const [group, setGroup] = useState<VehicleGroup>("all");
  const [sort, setSort] = useState<VehicleSort>("recent");
  const [layout, setLayout] = useState<VehicleLayout>("grid");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const groupCounts = useMemo(() => {
    let car = 0;
    let bike = 0;
    for (const vehicle of profile.vehicles) {
      if (groupOf(vehicle) === "car") car += 1;
      else bike += 1;
    }
    return { car, bike };
  }, [profile.vehicles]);

  const filteredVehicles = useMemo(() => {
    const byGroup = group === "all" ? profile.vehicles : profile.vehicles.filter((v) => groupOf(v) === group);
    const bySearch = searchVehicles(byGroup, searchQuery);
    return sortVehicles(bySearch, sort);
  }, [group, profile.vehicles, sort, searchQuery]);

  const visibleVehicles = filteredVehicles.slice(0, visibleCount);
  const remainingVehicles = filteredVehicles.length - visibleVehicles.length;

  function selectGroup(next: VehicleGroup) {
    setGroup(next);
    setVisibleCount(PAGE_SIZE);
    setSearchQuery("");
  }

  function selectSort(next: VehicleSort) {
    setSort(next);
    setVisibleCount(PAGE_SIZE);
  }

  function selectTab(next: Tab) {
    setTab(next);
    setVisibleCount(PAGE_SIZE);
  }

  function loadMoreVehicles() {
    setIsLoadingMore(true);
    setTimeout(() => {
      setVisibleCount((c) => c + PAGE_SIZE);
      setIsLoadingMore(false);
    }, 300);
  }

  const hasActiveFilters = group !== "all" || searchQuery.trim() !== "";

  return (
    <div className="space-y-5">
      {/* Tab switcher */}
      <div
        role="tablist"
        aria-label="Nội dung hồ sơ"
        className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-ui-border/80 bg-surface-card p-1.5 shadow-sm dark:border-ui-border dark:bg-surface-card"
      >
        <TabButton
          active={tab === "vehicles"}
          count={profile.totalVehicles}
          onClick={() => selectTab("vehicles")}
          id="tab-vehicles"
          controls="panel-vehicles"
        >
          <Car className="h-4 w-4" />
          Xe đang cho thuê
        </TabButton>

        <TabButton
          active={tab === "reviews"}
          count={profile.totalReviewsReceived}
          onClick={() => selectTab("reviews")}
          id="tab-reviews"
          controls="panel-reviews"
        >
          ★ Đánh giá nhận được
        </TabButton>
      </div>

      {/* Vehicles panel */}
      {tab === "vehicles" ? (
        <section id="panel-vehicles" className="space-y-4" aria-label="Xe đang cho thuê" aria-labelledby="tab-vehicles">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-text-primary dark:text-text-primary">Danh sách xe đang cho thuê</h2>
            <span className="rounded-lg bg-surface-subtle px-2.5 py-1 text-xs font-semibold text-text-secondary dark:bg-surface-subtle dark:text-text-secondary">
              {profile.vehicles.length} xe
            </span>
          </div>

          {profile.vehicles.length === 0 ? (
            <EmptyState title="Chưa có xe được công khai" description="Các xe đã được duyệt sẽ xuất hiện tại đây." />
          ) : (
            <>
              {/* Search bar */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted dark:text-text-muted" aria-hidden />
                <input
                  type="search"
                  placeholder="Tìm theo tên xe, địa điểm..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="h-10 w-full rounded-xl border border-ui-border bg-surface-card pl-9 pr-10 text-sm text-text-primary placeholder-text-muted transition-colors focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100 dark:border-ui-border dark:bg-surface-card dark:text-text-primary dark:placeholder-text-muted dark:focus:border-brand-700 dark:focus:ring-brand-950"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Xoá tìm kiếm"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary dark:text-text-muted dark:hover:text-text-secondary"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : null}
              </div>

              {/* Filter chips + layout + sort */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div
                  className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5"
                  role="group"
                  aria-label="Lọc theo loại xe"
                >
                  <FilterChip active={group === "all"} onClick={() => selectGroup("all")}>
                    Tất cả ({profile.vehicles.length})
                  </FilterChip>
                  {groupCounts.car > 0 ? (
                    <FilterChip active={group === "car"} onClick={() => selectGroup("car")}>
                      <Car className="h-3 w-3" />
                      Ô tô ({groupCounts.car})
                    </FilterChip>
                  ) : null}
                  {groupCounts.bike > 0 ? (
                    <FilterChip active={group === "bike"} onClick={() => selectGroup("bike")}>
                      <Bike className="h-3 w-3" />
                      Xe máy ({groupCounts.bike})
                    </FilterChip>
                  ) : null}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={sort}
                    onChange={(event) => selectSort(event.target.value as VehicleSort)}
                    aria-label="Sắp xếp xe"
                    className="h-9 rounded-lg border border-ui-border bg-surface-card px-2.5 text-xs font-medium text-text-secondary transition-colors hover:border-ui-border-strong focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100 dark:border-ui-border dark:bg-surface-card dark:text-text-secondary dark:focus:border-brand-700 dark:focus:ring-brand-950"
                  >
                    {(Object.keys(SORT_LABELS) as VehicleSort[]).map((value) => (
                      <option key={value} value={value}>
                        {SORT_LABELS[value]}
                      </option>
                    ))}
                  </select>

                  <div
                    className="inline-flex items-center rounded-lg border border-ui-border bg-surface-card p-0.5 dark:border-ui-border dark:bg-surface-card"
                    role="group"
                    aria-label="Kiểu hiển thị"
                  >
                    <LayoutButton active={layout === "grid"} label="Dạng lưới" onClick={() => setLayout("grid")}>
                      <LayoutGrid className="h-4 w-4" />
                    </LayoutButton>
                    <LayoutButton active={layout === "list"} label="Dạng danh sách" onClick={() => setLayout("list")}>
                      <List className="h-4 w-4" />
                    </LayoutButton>
                  </div>
                </div>
              </div>

              {/* No result state */}
              {filteredVehicles.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-ui-border px-6 py-10 text-center dark:border-ui-border">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-subtle dark:bg-surface-subtle">
                    <Search className="h-5 w-5 text-text-muted dark:text-text-muted" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-text-secondary dark:text-text-primary">
                    Không tìm thấy xe phù hợp
                  </p>
                  <p className="mt-1 text-xs text-text-muted dark:text-text-muted">
                    {searchQuery ? `Không có kết quả cho "${searchQuery}"` : "Không có xe phù hợp với bộ lọc hiện tại."}
                  </p>
                  {hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={() => {
                        selectGroup("all");
                        setSearchQuery("");
                      }}
                      className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg border border-ui-border px-3 text-xs font-semibold text-text-secondary transition-colors hover:border-brand-300 hover:text-brand-700 dark:border-ui-border dark:text-text-secondary dark:hover:border-brand-700 dark:hover:text-brand-300"
                    >
                      <X className="h-3.5 w-3.5" />
                      Xoá bộ lọc
                    </button>
                  ) : null}
                </div>
              ) : (
                <>
                  {/* Vehicle grid/list */}
                  <div className={layout === "grid" ? "grid gap-4 sm:grid-cols-2" : "flex flex-col gap-3"}>
                    {visibleVehicles.map((vehicle) => (
                      <ProfileVehicleCard key={vehicle.id} vehicle={vehicle} layout={layout} />
                    ))}
                  </div>

                  {/* Skeleton placeholders for load more */}
                  {isLoadingMore ? (
                    <div className={layout === "grid" ? "grid gap-4 sm:grid-cols-2" : "flex flex-col gap-3"}>
                      {Array.from({ length: Math.min(PAGE_SIZE, remainingVehicles) }, (_, i) => (
                        <div
                          key={i}
                          className={`overflow-hidden rounded-2xl border border-ui-border/80 bg-surface-card shadow-sm dark:border-ui-border dark:bg-surface-card ${
                            layout === "list" ? "flex flex-row" : "flex flex-col"
                          }`}
                        >
                          <Skeleton
                            className={
                              layout === "list"
                                ? "aspect-[4/3] w-32 shrink-0 rounded-none sm:w-44"
                                : "aspect-[16/10] w-full rounded-none"
                            }
                          />
                          <div className="flex flex-1 flex-col gap-2 p-4">
                            <Skeleton className="h-4 w-3/4" />
                            <Skeleton className="h-3 w-1/2" />
                            <Skeleton className="mt-2 h-4 w-24" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {/* Load More */}
                  {remainingVehicles > 0 && !isLoadingMore ? (
                    <div className="flex flex-col items-center gap-1">
                      <button
                        type="button"
                        onClick={loadMoreVehicles}
                        className="inline-flex h-10 items-center gap-2 rounded-xl border border-ui-border px-5 text-sm font-semibold text-text-secondary transition-all hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-ui-border dark:text-text-secondary dark:hover:border-brand-700 dark:hover:bg-brand-950/30 dark:hover:text-brand-300"
                      >
                        Xem thêm xe
                        <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-caption font-bold text-text-secondary dark:bg-surface-subtle dark:text-text-muted">
                          +{remainingVehicles}
                        </span>
                      </button>
                      <p className="text-caption text-text-muted dark:text-text-disabled">
                        Đang hiển thị {visibleVehicles.length} / {filteredVehicles.length}
                      </p>
                    </div>
                  ) : null}
                </>
              )}
            </>
          )}
        </section>
      ) : (
        <div id="panel-reviews" aria-labelledby="tab-reviews">
          <ProfileReviewsPanel profile={profile} description="Lịch sử đánh giá công khai theo từng vai trò." />
        </div>
      )}
    </div>
  );
}

function TabButton({
  active,
  count,
  onClick,
  id,
  controls,
  children,
}: {
  active: boolean;
  count: number;
  onClick: () => void;
  id: string;
  controls: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      id={id}
      role="tab"
      aria-selected={active}
      aria-controls={controls}
      onClick={onClick}
      className={`flex min-w-[140px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-xs font-semibold transition-all sm:px-4 sm:text-sm ${
        active
          ? "bg-brand-600 text-white shadow-sm"
          : "text-text-secondary hover:bg-surface-base hover:text-text-primary dark:text-text-secondary dark:hover:bg-surface-subtle dark:hover:text-text-primary"
      }`}
    >
      {children}
      <span
        className={`rounded-full px-1.5 py-0.5 text-xs ${
          active ? "bg-white/20 text-white" : "bg-surface-subtle text-text-secondary dark:bg-surface-subtle dark:text-text-secondary"
        }`}
      >
        {count}
      </span>
    </button>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
        active
          ? "border-brand-600 bg-brand-600 text-white shadow-sm"
          : "border-ui-border bg-surface-card text-text-secondary hover:border-ui-border-strong hover:text-text-primary dark:border-ui-border dark:bg-surface-card dark:text-text-secondary dark:hover:border-ui-border-strong dark:hover:text-text-primary"
      }`}
    >
      {children}
    </button>
  );
}

function LayoutButton({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-all ${
        active
          ? "bg-slate-900 text-white dark:bg-surface-subtle dark:text-text-primary"
          : "text-text-muted hover:text-text-primary dark:text-text-muted dark:hover:text-text-primary"
      }`}
    >
      {children}
    </button>
  );
}
