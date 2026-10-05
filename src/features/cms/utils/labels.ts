/**
 * Vietnamese labels for CMS metadata.
 * The backend API only accepts the English `value`s below;
 * `label` is what admins see in the UI.
 */

export const CONTENT_TYPE_OPTIONS: Array<{ value: string; label: string; hint: string }> = [
  { value: "POLICY", label: "Chính sách", hint: "Các trang chính sách, điều khoản." },
  { value: "GUIDE", label: "Hướng dẫn", hint: "Các bài hướng dẫn sử dụng, hiển thị ở cột Tìm Hiểu Thêm." },
  { value: "FAQ", label: "Hỏi đáp", hint: "Các trang hỏi đáp, hiển thị ở trang Hỏi và trả lời." },
];

export const CATEGORY_OPTIONS: Array<{ value: string; label: string; hint: string }> = [
  { value: "POLICY", label: "Chính sách", hint: "Giá trị legacy, không dùng cho bài mới." },
  { value: "REGULATION", label: "Quy chế", hint: "Quy định thuộc nhóm Chính sách." },
  { value: "HELP", label: "Trợ giúp", hint: "Giá trị cũ, không dùng cho bài mới." },
  { value: "GENERAL", label: "Chung", hint: "Nội dung chung cho tất cả audience trong loại tương ứng." },
  { value: "OWNER", label: "Chủ xe", hint: "Dành cho Chủ xe." },
  { value: "CUSTOMER", label: "Khách thuê", hint: "Dành cho Khách thuê." },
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
  { value: "DRAFT", label: "Nháp", hint: "Chỉ admin thấy, ẩn khỏi website." },
  { value: "PUBLISHED", label: "Đã xuất bản", hint: "Hiển thị công khai ngoài website." },
];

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
