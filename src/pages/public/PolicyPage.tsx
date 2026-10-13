import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import CmsPageRenderer from "@/features/cms/components/CmsPageRenderer";
import { setCmsPageMeta } from "@/features/cms/utils/seo";
import { splitCmsNav } from "@/features/cms/utils/navigation";
import { getCmsPageNavigation, getCmsPageBySlug } from "@/features/cms/services/cmsService";
import type { CmsPageNavigationItem, CmsPageResponse } from "@/features/cms/types";

const LOAD_ERROR = "Kh\u00F4ng th\u1EC3 t\u1EA3i n\u1ED9i dung. Vui l\u00F2ng th\u1EED l\u1EA1i.";

function PolicyBlocks({ texts }: { texts: string[] }) {
  return (
    <>
      {texts.map((text, idx) => {
        if (text.startsWith("<")) {
          return <div key={idx} className="text-sm leading-7 text-slate-600 dark:text-gray-400 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mt-1" dangerouslySetInnerHTML={{ __html: text }} />;
        }
        if (text.startsWith("–") || text.startsWith("•")) {
          return (
            <li key={idx} className="ml-5 list-disc text-sm leading-7 text-slate-600 dark:text-gray-400">
              {text.substring(2)}
            </li>
          );
        }
        if (text === "") return <div key={idx} className="h-1" />;
        return (
          <p key={idx} className="text-sm leading-7 text-slate-600 dark:text-gray-400">
            {text}
          </p>
        );
      })}
    </>
  );
}

function PolicyAccordion({ items }: { items: AccordionItem[] }) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);
  return (
    <div className="mt-2 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 dark:divide-neutral-800 dark:border-neutral-800">
      {items.map((item) => {
        const open = openId === item.id;
        return (
          <div key={item.id}>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenId(open ? null : item.id)}
              className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold transition-colors ${
                open
                  ? "bg-brand-50 text-brand-700 dark:bg-brand-900/20 dark:text-brand-300"
                  : "text-slate-700 hover:bg-slate-50 dark:text-gray-300 dark:hover:bg-neutral-800/60"
              }`}
            >
              <span>{item.title}</span>
              <ChevronDown className={`h-4 w-4 shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
            </button>
            {open && (
              <div className="space-y-3 bg-white px-4 pb-4 pt-1 dark:bg-transparent">
                <PolicyBlocks texts={splitParagraphs(item.content)} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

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
