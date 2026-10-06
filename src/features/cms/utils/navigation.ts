import type { CmsPageNavigationItem } from "@/features/cms/types";

export type SplitCmsNav = {
  policyNav: CmsPageNavigationItem[];
  guideNav: CmsPageNavigationItem[];
};

function isGuideItem(item: CmsPageNavigationItem): boolean {
  // BA rule (Option A): every GUIDE belongs to guide surfaces by ContentType.
  // HELP is a group label ("bai tro giup chung"), NOT a navigation flag.
  return (item.contentType ?? "") === "GUIDE";
}

function isFaqItem(item: CmsPageNavigationItem): boolean {
  return (item.contentType ?? "") === "FAQ";
}

/**
 * Split CMS navigation into independent menus:
 * - policyNav: policies/regulations (everything EXCEPT guides and FAQ)
 * - guideNav: guides only.
 * FAQ pages have their own /faq surfaces and must not leak into either menu.
 * Pages without metadata (legacy) fall back to the policy menu.
 */
export function splitCmsNav(items: CmsPageNavigationItem[]): SplitCmsNav {
  return {
    policyNav: items.filter((item) => !isGuideItem(item) && !isFaqItem(item)),
    guideNav: items.filter(isGuideItem),
  };
}
