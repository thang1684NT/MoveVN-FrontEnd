import { apiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
import type { ApiResponse } from "@/features/auth/types";
import type { CmsPageResponse } from "@/features/cms/types";

export type CmsPageListItem = CmsPageResponse;

export type CreateCmsPagePayload = {
  slug: string;
  title: string;
  content: string;
  contentType?: string;
  category?: string;
  description?: string;
  bannerImageUrl?: string;
  bannerImagePublicId?: string;
  displayOrder?: number;
  status?: string;
};

export type UpdateCmsPagePayload = {
  title: string;
  content: string;
  isActive: boolean;
  contentType?: string;
  category?: string;
  description?: string;
  bannerImageUrl?: string;
  bannerImagePublicId?: string;
  displayOrder?: number;
  status?: string;
  expectedVersion?: number;
};

export type CmsPageFilters = {
  status?: string;
  contentType?: string;
  category?: string;
};

export type PagedResult<T> = {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export async function getAdminCmsPages(
  keyword?: string,
  page = 1,
  pageSize = 10,
  filters: CmsPageFilters = {},
) {
  const res = await apiClient.get<ApiResponse<PagedResult<CmsPageListItem>>>(endpoints.admin.cmsPages, {
    params: {
      keyword,
      page,
      pageSize,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.contentType ? { contentType: filters.contentType } : {}),
      ...(filters.category ? { category: filters.category } : {}),
    },
  });
  return res.data.data!;
}

export async function getAdminCmsPageById(id: number) {
  const res = await apiClient.get<ApiResponse<CmsPageResponse>>(endpoints.admin.cmsPageById(id));
  return res.data.data!;
}

export async function createAdminCmsPage(payload: CreateCmsPagePayload) {
  const res = await apiClient.post<ApiResponse<CmsPageResponse>>(endpoints.admin.cmsPages, payload);
  return res.data.data!;
}

export async function updateAdminCmsPage(id: number, payload: UpdateCmsPagePayload) {
  const res = await apiClient.put<ApiResponse<CmsPageResponse>>(endpoints.admin.cmsPageById(id), payload);
  return res.data.data!;
}

export async function deleteAdminCmsPage(id: number) {
  await apiClient.delete(endpoints.admin.cmsPageById(id));
}

export async function indexAdminCmsPage(id: number) {
  const res = await apiClient.post<ApiResponse<{ pageId: number; queued: boolean }>>(
    endpoints.admin.cmsPageEmbedding(id),
  );
  return res.data.data!;
}

// ---------- Bản dịch EN (CmsPageTranslations) ----------

export type CmsPageTranslation = {
  locale: string;
  title: string;
  description: string | null;
  content: string;
  version: number;
  updatedBy: number;
  updatedAt: string;
  /** "ok" | "stale" — "stale" nghĩa là bản VI đã được sửa sau lần lưu EN. */
  state: "ok" | "stale" | string;
};

export type SaveCmsPageTranslationPayload = {
  title: string;
  description?: string | null;
  content: string;
  expectedVersion?: number | null;
};

export async function getAdminCmsPageTranslations(id: number) {
  const res = await apiClient.get<ApiResponse<CmsPageTranslation[]>>(endpoints.admin.cmsPageTranslations(id));
  return res.data.data ?? [];
}

export async function getAdminCmsPageTranslation(id: number, locale: string) {
  const res = await apiClient.get<ApiResponse<CmsPageTranslation | null>>(endpoints.admin.cmsPageTranslation(id, locale));
  return res.data.data;
}

export async function saveAdminCmsPageTranslation(id: number, locale: string, payload: SaveCmsPageTranslationPayload) {
  const res = await apiClient.put<ApiResponse<CmsPageTranslation>>(endpoints.admin.cmsPageTranslation(id, locale), payload);
  return res.data.data!;
}

export async function deleteAdminCmsPageTranslation(id: number, locale: string) {
  await apiClient.delete(endpoints.admin.cmsPageTranslation(id, locale));
}

export type SaveCmsPageUploadedFile = {
  clientId: string;
  url: string;
  publicId: string;
  kind: string;
};

export type SaveCmsPageFailedFile = {
  clientId: string;
  fileName: string;
  error: string;
};

export type SaveCmsPageResult = {
  page: CmsPageResponse;
  uploadedFiles: SaveCmsPageUploadedFile[];
  failedFiles: SaveCmsPageFailedFile[];
  removedPublicIds: string[];
  warnings: string[];
};

/**
 * Single multipart CMS save (create or update) with pending image files.
 * No Cloudinary request happens before this call — the editor keeps local Files only.
 */
export async function saveAdminCmsPage(
  form: FormData,
  onUploadProgress?: (loaded: number, total: number) => void,
) {
  const res = await apiClient.post<ApiResponse<SaveCmsPageResult>>(
    endpoints.admin.cmsPagesSave,
    form,
    {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (event) => onUploadProgress?.(event.loaded, event.total ?? 0),
    },
  );
  return res.data.data!;
}

export type CmsBannerUploadResult = {
  imageUrl: string;
  imagePublicId: string;
};

export async function uploadCmsBanner(file: File) {
  const form = new FormData();
  form.append("file", file);
  const res = await apiClient.post<ApiResponse<CmsBannerUploadResult>>(
    endpoints.admin.cmsBannerUpload,
    form,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return res.data.data!;
}
