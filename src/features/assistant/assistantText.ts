import i18n from "../../i18n";
import type { AssistantLocale } from "./assistantTypes";

export const normalizeAssistantLocale = (value?: string | null): AssistantLocale => value?.toLowerCase().startsWith("en") ? "en" : "vi";

/** Source text is an exact key, including punctuation, rather than an i18next path. */
export function assistantText(message: string, locale = normalizeAssistantLocale(i18n.language), values: Record<string, string | number> = {}): string {
  return String(i18n.t(message, { ns: "assistant", lng: locale, keySeparator: false, nsSeparator: false, defaultValue: message, ...values }));
}
