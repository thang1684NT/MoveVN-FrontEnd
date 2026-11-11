import i18n from "i18next";
import type { Resource } from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";

type LocaleModule = { default: Record<string, unknown> };

// Tên thư mục = namespace, tên file = nhóm nội dung:
// locales/vi/accountWallet/notes.json -> accountWallet:notes.*
// File lẻ ở gốc (locales/vi/policy.json) vẫn dùng tên file làm namespace.
const flatModules = import.meta.glob<LocaleModule>("./locales/*/*.json", { eager: true });
const nestedModules = import.meta.glob<LocaleModule>("./locales/*/*/*.json", { eager: true });

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function deepMerge(target: Record<string, unknown>, source: Record<string, unknown>, path: string) {
  for (const [key, value] of Object.entries(source)) {
    const current = target[key];
    if (isPlainObject(current) && isPlainObject(value)) {
      deepMerge(current, value, `${path}.${key}`);
      continue;
    }
    if (import.meta.env.DEV && current !== undefined) {
      console.warn(`[i18n] Duplicate key "${path}.${key}" while merging locale files`);
    }
    target[key] = value;
  }
}

function buildResources(language: SupportedLanguage): Resource {
  const resources: Record<string, Record<string, unknown>> = {};
  const modules = { ...flatModules, ...nestedModules };

  for (const [file, module] of Object.entries(modules)) {
    const match = /^\.\/locales\/([^/]+)\/(.+)$/.exec(file);
    if (!match || match[1] !== language) continue;

    const segments = match[2].split("/");
    const namespace = segments.length === 1 ? segments[0].replace(/\.json$/, "") : segments[0];
    resources[namespace] ??= {};
    deepMerge(resources[namespace], module.default, namespace);
  }

  return resources as Resource;
}

export const SUPPORTED_LANGUAGES = ["vi", "en"] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const LANGUAGE_STORAGE_KEY = "movevn-lang";

const resources = {
  vi: buildResources("vi"),
  en: buildResources("en"),
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: "vi",
    supportedLngs: [...SUPPORTED_LANGUAGES],
    defaultNS: "common",
    interpolation: {
      // React already escapes values — disable i18next escaping to avoid double-escape.
      escapeValue: false,
    },
    detection: {
      order: ["localStorage", "navigator"],
      lookupLocalStorage: LANGUAGE_STORAGE_KEY,
      caches: ["localStorage"],
      convertDetectedLanguage: (lng) => (lng?.toLowerCase().startsWith("en") ? "en" : "vi"),
    },
    returnEmptyString: false,
  });

function syncDocumentLang(lng: string) {
  if (typeof document !== "undefined") {
    document.documentElement.lang = lng === "en" ? "en" : "vi";
  }
}

syncDocumentLang(i18n.language);
i18n.on("languageChanged", syncDocumentLang);

export default i18n;
