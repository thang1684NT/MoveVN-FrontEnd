export type CmsContentType = "POLICY" | "GUIDE" | "FAQ";

export type CmsCategory = "POLICY" | "REGULATION" | "HELP" | "GENERAL";

export type CmsStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export type CmsPageResponse = {
  id: number;
  slug: string;
  title: string;
  content: string;
  contentType: string | null;
  category: string | null;
  description: string | null;
  bannerImageUrl: string | null;
  bannerImagePublicId: string | null;
  displayOrder: number;
  status: string;
  publishedAt: string | null;
  version: number;
  isActive: boolean;
  updatedBy: number;
  createdAt: string;
  updatedAt: string;
};

export type CmsPageNavigationItem = {
  slug: string;
  title: string;
  contentType: string | null;
  category: string | null;
  description: string | null;
};

export type CmsAccordionItem = {
  id: string;
  title: string;
  content: string;
};

export type CmsSection =
  | {
      kind: "richtext";
      id: string;
      title: string;
      html: string;
      /** Whole-page HTML (legacy Schema B/C): rendered bare, without a card frame. */
      bare?: boolean;
    }
  | {
      kind: "accordion";
      id: string;
      title: string;
      items: CmsAccordionItem[];
    };

export type CmsTocItem = {
  id: string;
  text: string;
  level: number;
};

export type ParsedCmsContent = {
  sections: CmsSection[];
  /** Table of contents for whole-page HTML (legacy Schema B). Empty for other formats. */
  toc: CmsTocItem[];
};
