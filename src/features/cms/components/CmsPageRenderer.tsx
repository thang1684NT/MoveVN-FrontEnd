import { useMemo, useRef } from "react";
import { NavLink } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import EmptyState from "@/components/common/EmptyState";
import SectionRenderer from "@/features/cms/components/SectionRenderer";
import { useScrollSpyActiveId } from "@/features/cms/hooks/useScrollSpy";
import { parseCmsContent } from "@/features/cms/utils/contentParser";
import type { CmsPageNavigationItem, CmsPageResponse } from "@/features/cms/types";

const FALLBACK_BANNER = "/images/123.png";

export type CmsPageRendererProps = {
  status: "loading" | "error" | "ready";
  page: CmsPageResponse | null;
  navItems: CmsPageNavigationItem[];
  basePath: string;
  heroTitle: string;
  navHeading?: string;
  error?: string | null;
  onRetry?: () => void;
};

function LoadingSkeleton() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-8 w-1/2 rounded bg-surface-subtle dark:bg-surface-elevated" />
      <div className="h-4 w-full rounded bg-surface-subtle dark:bg-surface-elevated" />
      <div className="h-4 w-3/4 rounded bg-surface-subtle dark:bg-surface-elevated" />
      <div className="h-4 w-5/6 rounded bg-surface-subtle dark:bg-surface-elevated" />
      <div className="h-4 w-2/3 rounded bg-surface-subtle dark:bg-surface-elevated" />
      <div className="h-4 w-full rounded bg-surface-subtle dark:bg-surface-elevated" />
      <div className="h-4 w-1/2 rounded bg-surface-subtle dark:bg-surface-elevated" />
    </div>
  );
}

