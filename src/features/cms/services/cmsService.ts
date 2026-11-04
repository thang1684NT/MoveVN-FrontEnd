import { apiClient } from "@/services/apiClient";
import i18n from "@/i18n";
import { endpoints } from "@/services/endpoints";
import type { ApiResponse } from "@/features/auth/types";
import type { CmsPageResponse, CmsPageNavigationItem } from "@/features/cms/types";

/** Ngôn ngữ đang hiển thị (hoặc override). Gửi kèm theo query lang cho public CMS APIs. */
function currentLang(override?: string) {
  return override ?? (i18n.resolvedLanguage === "en" ? "en" : "vi");
}

export async function getCmsPageNavigation(contentType?: string, category?: string, lang?: string) {
  const res = await apiClient.get<ApiResponse<CmsPageNavigationItem[]>>(endpoints.publicCmsPages.navigation, {
    params: {
      ...(contentType ? { contentType } : {}),
      ...(category ? { category } : {}),
      lang: currentLang(lang),
    },
  });
  return res.data.data ?? [];
}

export async function getCmsPageBySlug(slug: string, lang?: string) {
  const res = await apiClient.get<ApiResponse<CmsPageResponse | null>>(endpoints.publicCmsPages.bySlug(slug), {
    params: { lang: currentLang(lang) },
  });
  return res.data.data;
}
