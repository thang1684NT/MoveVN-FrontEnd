import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import CmsPageRenderer from "@/features/cms/components/CmsPageRenderer";
import { setCmsPageMeta } from "@/features/cms/utils/seo";
import { splitCmsNav } from "@/features/cms/utils/navigation";
import { getCmsPageNavigation, getCmsPageBySlug } from "@/features/cms/services/cmsService";
import type { CmsPageNavigationItem, CmsPageResponse } from "@/features/cms/types";

export default function PolicyPage() {
  const { t, i18n } = useTranslation("policy");
  const { slug } = useParams<{ slug: string }>();
  const language = i18n.resolvedLanguage;

  const [navItems, setNavItems] = useState<CmsPageNavigationItem[]>([]);
  const [page, setPage] = useState<CmsPageResponse | null | undefined>(undefined);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    getCmsPageNavigation().then(setNavItems).catch(() => {});
  }, [language]);

  const load = useCallback(() => {
    if (!slug) return;
    setPage(undefined);
    setLoadError(false);
    getCmsPageBySlug(slug)
      .then((data) => setPage(data ?? null))
      .catch(() => setLoadError(true));
  }, [slug, language]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (page) setCmsPageMeta({ title: page.title, description: page.description });
  }, [page]);

  const status = loadError ? "error" : page === undefined ? "loading" : "ready";
  const { policyNav } = splitCmsNav(navItems);

  return (
    <CmsPageRenderer
      status={status}
      page={page ?? null}
      navItems={policyNav}
      basePath="/policies"
      heroTitle={t("heroTitle")}
      onRetry={loadError ? load : undefined}
    />
  );
}