export default function CmsPageRenderer({
  status,
  page,
  navItems,
  basePath,
  heroTitle,
  navHeading = "Danh s\u00E1ch",
  error,
  onRetry,
}: CmsPageRendererProps) {
  const mainRef = useRef<HTMLDivElement>(null);

  const parsed = useMemo(
    () => (page ? parseCmsContent(page.content, page.title) : { sections: [], toc: [] }),
    [page],
  );

  const hasToc = parsed.sections.length > 1 || parsed.toc.length > 1;
  const showSidebarToc = parsed.sections.length > 1;
  const tocIds = useMemo(
    () =>
      showSidebarToc
        ? parsed.sections.filter((s) => !("bare" in s && s.bare)).map((s) => s.id)
        : parsed.toc.map((t) => t.id),
    [showSidebarToc, parsed],
  );
  const activeId = useScrollSpyActiveId(hasToc ? tocIds : [], hasToc);

  function handleTocClick(id: string) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-app-page-start via-white to-app-page-end text-text-primary dark:from-app-dark-start dark:via-black dark:to-app-dark-end dark:text-white transition-colors duration-300">
      {/* Hero Banner */}
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 pt-10">
        <div
          className="relative flex items-center justify-center overflow-hidden rounded-[20px]"
          style={{
            height: "400px",
            backgroundImage: `url(${page?.bannerImageUrl || FALLBACK_BANNER})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <div className="absolute inset-0 bg-black/30" />
          <h1 className="relative text-4xl font-bold uppercase tracking-tight text-white sm:text-5xl lg:text-[56px] drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]">
            {heroTitle}
          </h1>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 pt-[50px] pb-16">
        <div className="flex flex-col lg:flex-row gap-10">
          {/* Sidebar */}
          <aside className="lg:w-[260px] shrink-0">
            <nav className="lg:sticky lg:top-24 space-y-1 rounded-xl border border-ui-border bg-surface-card p-4 dark:border-ui-border dark:bg-surface-base/70">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-text-muted dark:text-text-muted">
                {navHeading}
              </h3>
              {navItems.length === 0 && (
                <p className="text-sm text-text-muted">{"\u0110ang t\u1EA3i..."}</p>
              )}
              {navItems.map((item) => (
                <NavLink
                  key={item.slug}
                  to={`${basePath}/${item.slug}`}
                  className={({ isActive }) =>
                    `block w-full rounded-lg px-3 py-2 text-sm transition-all duration-200 ${
                      isActive
                        ? "bg-brand-100 font-semibold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300"
                        : "text-text-secondary hover:bg-surface-subtle dark:text-text-muted dark:hover:bg-surface-elevated"
                    }`
                  }
                >
                  {item.title}
                </NavLink>
              ))}
              {hasToc && (
                <>
                  <hr className="my-2 border-ui-border dark:border-ui-border" />
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-text-muted dark:text-text-muted">
                    {"M\u1EE5c l\u1EE5c"}
                  </h3>
                  {showSidebarToc
                    ? parsed.sections
                        .filter((s) => !("bare" in s && s.bare))
                        .map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => handleTocClick(s.id)}
                            className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all duration-200 flex items-center gap-2 ${
                              activeId === s.id
                                ? "bg-brand-100 text-brand-700 font-semibold dark:bg-brand-900/30 dark:text-brand-300"
                                : "text-text-secondary hover:bg-surface-subtle dark:text-text-muted dark:hover:bg-surface-elevated"
                            }`}
                          >
                            <ChevronRight
                              className={`h-3 w-3 shrink-0 transition-transform ${
                                activeId === s.id ? "text-brand-600 dark:text-brand-400" : "text-transparent"
                              }`}
                            />
                            {s.title || s.id}
                          </button>
                        ))
                    : parsed.toc.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handleTocClick(t.id)}
                          className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all duration-200 flex items-center gap-2 ${
                            activeId === t.id
                              ? "bg-brand-100 text-brand-700 font-semibold dark:bg-brand-900/30 dark:text-brand-300"
                              : "text-text-secondary hover:bg-surface-subtle dark:text-text-muted dark:hover:bg-surface-elevated"
                          } ${t.level === 3 ? "pl-6" : ""}`}
                        >
                          <ChevronRight
                            className={`h-3 w-3 shrink-0 transition-transform ${
                              activeId === t.id ? "text-brand-600 dark:text-brand-400" : "text-transparent"
                            }`}
                          />
                          {t.text}
                        </button>
                      ))}
                </>
              )}
            </nav>
          </aside>

          {/* Main Content */}
          <div className="flex-1 min-w-0" ref={mainRef}>
            {status === "loading" ? (
              <LoadingSkeleton />
            ) : status === "error" ? (
              <div className="py-20 text-center">
                <p className="text-text-muted">
                  {error || "Kh\u00F4ng th\u1EC3 t\u1EA3i n\u1ED9i dung. Vui l\u00F2ng th\u1EED l\u1EA1i."}
                </p>
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="mt-4 rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                  >
                    {"Th\u1EED l\u1EA1i"}
                  </button>
                )}
              </div>
            ) : page === null ? (
              <p className="py-20 text-center text-text-muted">
                {"Kh\u00F4ng t\u00ECm th\u1EA5y n\u1ED9i dung."}
              </p>
            ) : parsed.sections.length > 0 ? (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{page.title}</h1>
                  {page.description ? (
                    <p className="mt-2 text-sm leading-7 text-text-secondary dark:text-text-muted">{page.description}</p>
                  ) : null}
                </div>
                {parsed.sections.map((section) => (
                  <SectionRenderer key={section.id} section={section} />
                ))}
              </div>
            ) : (
              <div>
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{page.title}</h1>
                {page.description ? (
                  <p className="mt-2 text-sm leading-7 text-text-secondary dark:text-text-muted">{page.description}</p>
                ) : null}
                <div className="mt-6">
                  <EmptyState
                    title={page.title}
                    description={"N\u1ED9i dung \u0111ang \u0111\u01B0\u1EE3c c\u1EADp nh\u1EADt."}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
