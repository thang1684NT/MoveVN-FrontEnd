import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import CmsPageRenderer from "@/features/cms/components/CmsPageRenderer";
import { setCmsPageMeta } from "@/features/cms/utils/seo";
import { splitCmsNav } from "@/features/cms/utils/navigation";
import { getCmsPageNavigation, getCmsPageBySlug } from "@/features/cms/services/cmsService";
import type { CmsPageNavigationItem, CmsPageResponse } from "@/features/cms/types";

const LOAD_ERROR = "Kh\u00F4ng th\u1EC3 t\u1EA3i n\u1ED9i dung. Vui l\u00F2ng th\u1EED l\u1EA1i.";

export default function PolicyPage() {
  const { slug } = useParams<{ slug: string }>();

  const [navItems, setNavItems] = useState<CmsPageNavigationItem[]>([]);
  const [page, setPage] = useState<CmsPageResponse | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    getCmsPageNavigation().then(setNavItems).catch(() => {});
  }, []);

  const load = useCallback(() => {
    if (!slug) return;
    setPage(undefined);
    setLoadError(null);
    getCmsPageBySlug(slug)
      .then((data) => setPage(data ?? null))
      .catch(() => setLoadError(LOAD_ERROR));
  }, [slug]);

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
      heroTitle={"Ch\u00EDnh s\u00E1ch & Quy \u0111\u1ECBnh"}
      error={loadError}
      onRetry={loadError ? load : undefined}
    />
  );
}
