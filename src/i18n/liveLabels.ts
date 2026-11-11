import i18n from "@/i18n";

/**
 * Module-level label maps must not be translated once at import time: the
 * values would stay frozen in the language used when the module loaded and
 * would not follow an in-app language switch (`i18n.changeLanguage`).
 * These helpers resolve the translation on every property read instead.
 */
export function translatedLabels<T extends string>(ns: string, keys: Record<T, string>): Record<T, string> {
  const result = {} as Record<T, string>;
  (Object.entries(keys) as [T, string][]).forEach(([code, key]) => {
    Object.defineProperty(result, code, { get: () => i18n.t(key, { ns }), enumerable: true });
  });
  return result;
}

/** Option item whose label follows the current language on every read. */
export function localizedOption(value: string, ns: string, key: string, defaultValue?: string): { value: string; label: string } {
  return {
    value,
    get label() {
      return i18n.t(key, { ns, defaultValue });
    },
  };
}
