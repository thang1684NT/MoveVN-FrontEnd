import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsFilterField from "@/components/operations/OperationsFilterField";
import OperationsField from "@/components/operations/OperationsField";
import OperationsHero from "@/components/operations/OperationsHero";
import { ChevronLeft, ChevronRight, ImagePlus, Pencil, Plus, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import ActiveToggle from "@/components/common/ActiveToggle";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Modal from "@/components/common/Modal";
import { showToast } from "@/components/common/toastStore";
import {
  createBanner,
  deleteBanner,
  getBanners,
  toggleBanner,
  updateBanner,
  uploadBannerImage,
} from "@/features/banners/services/bannerService";
import type { Banner } from "@/features/banners/types";
import { getPromotions } from "@/features/promotions/services/promotionService";
import type { Promotion } from "@/features/promotions/types";
import { getFormatLocale } from "@/i18n/formatLocale";

const PAGE_SIZE = 10;
const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];
const MAX_FILE_BYTES = 5 * 1024 * 1024;

function toDatetimeLocal(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const offset = -d.getTimezoneOffset();
  const local = new Date(d.getTime() + offset * 60000);
  return local.toISOString().slice(0, 16);
}

function toUtcIso(datetimeLocal?: string) {
  if (!datetimeLocal) return undefined;
  const d = new Date(datetimeLocal);
  if (isNaN(d.getTime())) return datetimeLocal;
  return d.toISOString();
}

