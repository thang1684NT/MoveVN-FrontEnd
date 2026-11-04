import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import CmsPageRenderer from "@/features/cms/components/CmsPageRenderer";
import { setCmsPageMeta } from "@/features/cms/utils/seo";
import { getCmsPageNavigation, getCmsPageBySlug } from "@/features/cms/services/cmsService";
import type { CmsPageNavigationItem, CmsPageResponse } from "@/features/cms/types";

export default function GuidePage() {
  const { t, i18n } = useTranslation(["policy", "common"]);
  const { slug } = useParams<{ slug: string }>();
  const language = i18n.resolvedLanguage;

  const [navItems, setNavItems] = useState<CmsPageNavigationItem[]>([]);
  const [page, setPage] = useState<CmsPageResponse | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    getCmsPageNavigation("GUIDE").then(setNavItems).catch(() => {});
  }, [language]);

  const load = useCallback(() => {
    if (!slug) return;
    setPage(undefined);
    setLoadError(null);
    getCmsPageBySlug(slug)
      .then((data) => {
        if (data && data.contentType && data.contentType !== "GUIDE") {
          setPage(null);
          return;
        }
        setPage(data ?? null);
      })
      .catch(() => setLoadError(t("common:contentLoadError")));
  }, [slug, language, t]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (page) {
      setCmsPageMeta({
        title: page.title,
        description: page.description,
        canonicalPath: `/huong-dan/${page.slug}`,
      });
    }
  }, [page]);

  const status = loadError ? "error" : page === undefined ? "loading" : "ready";

  return (
    <CmsPageRenderer
      status={status}
      page={page ?? null}
      navItems={navItems}
      basePath="/huong-dan"
      heroTitle={t("guideHeroTitle")}
      error={loadError}
      onRetry={loadError ? load : undefined}
    />
  );
}
