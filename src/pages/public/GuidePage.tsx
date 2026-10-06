import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import CmsPageRenderer from "@/features/cms/components/CmsPageRenderer";
import { setCmsPageMeta } from "@/features/cms/utils/seo";
import { getCmsPageNavigation, getCmsPageBySlug } from "@/features/cms/services/cmsService";
import type { CmsPageNavigationItem, CmsPageResponse } from "@/features/cms/types";

const LOAD_ERROR = "Kh\u00F4ng th\u1EC3 t\u1EA3i n\u1ED9i dung. Vui l\u00F2ng th\u1EED l\u1EA1i.";

export default function GuidePage() {
  const { slug } = useParams<{ slug: string }>();

  const [navItems, setNavItems] = useState<CmsPageNavigationItem[]>([]);
  const [page, setPage] = useState<CmsPageResponse | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    getCmsPageNavigation("GUIDE").then(setNavItems).catch(() => {});
  }, []);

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
      .catch(() => setLoadError(LOAD_ERROR));
  }, [slug]);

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
      heroTitle={"H\u01B0\u1EDBng d\u1EABn & Quy ch\u1EBF"}
      error={loadError}
      onRetry={loadError ? load : undefined}
    />
  );
}
