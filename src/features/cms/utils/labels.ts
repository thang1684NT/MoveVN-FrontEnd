/**
 * i18n keys for CMS metadata (admin namespace).
 * The backend API only accepts the English `value`s below;
 * `label` and `hint` are keys the rendering component translates.
 */

export const CONTENT_TYPE_OPTIONS: Array<{ value: string; label: string; hint: string }> = [
  { value: "POLICY", label: "cmsCommon.contentTypes.POLICY", hint: "cmsCommon.contentTypeHints.POLICY" },
  { value: "GUIDE", label: "cmsCommon.contentTypes.GUIDE", hint: "cmsCommon.contentTypeHints.GUIDE" },
  { value: "FAQ", label: "cmsCommon.contentTypes.FAQ", hint: "cmsCommon.contentTypeHints.FAQ" },
];

export const CATEGORY_OPTIONS: Array<{ value: string; label: string; hint: string }> = [
  { value: "POLICY", label: "cmsCommon.categories.POLICY", hint: "cmsCommon.categoryHints.POLICY" },
  { value: "REGULATION", label: "cmsCommon.categories.REGULATION", hint: "cmsCommon.categoryHints.REGULATION" },
  { value: "HELP", label: "cmsCommon.categories.HELP", hint: "cmsCommon.categoryHints.HELP" },
  { value: "GENERAL", label: "cmsCommon.categories.GENERAL", hint: "cmsCommon.categoryHints.GENERAL" },
  { value: "OWNER", label: "cmsCommon.categories.OWNER", hint: "cmsCommon.categoryHints.OWNER" },
  { value: "CUSTOMER", label: "cmsCommon.categories.CUSTOMER", hint: "cmsCommon.categoryHints.CUSTOMER" },
];

/**
 * Official ContentType x Category matrix (BA-confirmed, Option A).
 * Category is a level-2 classification whose meaning depends on ContentType.
 * The legacy POLICY category is intentionally absent: never offered, never valid for new writes.
 */
export const ALLOWED_CATEGORIES: Record<string, string[]> = {
  POLICY: ["REGULATION", "GENERAL"],
  GUIDE: ["GENERAL", "OWNER", "CUSTOMER"],
  FAQ: ["GENERAL", "OWNER", "CUSTOMER"],
};

export function allowedCategories(contentType: string | null | undefined): string[] {
  if (!contentType) return [];
  return ALLOWED_CATEGORIES[contentType] ?? [];
}

export function isValidCombination(contentType: string | null | undefined, category: string | null | undefined): boolean {
  if (!category) return true;
  const allowed = allowedCategories(contentType);
  return allowed.includes(category);
}

export const STATUS_OPTIONS: Array<{ value: string; label: string; hint: string }> = [
  { value: "DRAFT", label: "cmsCommon.statuses.DRAFT", hint: "cmsCommon.statusHints.DRAFT" },
  { value: "PUBLISHED", label: "cmsCommon.statuses.PUBLISHED", hint: "cmsCommon.statusHints.PUBLISHED" },
];

/** Returns the i18n key for the value (caller translates), or the raw value when unknown. */
export function cmsLabel(
  options: Array<{ value: string; label: string }>,
  value: string | null | undefined,
): string {
  if (!value) return "-";
  return options.find((o) => o.value === value)?.label ?? value;
}

export const CONTENT_TYPE_LABELS = Object.fromEntries(CONTENT_TYPE_OPTIONS.map((o) => [o.value, o.label]));
export const CATEGORY_LABELS = Object.fromEntries(CATEGORY_OPTIONS.map((o) => [o.value, o.label]));
export const STATUS_LABELS = Object.fromEntries(STATUS_OPTIONS.map((o) => [o.value, o.label]));