function formatDateTime(iso?: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleString(getFormatLocale(), { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function getApiMessage(err: unknown, fallback: string) {
  const data = (err as { response?: { data?: { message?: string } } })?.response?.data;
  return data?.message || fallback;
}

export default function AdminBannersPage() {
  const { t } = useTranslation("admin");
  const [items, setItems] = useState<Banner[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [keyword, setKeyword] = useState("");
  const [filterActive, setFilterActive] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<Banner | null>(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Banner | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imagePublicId, setImagePublicId] = useState("");
  const [imageTouched, setImageTouched] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [promotionId, setPromotionId] = useState("");
  const [approvedPromos, setApprovedPromos] = useState<Promotion[]>([]);
  const [loadingPromos, setLoadingPromos] = useState(false);
  const [popupTitle, setPopupTitle] = useState("");
  const [popupDescription, setPopupDescription] = useState("");
  const [popupCtaLabel, setPopupCtaLabel] = useState("Nhận voucher");
  const [displayOrder, setDisplayOrder] = useState("0");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const dragCounter = useRef(0);

  const load = useCallback(
    async (nextPage = 1) => {
      setIsLoading(true);
      setError(null);
      try {
        const params: Record<string, string | number | boolean | undefined> = {
          page: nextPage,
          pageSize: PAGE_SIZE,
        };
        if (keyword.trim()) params.keyword = keyword.trim();
        if (filterActive === "true") params.isActive = true;
        else if (filterActive === "false") params.isActive = false;
        const result = await getBanners(params);
        setItems(result.items);
        setPage(result.page);
        setTotalPages(result.totalPages || Math.max(1, Math.ceil(result.totalCount / PAGE_SIZE)));
      } catch {
        setError("banners.loadError");
      } finally {
        setIsLoading(false);
      }
    },
    [keyword, filterActive],
  );

  useEffect(() => {
    void load(1);
  }, [load]);

  const pageNumbers = useMemo(() => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push("...");
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
      if (page < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [page, totalPages]);

  function goToPage(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages) return;
    void load(nextPage);
  }

  function resetFilters() {
    setKeyword("");
    setFilterActive("");
    setShowFilters(false);
  }

  async function loadApprovedPromos() {
    setLoadingPromos(true);
    try {
      const result = await getPromotions({ page: 1, pageSize: 100, isActive: true });
      setApprovedPromos(result.items.filter((p) => p.approvalStatus === "Approved"));
    } catch {
      setApprovedPromos([]);
    } finally {
      setLoadingPromos(false);
    }
  }

  function resetForm() {
    setTitle("");
    setImageUrl("");
    setImagePublicId("");
    setImageTouched(false);
    setUploadError("");
    setPromotionId("");
    setPopupTitle("");
    setPopupDescription("");
    setPopupCtaLabel("Nhận voucher");
    setDisplayOrder("0");
    setStartAt("");
    setEndAt("");
    setIsActive(true);
    setFormError("");
  }

  function openCreate() {
    setEditItem(null);
    resetForm();
    setModalOpen(true);
    void loadApprovedPromos();
  }

  const selectedPromo = useMemo(
    () => approvedPromos.find((p) => String(p.id) === promotionId),
    [approvedPromos, promotionId],
  );

  function handlePromotionChange(value: string) {
    setPromotionId(value);
    const promo = approvedPromos.find((p) => String(p.id) === value);
    if (promo) {
      // Đồng bộ một lần từ Promotion (submit sẽ dùng Promotion làm source of truth).
      setPopupTitle(promo.name);
      setPopupDescription(promo.description ?? "");
    } else {
      setPopupTitle("");
      setPopupDescription("");
    }
  }

  function openEdit(item: Banner) {
    setEditItem(item);
    setTitle(item.title);
    setImageUrl(item.imageUrl);
    setImagePublicId(item.imagePublicId ?? "");
    setImageTouched(false);
    setUploadError("");
    setPromotionId(item.promotionId != null ? String(item.promotionId) : "");
    setPopupTitle(item.popupTitle ?? "");
    setPopupDescription(item.popupDescription ?? "");
    setPopupCtaLabel(item.popupCtaLabel || "Nhận voucher");
    setDisplayOrder(String(item.displayOrder));
    setStartAt(toDatetimeLocal(item.startAt));
    setEndAt(toDatetimeLocal(item.endAt));
    setIsActive(item.isActive);
    setFormError("");
    setModalOpen(true);
    void loadApprovedPromos();
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = "";
    void handleImageFile(file);
  }

  function handleDragEnter(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current += 1;
    if (e.dataTransfer.types.includes("Files")) setDragActive(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current = Math.max(0, dragCounter.current - 1);
    if (dragCounter.current === 0) setDragActive(false);
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current = 0;
    setDragActive(false);
    if (uploading) return;
    void handleImageFile(e.dataTransfer.files?.[0]);
  }

  async function handleImageFile(file: File | undefined) {
    if (!file) return;

    const ext = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setUploadError(t("banners.imageInvalidType"));
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setUploadError(t("banners.imageTooLarge"));
      return;
    }

    // Instant local preview: admin sees the image immediately, no waiting for upload.
    if (localPreview) URL.revokeObjectURL(localPreview);
    const previewUrl = URL.createObjectURL(file);
    setLocalPreview(previewUrl);

    setUploading(true);
    setUploadError("");
    try {
      // Downscale/compress client-side so the upload itself is fast.
      const optimized = await compressBannerImage(file);
      const result = await uploadBannerImage(optimized);
      setImageUrl(result.imageUrl);
      setImagePublicId(result.imagePublicId);
      setImageTouched(true);
    } catch (err) {
      setUploadError(getApiMessage(err, t("banners.uploadFailed")));
    } finally {
      URL.revokeObjectURL(previewUrl);
      setLocalPreview(null);
      setUploading(false);
    }
  }

  /**
   * Resize to max 1920px wide + re-encode (JPEG/WebP q0.85) so uploads are small
   * and fast. Skips files that are already small enough. Banners display as
   * 16/9 cover, so 1920px loses no visible quality.
   */
  async function compressBannerImage(file: File): Promise<File> {
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (!bitmap) return file;
    const MAX_W = 1920;
    const needsResize = bitmap.width > MAX_W;
    const needsReencode = file.size > 1024 * 1024;
    if (!needsResize && !needsReencode) {
      bitmap.close();
      return file;
    }
    const scale = needsResize ? MAX_W / bitmap.width : 1;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const mime = file.type === "image/webp" ? "image/webp" : "image/jpeg";
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, 0.85));
    if (!blob) return file;
    const base = file.name.replace(/\.[^.]+$/, "");
    return new File([blob], `${base}${mime === "image/webp" ? ".webp" : ".jpg"}`, { type: mime });
  }

  function validateForm() {
    if (!title.trim()) return t("banners.validation.titleRequired");
    if (title.trim().length > 200) return t("banners.validation.titleMax");
    if (!editItem && !imageUrl) return t("banners.validation.imageRequired");
    if (selectedPromo && !selectedPromo.description?.trim())
      return t("banners.validation.promoNoDescription");
    if (!selectedPromo && !popupTitle.trim()) return t("banners.validation.popupTitleRequired");
    if (popupTitle.trim().length > 200) return t("banners.validation.popupTitleMax");
    if (!popupDescription.trim()) return t("banners.validation.popupContentRequired");
    if (popupDescription.trim().length > 2000) return t("banners.validation.popupContentMax");
    if (!popupCtaLabel.trim()) return t("banners.validation.ctaRequired");
    if (popupCtaLabel.trim().length > 100) return t("banners.validation.ctaMax");
    const order = Number(displayOrder);
    if (!Number.isInteger(order) || order < 0) return t("banners.validation.orderInvalid");
    if (startAt && endAt && new Date(startAt) >= new Date(endAt)) return t("banners.validation.dateRangeInvalid");
    return "";
  }

  async function handleSave() {
    const validationMessage = validateForm();
    if (validationMessage) {
      setFormError(validationMessage);
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      // Banner gắn Promotion: nội dung popup lấy tự động từ Promotion (source of truth).
      const effectiveTitle = selectedPromo ? selectedPromo.name : popupTitle.trim();
      const effectiveDescription = selectedPromo
        ? (selectedPromo.description?.trim() || selectedPromo.name)
        : popupDescription.trim();
      if (editItem) {
        const payload: Parameters<typeof updateBanner>[1] = {
          title: title.trim(),
          popupTitle: effectiveTitle,
          popupDescription: effectiveDescription,
          popupCtaLabel: popupCtaLabel.trim(),
          displayOrder: Number(displayOrder),
          isActive,
        };
        if (imageTouched) {
          payload.imageUrl = imageUrl;
          payload.imagePublicId = imagePublicId || undefined;
        }
        if (promotionId) payload.promotionId = Number(promotionId);
        else if (editItem.promotionId != null) payload.clearPromotion = true;
        if (startAt) payload.startAt = toUtcIso(startAt);
        else if (editItem.startAt) payload.clearStartAt = true;
        if (endAt) payload.endAt = toUtcIso(endAt);
        else if (editItem.endAt) payload.clearEndAt = true;
        await updateBanner(editItem.id, payload);
        showToast({ type: "success", title: t("banners.successTitle"), message: t("banners.updatedToast") });
      } else {
        await createBanner({
          title: title.trim(),
          imageUrl,
          imagePublicId: imagePublicId || undefined,
          promotionId: promotionId ? Number(promotionId) : undefined,
          popupTitle: effectiveTitle,
          popupDescription: effectiveDescription,
          popupCtaLabel: popupCtaLabel.trim(),
          displayOrder: Number(displayOrder),
          isActive,
          startAt: toUtcIso(startAt),
          endAt: toUtcIso(endAt),
        });
        showToast({ type: "success", title: t("banners.successTitle"), message: t("banners.createdToast") });
      }
      setModalOpen(false);
      void load(page);
    } catch (err) {
      setFormError(getApiMessage(err, editItem ? t("banners.updateFailed") : t("banners.createFailed")));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(item: Banner) {
    try {
      await toggleBanner(item.id);
      void load(page);
    } catch {
      setError("banners.toggleFailed");
    }
  }

  function openDeleteConfirm(item: Banner) {
    setDeleteTarget(item);
    setDeleteError(null);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteBanner(deleteTarget.id);
      setDeleteTarget(null);
      showToast({ type: "success", title: t("banners.successTitle"), message: t("banners.deletedToast") });
      void load(page);
    } catch (err) {
      setDeleteError(getApiMessage(err, t("banners.deleteFailed")));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      <OperationsHero>
<div className="flex w-full flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">{t("banners.title")}</h1>
          <p className="mt-1 text-sm text-text-muted">{t("banners.description")}</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" /> {t("banners.add")}
        </Button>
      </div>
      </OperationsHero>

      {error && <Alert variant="error">{t(error)}</Alert>}

      <>
      <OperationsFilterPanel title={t("banners.filtersTitle")}>
<div className="flex flex-wrap items-end gap-3  p-4">
          <OperationsFilterField label={t("ui.keyword")}><div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void load(1);
              }}
              placeholder={t("banners.searchPlaceholder")}
              className="h-9 w-full rounded-md border border-ui-border-strong pl-9 pr-3 text-sm outline-none focus:border-brand-500"
            />
          </div></OperationsFilterField>
          <Button onClick={() => setShowFilters((p) => !p)} variant="secondary">
            <SlidersHorizontal className="h-4 w-4" /> {t("ui.filter")}
          </Button>
          <Button onClick={() => void load(1)}>
            <Search className="h-4 w-4" /> {t("ui.search")}
          </Button>
        </div>

        {showFilters && (
          <div className="relative z-20 flex flex-wrap items-end gap-4  bg-surface-base ">
            <OperationsField className="w-44">
              <label className="mb-1 block text-xs font-medium text-text-secondary">{t("ui.status")}</label>
              <FormDropdown
                value={filterActive}
                onChange={setFilterActive}
                placeholder={t("ui.all")}
                options={[
                  { value: "", label: t("ui.all") },
                  { value: "true", label: t("banners.statusActive") },
                  { value: "false", label: t("banners.statusInactive") },
                ]}
              />
            </OperationsField>
            <Button variant="secondary" onClick={resetFilters}>
              {t("banners.reset")}
            </Button>
          </div>
        )}
      </OperationsFilterPanel>
<section className="ops-card rounded-md border border-ui-border bg-surface-card">


        <div className="ops-table-scroll overflow-x-auto">
          <table className="ops-data-table min-w-[1000px] w-full table-fixed divide-y divide-ui-border text-sm">
            <thead className="bg-surface-base text-left text-xs font-semibold uppercase text-text-muted">
              <tr>
                <th className="w-16 px-3 py-3">{t("banners.columns.image")}</th>
                <th className="w-1/6 px-3 py-3">{t("banners.columns.title")}</th>
                <th className="w-28 px-3 py-3">{t("banners.columns.promotion")}</th>
                <th className="w-1/4 px-3 py-3">{t("banners.columns.popup")}</th>
                <th className="w-14 px-2 py-3 text-center">{t("banners.columns.order")}</th>
                <th className="w-36 px-3 py-3">{t("banners.columns.schedule")}</th>
                <th className="w-20 px-2 py-3">{t("banners.columns.status")}</th>
                <th className="w-20 px-2 py-3 text-center">{t("banners.columns.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ui-border">
              {items.map((item) => {
                const startLabel = formatDateTime(item.startAt);
                const endLabel = formatDateTime(item.endAt);
                return (
                <tr key={item.id} className="hover:bg-surface-base">
                  <td className="px-3 py-3">
                    <button type="button" onClick={() => setPreviewSrc(item.imageUrl)} title={t("banners.viewImage")}>
                      <img src={item.imageUrl} alt={item.title} loading="lazy" className="h-12 w-12 rounded-lg border border-ui-border object-cover" />
                    </button>
                  </td>
                  <td className="px-3 py-3 font-medium">
                    <span className="block truncate" title={item.title}>{item.title}</span>
                  </td>
                  <td className="px-3 py-3">
                    {item.promotionCode
                      ? <span className="inline-block max-w-full truncate rounded-md bg-brand-50 px-2 py-0.5 font-mono text-xs font-semibold text-brand-700" title={item.promotionCode}>{item.promotionCode}</span>
                      : <span className="text-text-muted">—</span>}
                  </td>
                  <td className="px-3 py-3">
                    <span className="block truncate font-medium" title={item.popupTitle}>{item.popupTitle}</span>
                    <span className="mt-0.5 block truncate text-xs text-text-muted" title={item.popupDescription ?? undefined}>
                      {item.popupDescription || <span className="text-text-muted">—</span>}
                    </span>
                  </td>
                  <td className="px-2 py-3 text-center tabular-nums">{item.displayOrder}</td>
                  <td className="px-3 py-3 text-xs leading-5 text-text-secondary">
                    {startLabel ? <span className="block truncate" title={t("banners.fromDate", { date: startLabel })}>{t("banners.fromDate", { date: startLabel })}</span> : null}
                    {endLabel ? <span className="block truncate" title={t("banners.toDate", { date: endLabel })}>{t("banners.toDate", { date: endLabel })}</span> : null}
                    {!startLabel && !endLabel && <span className="text-text-muted">{t("banners.alwaysVisible")}</span>}
                  </td>
                  <td className="px-2 py-3">
                    <ActiveToggle isActive={item.isActive} itemName={item.title} onToggle={() => handleToggle(item)} />
                  </td>
                  <td className="px-2 py-3 text-center">
                    <div className="flex items-center gap-1 justify-center">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        title={t("ui.edit")}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-brand-700 hover:bg-brand-50"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openDeleteConfirm(item)}
                        title={t("ui.delete")}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}
              {!isLoading && items.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-text-muted">
                    {t("banners.empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {isLoading && (
          <div className="flex justify-center border-t border-ui-border py-4">
            <LoadingSpinner variant="inline" className="h-5 w-5" />
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-ui-border px-4 py-3">
            <div className="text-sm text-text-muted">
              {t("banners.page", { page, total: totalPages })}
            </div>
            <div className="flex items-center gap-1">
              <button aria-label={t("ui.previous")}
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
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-md text-sm font-medium transition-colors ${p === page ? "bg-brand-700 text-white" : "text-text-secondary hover:bg-surface-subtle"}`}
                  >
                    {p}
                  </button>
                ),
              )}
              <button aria-label={t("ui.next")}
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
      </section>
      </>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editItem ? t("banners.editTitle") : t("banners.createTitle")}
      >
        <div className="hide-scrollbar max-h-[70vh] space-y-4 overflow-y-auto">
          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">
              {t("banners.fieldTitle")} <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("banners.titlePlaceholder")}
              maxLength={200}
              className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500"
            />
          </OperationsField>

          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">
              {t("banners.fieldImage")} {!editItem && <span className="text-red-500">*</span>}
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              className="hidden"
              onChange={handleFileSelect}
            />
            <div
              onDragEnter={handleDragEnter}
              onDragLeave={handleDragLeave}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              className={`mt-1 flex items-start gap-3 rounded-md border border-dashed p-3 transition-colors ${
                dragActive ? "border-brand-500 bg-brand-50" : "border-ui-border-strong bg-surface-base/50"
              }`}
            >
              {imageUrl || localPreview ? (
                <button
                  type="button"
                  onClick={() => imageUrl && setPreviewSrc(imageUrl)}
                  title={imageUrl ? t("banners.viewImage") : t("banners.uploading")}
                  className="relative"
                >
                  <img src={imageUrl || localPreview!} alt={t("banners.previewTitle")} className="h-20 w-36 rounded-md border border-ui-border bg-surface-card object-cover" />
                  {uploading && (
                    <span className="absolute inset-0 flex items-center justify-center rounded-md bg-surface-card/60 text-xs font-semibold text-text-secondary">
                      {t("banners.uploading")}
                    </span>
                  )}
                </button>
              ) : (
                <div className="ops-card flex h-20 w-36 items-center justify-center rounded-md border border-dashed border-ui-border-strong bg-surface-card px-2 text-center text-xs text-text-muted">
                  {dragActive ? t("banners.dropHere") : t("banners.noImage")}
                </div>
              )}
              <div>
                <Button type="button" variant="secondary" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                  {uploading ? <LoadingSpinner variant="inline" className="h-4 w-4" /> : <ImagePlus className="h-4 w-4" />}
                  {uploading ? t("banners.uploading") : imageUrl ? t("banners.changeImage") : t("banners.uploadImage")}
                </Button>
                <p className="mt-1.5 text-xs text-text-muted">{t("banners.dragHint")}</p>
              </div>
            </div>
            <p className="mt-1 text-xs text-text-muted">{t("banners.imageFormats")}</p>
            {uploadError && <p className="mt-1 text-xs font-medium text-rose-600">{uploadError}</p>}
          </OperationsField>

          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">{t("banners.promotionOptional")}</label>
            <FormDropdown
              value={promotionId}
              onChange={handlePromotionChange}
              placeholder={loadingPromos ? t("ui.loading") : t("banners.noPromotion")}
              disabled={loadingPromos}
              options={[
                { value: "", label: t("banners.noPromotion") },
                ...approvedPromos.map((p) => ({ value: String(p.id), label: `${p.code} — ${p.name}` })),
              ]}
            />
            <p className="mt-1 text-xs text-text-muted">{t("banners.promotionHint")}</p>
            {selectedPromo && (
              <div className="mt-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                <p className="font-bold">{t("banners.promotionLinked")}</p>
                <p className="mt-1"><span className="font-semibold">{t("banners.codeLabel")}</span> {selectedPromo.code}</p>
                <p className="mt-0.5"><span className="font-semibold">{t("banners.nameLabel")}</span> {selectedPromo.name}</p>
                <p className="mt-0.5">
                  <span className="font-semibold">{t("banners.discountLabel")}</span>{" "}
                  {selectedPromo.discountType === "Fixed"
                    ? `${Number(selectedPromo.discountValue).toLocaleString(getFormatLocale())}đ`
                    : `${selectedPromo.discountValue}%`}
                </p>
              </div>
            )}
          </OperationsField>

          <div className="rounded-md border border-ui-border bg-surface-base/60 p-4">
            <p className="text-sm font-semibold text-text-primary">{t("banners.popupSection")}</p>
            <p className="mt-1 text-xs text-text-muted">
              {t("banners.popupSectionHint")}
            </p>
            {selectedPromo ? (
              <div className="mt-3 space-y-3 rounded-md border border-brand-200 bg-brand-50/50 p-3">
                <p className="text-xs font-semibold text-brand-800">
                  {t("banners.popupFromPromotion")}
                </p>
                <div>
                  <p className="text-xs font-medium text-text-muted">{t("banners.popupTitleLabel")}</p>
                  <p className="mt-0.5 text-sm font-bold text-text-primary">{selectedPromo.name}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-text-muted">{t("banners.popupContentLabel")}</p>
                  <p className="mt-0.5 whitespace-pre-line text-sm text-text-secondary">
                    {selectedPromo.description?.trim() || selectedPromo.name}
                  </p>
                </div>
              </div>
            ) : (
            <div className="mt-3 space-y-4">
              <OperationsField>
                <label className="block text-sm font-medium text-text-secondary">
                  {t("banners.popupTitleField")} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={popupTitle}
                  onChange={(e) => setPopupTitle(e.target.value)}
                  placeholder={t("banners.popupTitlePlaceholder")}
                  maxLength={200}
                  className="mt-1 h-10 w-full rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm outline-none focus:border-brand-500"
                />
              </OperationsField>
              <OperationsField>
                <label className="block text-sm font-medium text-text-secondary">
                  {t("banners.popupDescriptionField")} <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={popupDescription}
                  onChange={(e) => setPopupDescription(e.target.value)}
                  placeholder={t("banners.popupDescriptionPlaceholder")}
                  rows={5}
                  maxLength={2000}
                  className="mt-1 min-h-28 w-full rounded-md border border-ui-border-strong bg-surface-card px-3 py-2 text-sm outline-none focus:border-brand-500"
                />
                <p className="mt-1 text-xs text-text-muted">{t("banners.popupDescriptionHint")}</p>
              </OperationsField>
            </div>
            )}
              <OperationsField className="mt-3">
                <label className="block text-sm font-medium text-text-secondary">
                  {t("banners.ctaLabel")} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={popupCtaLabel}
                  onChange={(e) => setPopupCtaLabel(e.target.value)}
                  placeholder={t("banners.ctaPlaceholder")}
                  maxLength={100}
                  className="mt-1 h-10 w-full rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm outline-none focus:border-brand-500"
                />
                <p className="mt-1 text-xs text-text-muted">{t("banners.ctaHint")}</p>
              </OperationsField>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">{t("banners.displayOrder")}</label>
              <input
                type="number"
                min={0}
                step={1}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500"
              />
            </OperationsField>
            <div className="flex items-end pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-text-secondary">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-brand-600"
                />
                {t("banners.activeCheckbox")}
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">{t("banners.startAt")}</label>
              <input
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500"
              />
            </OperationsField>
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">{t("banners.endAt")}</label>
              <input
                type="datetime-local"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500"
              />
            </OperationsField>
          </div>
          <p className="text-xs text-text-muted">{t("banners.scheduleHint")}</p>

          {formError && <Alert variant="error">{formError}</Alert>}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              {t("ui.cancel")}
            </Button>
            <Button onClick={handleSave} isLoading={saving}>
              {editItem ? t("banners.saveChanges") : t("banners.create")}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title={t("banners.deleteTitle")}
      >
        <p className="text-sm text-text-secondary">
          {t("banners.deleteMessage", { title: deleteTarget?.title })}
        </p>
        {deleteError && (
          <div className="mt-3">
            <Alert variant="error">{deleteError}</Alert>
          </div>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
            {t("ui.cancel")}
          </Button>
          <Button variant="danger" onClick={handleConfirmDelete} isLoading={deleting}>
            {t("ui.delete")}
          </Button>
        </div>
      </Modal>

      {previewSrc && (
        <ImagePreviewModal src={previewSrc} title={t("banners.previewTitle")} onClose={() => setPreviewSrc(null)} />
      )}
    </div>
  );
}
