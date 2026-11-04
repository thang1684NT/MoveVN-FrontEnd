import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";

import commonVi from "./locales/vi/common.json";
import layoutVi from "./locales/vi/layout.json";
import policyVi from "./locales/vi/policy.json";
import homeVi from "./locales/vi/home.json";
import vehicleListVi from "./locales/vi/vehicleList.json";
import vehicleDetailVi from "./locales/vi/vehicleDetail.json";
import authVi from "./locales/vi/auth.json";
import blogVi from "./locales/vi/blog.json";

import commonEn from "./locales/en/common.json";
import layoutEn from "./locales/en/layout.json";
import policyEn from "./locales/en/policy.json";
import homeEn from "./locales/en/home.json";
import vehicleListEn from "./locales/en/vehicleList.json";
import vehicleDetailEn from "./locales/en/vehicleDetail.json";
import authEn from "./locales/en/auth.json";
import blogEn from "./locales/en/blog.json";

export const SUPPORTED_LANGUAGES = ["vi", "en"] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const LANGUAGE_STORAGE_KEY = "movevn-lang";

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      vi: {
        common: commonVi,
        layout: layoutVi,
        policy: policyVi,
        home: homeVi,
        vehicleList: vehicleListVi,
        vehicleDetail: vehicleDetailVi,
        auth: authVi,
        blog: blogVi,
      },
      en: {
        common: commonEn,
        layout: layoutEn,
        policy: policyEn,
        home: homeEn,
        vehicleList: vehicleListEn,
        vehicleDetail: vehicleDetailEn,
        auth: authEn,
        blog: blogEn,
      },
    },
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
