import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import CmsPageRenderer from "@/features/cms/components/CmsPageRenderer";
import { setCmsPageMeta } from "@/features/cms/utils/seo";
import { getCmsPageNavigation, getCmsPageBySlug } from "@/features/cms/services/cmsService";
import type { CmsPageNavigationItem, CmsPageResponse } from "@/features/cms/types";

export default function FaqDetailPage() {
  const { t, i18n } = useTranslation("faq");
  const { slug } = useParams<{ slug: string }>();

  const [navItems, setNavItems] = useState<CmsPageNavigationItem[]>([]);
  const [page, setPage] = useState<CmsPageResponse | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!slug) return;
    setPage(undefined);
    setLoadError(null);
    setNavItems([]);
    getCmsPageBySlug(slug)
      .then((data) => {
        if (!data || data.contentType !== "FAQ") {
          setPage(null);
          return;
        }
        setPage(data);
        getCmsPageNavigation("FAQ", data.category ?? undefined)
          .then(setNavItems)
          .catch(() => {});
      })
      .catch(() => setLoadError(t("detail.loadError")));
  }, [slug, t, i18n.resolvedLanguage]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (page) {
      setCmsPageMeta({
        title: page.title,
        description: page.description,
        canonicalPath: `/faq/${page.slug}`,
      });
    }
  }, [page]);

  const status = loadError ? "error" : page === undefined ? "loading" : "ready";

  return (
    <CmsPageRenderer
      status={status}
      page={page ?? null}
      navItems={navItems}
      basePath="/faq"
      heroTitle={t("detail.heroTitle")}
      error={loadError}
      onRetry={loadError ? load : undefined}
    />
  );
}
